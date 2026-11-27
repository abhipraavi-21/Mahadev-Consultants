import {z} from 'zod';
import {draftRule,testFormula,validateFormula} from '../lib/rules.js';

const versions = 'SELECT v.id,v.rule_key,v.formula,v.samples,v.author_id,v.created_at,p.version_id IS NOT NULL AS active FROM rule_versions v LEFT JOIN rule_publications p ON p.rule_key=v.rule_key AND p.version_id=v.id';
export function registerRules(api,pool,requireRole) {
  const editors=requireRole('admin','superadmin');
  api.get('/rules',editors,async (_req,res)=>{
    const [data]=await pool.execute(versions+' ORDER BY v.id DESC LIMIT 100');
    res.json({data});
  });
  api.post('/rules/test',editors,(req,res)=>{
    const {formula,samples}=draftRule.parse(req.body);
    res.json({data:run(formula,samples)});
  });
  api.post('/rules',editors,async (req,res)=>{
    const {key,formula,samples}=draftRule.parse(req.body);
    const tests=run(formula,samples);
    const [row]=await pool.execute('INSERT INTO rule_versions (rule_key,formula,samples,author_id) VALUES (?,?,?,?)',[key,JSON.stringify(formula),JSON.stringify(samples),req.user.id]);
    res.status(201).json({data:{id:row.insertId,tests}});
  });
  api.post('/rules/:id/publish',requireRole('superadmin'),async (req,res)=>{
    const id=z.coerce.number().int().positive().parse(req.params.id);
    const connection=await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[version]]=await connection.execute('SELECT rule_key,formula,samples FROM rule_versions WHERE id=?',[id]);
      if(!version){await connection.rollback();return res.status(404).json({error:'Rule version not found.'});}
      const tests=run(version.formula,version.samples);
      if(tests.some(test=>!test.passed)){await connection.rollback();return res.status(409).json({error:'All saved samples must pass before approval.'});}
      await connection.execute('INSERT INTO rule_publications (rule_key,version_id,approved_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE version_id=?,approved_by=?',[version.rule_key,id,req.user.id,id,req.user.id]);
      await connection.execute('INSERT INTO audit_logs (actor_id,action,entity_id,details) VALUES (?,?,?,?)',[req.user.id,'rule.publish',id,JSON.stringify({key:version.rule_key})]);
      await connection.commit();
      res.json({data:{id,tests}});
    } catch(err) {
      await connection.rollback();
      throw err;
    } finally {connection.release();}
  });
}
function run(formula,samples) {
  try{
    const validated=validateFormula(formula);
    return samples.map(sample=>testFormula(validated,sample));
  }catch(err){
    if(err instanceof z.ZodError)throw err;
    throw Object.assign(new Error('Invalid formula or sample.'),{status:400});
  }
}
