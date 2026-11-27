import {z} from 'zod';

const idSchema=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const revisionSchema=z.number().int().positive().max(4294967294);
const name=z.string().trim().min(2).max(120);
const text=max=>z.string().trim().max(max);
const date=z.iso.date().refine(value=>value<=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',dateStyle:'short'}).format(new Date()));
const profile=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('family'),name,relationship:text(80).min(1),birthDate:date.nullable(),birthPlace:text(150),permission:z.literal(true)}).strict(),
  z.object({kind:z.literal('business'),name,industry:text(120),city:text(120),establishedOn:date.nullable(),website:z.url({protocol:/^https?$/}).max(300).or(z.literal(''))}).strict()
]);

function changed(res,status=409) {
  return res.status(status).json({error:status===404?'Profile unavailable.':'This profile changed. Reload before trying again.'});
}
export function registerProfiles(api,pool,requireRole) {
  const customers=requireRole('customer');
  api.get('/profiles',customers,async(req,res)=>{
    const {kind}=z.object({kind:z.enum(['family','business'])}).parse(req.query);
    const [data]=await pool.execute('SELECT id,kind,name,details,revision,updated_at AS updatedAt FROM saved_profiles WHERE customer_id=? AND kind=? ORDER BY id DESC',
      [req.user.id,kind]);
    res.json({data});
  });
  api.post('/profiles',customers,async(req,res)=>{
    const {kind,name,...details}=profile.parse(req.body);
    const db=await pool.getConnection();
    try{
      await db.beginTransaction();
      await db.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      const [[{count}]]=await db.execute('SELECT COUNT(*) AS count FROM saved_profiles WHERE customer_id=? AND kind=?',[req.user.id,kind]);
      if(count>=50){
        await db.rollback();
        return res.status(409).json({error:'You can save up to 50 profiles of each type.'});
      }
      const [newProfile]=await db.execute('INSERT INTO saved_profiles (customer_id,kind,name,details) VALUES (?,?,?,?)',
        [req.user.id,kind,name,JSON.stringify(details)]);
      await db.commit();
      res.status(201).json({data:{id:newProfile.insertId,revision:1}});
    }catch(error){await db.rollback();throw error;}finally{db.release();}
  });
  api.put('/profiles/:id',customers,async(req,res)=>{
    const id=idSchema.parse(req.params.id);
    const {revision,data}=z.object({revision:revisionSchema,data:profile}).strict().parse(req.body);
    const {kind,name,...details}=data;
    const [result]=await pool.execute('UPDATE saved_profiles SET name=?,details=?,revision=revision+1 WHERE id=? AND customer_id=? AND kind=? AND revision=?',
      [name,JSON.stringify(details),id,req.user.id,kind,revision]);
    if(!result.affectedRows){
      const [[owned]]=await pool.execute('SELECT id FROM saved_profiles WHERE id=? AND customer_id=?',[id,req.user.id]);
      return changed(res,owned?409:404);
    }
    res.json({data:{id,revision:revision+1}});
  });
  api.delete('/profiles/:id',customers,async(req,res)=>{
    const id=idSchema.parse(req.params.id);
    const {revision}=z.object({revision:z.coerce.number().pipe(revisionSchema)}).parse(req.query);
    const [result]=await pool.execute('DELETE FROM saved_profiles WHERE id=? AND customer_id=? AND revision=?',[id,req.user.id,revision]);
    if(!result.affectedRows){
      const [[owned]]=await pool.execute('SELECT id FROM saved_profiles WHERE id=? AND customer_id=?',[id,req.user.id]);
      return changed(res,owned?409:404);
    }
    res.json({data:{id}});
  });
}
