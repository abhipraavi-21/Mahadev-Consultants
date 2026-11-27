import {z} from 'zod';

const slugSchema=z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const localeSchema=z.enum(['en','mr','hi']);
const keys=z.object({slug:slugSchema,locale:localeSchema});
const long=z.string().trim().max(2000);
const document=z.object({
  title:z.string().trim().min(2).max(180),
  summary:z.string().trim().max(320),
  kicker:z.string().trim().max(150),
  accent:z.string().trim().max(180),
  sections:z.array(z.object({heading:z.string().trim().max(180),body:long.min(1)}).strict()).max(10)
}).strict();
const conflict=()=>Object.assign(new Error('The draft has changed. Reload it before editing.'),{status:409,publicMessage:'The draft has changed. Reload it before editing.'});

export function registerContent(api,pool,requireRole) {
  const editors=requireRole('admin','superadmin');
  api.get('/content/published',async(req,res)=>{
    const {locale}=z.object({locale:localeSchema}).parse(req.query);
    const slugs=z.string().max(4200).transform(value=>value.split(',')).pipe(z.array(slugSchema).min(1).max(40)).parse(req.query.slugs);
    const placeholders=slugs.map(()=>'?').join(',');
    const [data]=await pool.execute(`SELECT slug,locale,published AS document FROM content_pages WHERE locale IN ('en',?) AND published IS NOT NULL
      AND slug IN (${placeholders}) ORDER BY locale=?`,[locale,...slugs,locale]);
    res.json({data});
  });
  api.get('/content/editor/:slug/:locale',editors,async(req,res)=>{
    const key=keys.parse(req.params);
    const [[data]] = await pool.execute('SELECT revision,draft,published_revision AS publishedRevision FROM content_pages WHERE slug=? AND locale=?',[key.slug,key.locale]);
    const [history]=await pool.execute('SELECT revision,document,created_at AS createdAt FROM content_versions WHERE slug=? AND locale=? ORDER BY revision DESC LIMIT 10',[key.slug,key.locale]);
    res.json({data:{...data,revision:data?.revision??0,history}});
  });
  api.post('/content/editor/:slug/:locale/unpublish',editors,async(req,res)=>{
    const {slug,locale}=keys.parse(req.params);
    const {revision}=z.object({revision:z.number().int().positive()}).strict().parse(req.body);
    const [result]=await pool.execute('UPDATE content_pages SET published=NULL,published_revision=NULL,revision=revision+1 WHERE slug=? AND locale=? AND revision=? AND published IS NOT NULL',[slug,locale,revision]);
    if(!result.affectedRows)throw conflict();
    res.json({data:{revision:revision+1,publishedRevision:null}});
  });
  api.put('/content/editor/:slug/:locale',editors,async(req,res)=>{
    const key=keys.parse(req.params);
    const {revision,draft,publish}=z.object({revision:z.number().int().nonnegative(),draft:document,publish:z.boolean()}).strict().parse(req.body);
    const db=await pool.getConnection();
    try {
      await db.beginTransaction();
      await db.execute('INSERT INTO content_pages (slug,locale,revision,draft) VALUES (?,?,0,JSON_OBJECT()) ON DUPLICATE KEY UPDATE slug=slug',[key.slug,key.locale]);
      const [[current]]=await db.execute('SELECT revision,published_revision AS publishedRevision FROM content_pages WHERE slug=? AND locale=? FOR UPDATE',[key.slug,key.locale]);
      if(current.revision!==revision)throw conflict();
      const next=revision+1;
      const payload=JSON.stringify(draft);
      if(publish){
        await db.execute('UPDATE content_pages SET revision=?,draft=?,published=?,published_revision=? WHERE slug=? AND locale=?',[next,payload,payload,next,key.slug,key.locale]);
      }else{
        await db.execute('UPDATE content_pages SET revision=?,draft=? WHERE slug=? AND locale=?',[next,payload,key.slug,key.locale]);
      }
      await db.execute('INSERT INTO content_versions (slug,locale,revision,document,actor_id) VALUES (?,?,?,?,?)',[key.slug,key.locale,next,payload,req.user.id]);
      await db.commit();
      res.json({data:{revision:next,publishedRevision:publish?next:current.publishedRevision}});
    }catch(error){await db.rollback();throw error;}
    finally{db.release();}
  });
}
