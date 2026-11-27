import {z} from 'zod';
import {reportTypes} from '../lib/catalogue.js';
import {enqueueEmail} from './email.js';
import {notify} from './notifications.js';
import {reportStorage,maxReportBytes} from './report-storage.js';
import {renderReport} from './pdf.js';

const id=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const reportTypeId=z.number().int().min(1).max(reportTypes.length);
const reportLanguage=z.enum(['en','mr','hi']);
const sections=z.array(z.object({title:z.string().trim().min(1).max(160),body:z.string().trim().min(1).max(6000)}).strict()).min(1).max(12);
const problem=(status,publicMessage)=>Object.assign(new Error(publicMessage),{status,publicMessage});
const fields='r.id,r.type_id AS typeId,r.language,r.revision,r.status,r.created_at AS createdAt';
let rendering=false;

export function registerReports(api,pool,requireRole,{storage=reportStorage()}={}) {
  const readers=requireRole('customer','consultant','admin','superadmin');
  const editors=requireRole('consultant','admin','superadmin');
  api.get('/report-templates',editors,async (req,res)=>{
    const filter=z.object({typeId:z.coerce.number().pipe(reportTypeId),language:reportLanguage}).parse(req.query);
    const [data]=await pool.execute('SELECT id,sections,created_at AS createdAt FROM report_templates WHERE type_id=? AND language=? ORDER BY id DESC LIMIT 50',
      [filter.typeId,filter.language]);
    res.json({data});
  });
  api.post('/report-templates',requireRole('admin','superadmin'),async (req,res)=>{
    const template=z.object({typeId:reportTypeId,language:reportLanguage,content:sections}).strict().parse(req.body);
    const [row]=await pool.execute('INSERT INTO report_templates (type_id,language,sections,created_by) VALUES (?,?,?,?)',
      [template.typeId,template.language,JSON.stringify(template.content),req.user.id]);
    res.status(201).json({data:{id:row.insertId}});
  });
  api.post('/report-requests',requireRole('customer'),async (req,res)=>{
    const {typeId,language,mobile}=z.object({
      typeId:reportTypeId,language:reportLanguage,
      mobile:z.string().trim().regex(/^\+?[0-9][0-9 ()-]{7,17}$/),consent:z.literal(true)
    }).strict().parse(req.body);
    const db=await pool.getConnection();
    try {
      await db.beginTransaction();
      const [lead]=await db.execute("INSERT INTO leads (user_id,name,email,mobile,subject,source) VALUES (?,?,?,?,?,'report')",
        [req.user.id,req.user.name,req.user.email,mobile,reportTypes[typeId-1]]);
      const [row]=await db.execute('INSERT INTO report_requests (customer_id,lead_id,type_id,language) VALUES (?,?,?,?)',
        [req.user.id,lead.insertId,typeId,language]);
      await db.commit();
      res.status(201).json({data:{id:row.insertId}});
    }catch(error){await db.rollback();throw error;}
    finally{db.release();}
  });

  function scope(user) {
    if(user.role==='customer')return {sql:'r.customer_id=?',params:[user.id]};
    if(user.role==='consultant')return {sql:'l.assigned_to=?',params:[user.id]};
    return {sql:'TRUE',params:[]};
  }
  api.get('/report-requests',readers,async (req,res)=>{
    const access=scope(req.user);
    const [data]=await pool.execute(`SELECT ${fields},l.name AS customer,l.id AS leadId FROM report_requests r JOIN leads l ON l.id=r.lead_id
      WHERE ${access.sql} ORDER BY r.id DESC LIMIT 100`,access.params);
    res.json({data});
  });
  api.get('/report-requests/:id/draft',editors,async (req,res)=>{
    const access=scope(req.user);
    const [[data]]=await pool.execute(`SELECT ${fields}, r.sections FROM report_requests r JOIN leads l ON l.id=r.lead_id
      WHERE r.id=? AND ${access.sql}`,[id.parse(req.params.id),...access.params]);
    if(!data)throw problem(404,'Report request unavailable.');
    res.json({data});
  });
  api.put('/report-requests/:id/draft',editors,async (req,res)=>{
    const requestId=id.parse(req.params.id);
    const {content,revision}=z.object({content:sections,revision:z.number().int().nonnegative()}).strict().parse(req.body);
    const access=scope(req.user);
    const db=await pool.getConnection();
    try {
      await db.beginTransaction();
      const [row]=await db.execute(`UPDATE report_requests r JOIN leads l ON l.id=r.lead_id
        SET r.sections=?,r.status='draft',r.revision=r.revision+1 WHERE r.id=? AND r.status<>'approved' AND r.revision=? AND ${access.sql}`,
        [JSON.stringify(content),requestId,revision,...access.params]);
      if(!row.affectedRows)throw problem(409,'The report changed or is unavailable. Reload it before editing.');
      await db.execute('INSERT INTO audit_logs (actor_id,action,entity_id,details) VALUES (?,?,?,?)',
        [req.user.id,'report.draft',requestId,JSON.stringify({revision:revision+1})]);
      await db.commit();
      res.json({data:{revision:revision+1}});
    }catch(error){await db.rollback();throw error;}
    finally{db.release();}
  });
  api.post('/report-requests/:id/approve',requireRole('consultant'),async (req,res)=>{
    const requestId=id.parse(req.params.id);
    const {revision}=z.object({revision:z.number().int().positive()}).strict().parse(req.body);
    const [[draft]]=await pool.execute(`SELECT r.type_id,r.language,r.sections,r.customer_id,l.name FROM report_requests r JOIN leads l ON l.id=r.lead_id
      WHERE r.id=? AND l.assigned_to=? AND r.revision=? AND r.status='draft'`,[requestId,req.user.id,revision]);
    if(!draft)throw problem(409,'The assigned draft changed or is unavailable.');
    if(rendering)throw problem(409,'Another PDF is being generated. Try again shortly.');
    rendering=true;
    let pdf;
    let objectKey;
    try {
      pdf=await renderReport({id:requestId,name:draft.name,title:reportTypes[draft.type_id-1],language:draft.language,sections:draft.sections,reviewer:req.user.name});
      if(pdf.length>maxReportBytes)throw problem(409,'The generated PDF is too large.');
      if(storage)objectKey=await storage.save(requestId,revision,pdf);
    }finally{rendering=false;}
    let db;
    let commitAttempted=false;
    try{
      db=await pool.getConnection();
      await db.beginTransaction();
      const [row]=await db.execute(`UPDATE report_requests r JOIN leads l ON l.id=r.lead_id SET r.pdf=?,r.status='approved',
        r.approved_by=?,r.approved_at=UTC_TIMESTAMP() WHERE r.id=? AND l.assigned_to=? AND r.revision=? AND r.status='draft'`,
        [objectKey?null:pdf,req.user.id,requestId,req.user.id,revision]);
      if(!row.affectedRows)throw problem(409,'The assigned draft changed during generation.');
      if(objectKey)await db.execute('INSERT INTO report_files (report_id,object_key) VALUES (?,?)',[requestId,objectKey]);
      await db.execute('INSERT INTO audit_logs (actor_id,action,entity_id,details) VALUES (?,?,?,?)',
        [req.user.id,'report.approve',requestId,JSON.stringify({revision,storage:objectKey?'object':'database'})]);
      await notify(db,draft.customer_id,'report_ready',requestId);
      if(process.env.REPORT_READY_EMAIL==='true')await enqueueEmail(db,draft.customer_id,'report_ready',requestId);
      commitAttempted=true;
      await db.commit();
      res.json({data:{id:requestId}});
    }catch(error){
      if(db)await db.rollback();
      if(objectKey&&!commitAttempted){
        try{await storage.remove(objectKey);}
        catch{console.error('Unreferenced report object removal failed',requestId);}
      }
      throw error;
    }finally{db?.release();}
  });
  api.get('/report-requests/:id/pdf',readers,async (req,res)=>{
    const requestId=id.parse(req.params.id);
    const access=scope(req.user);
    const [[row]]=await pool.execute(`SELECT r.pdf,f.object_key FROM report_requests r JOIN leads l ON l.id=r.lead_id LEFT JOIN report_files f ON f.report_id=r.id
      WHERE r.id=? AND r.status='approved' AND ${access.sql}`,[requestId,...access.params]);
    if(!row?.pdf&&!row?.object_key)throw problem(404,'PDF unavailable.');
    if(row.object_key&&!storage)throw problem(503,'Private PDF storage is temporarily unavailable.');
    const pdf=row.object_key?await storage.read(row.object_key):row.pdf;
    res.type('application/pdf').attachment('Mahadevv-MC-R-'+requestId+'.pdf').send(pdf);
  });
}
