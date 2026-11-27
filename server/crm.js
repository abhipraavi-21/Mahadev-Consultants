import {z} from 'zod';
import {pipeline} from '../lib/catalogue.js';

const idSchema=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const text=max=>z.string().trim().max(max);
const schema=z.object({
  age:z.number().int().min(0).max(130).nullable(),city:text(100),address:text(500),
  birth_date:z.iso.date().nullable(),birth_time:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable(),
  birth_place:text(150),client_need:text(500),booking_status:text(80),consultation_status:text(80),
  project_value_paise:z.number().int().min(0).max(100_000_000_000).nullable(),
  payment_status:text(80),follow_up_on:z.iso.date().nullable()
}).strict();
const fields=Object.keys(schema.shape);
const empty=Object.fromEntries(fields.map(field=>[field,schema.shape[field].safeParse('').success?'':null]));
const failure=status=>Object.assign(new Error('CRM record unavailable.'),{status,publicMessage:'CRM record unavailable.'});
const filter=z.object({search:z.string().trim().max(120).default(''),stage:z.enum(pipeline).optional(),due:z.enum(['yes']).optional(),page:z.coerce.number().int().min(1).max(10000).default(1)});
const joined=' FROM leads l LEFT JOIN lead_details d ON d.lead_id=l.id ';
const today="DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE)";
function filters(query) {
  const clauses=['(?=\'\' OR LOCATE(?,l.name)>0 OR LOCATE(?,l.subject)>0 OR LOCATE(?,l.email)>0 OR LOCATE(?,l.mobile)>0 OR LOCATE(?,d.city)>0)'];
  const args=Array(6).fill(query.search);
  if(query.stage){clauses.push('l.status=?');args.push(query.stage);}
  if(query.due)clauses.push('d.follow_up_on<='+today);
  return {where:clauses.join(' AND '),args};
}
const csvField=value=>{
  const raw=String(value??'');
  const safe=/^[\s\uFEFF]*[=+@-]|^[\r\n\t]/.test(raw)?"'"+raw:raw;
  return '"'+safe.replaceAll('"','""')+'"';
};

export function registerCrm(api,pool,requireRole) {
  const workers=requireRole('consultant','staff','admin','superadmin');
  const managers=requireRole('admin','superadmin');

  api.get('/crm/overview',managers,async(_req,res)=>{
    const [[data]]=await pool.query(`SELECT
      (SELECT COUNT(*) FROM users WHERE role='customer' AND status='active') AS customers,
      (SELECT COUNT(*) FROM leads WHERE status='New Lead') AS newLeads,
      (SELECT COUNT(*) FROM store_orders) AS orders,
      (SELECT COUNT(*) FROM store_orders o JOIN store_stock_reservations r ON r.order_id=o.id WHERE o.status='pending' AND r.expires_at>UTC_TIMESTAMP()) AS pendingPayments,
      (SELECT COUNT(*) FROM report_requests WHERE status<>'approved') AS pendingReports,
      (SELECT COUNT(*) FROM booking_requests r WHERE r.cancelled_at IS NULL AND r.expires_at>UTC_TIMESTAMP() AND NOT EXISTS (SELECT 1 FROM booking_payments b WHERE b.booking_id=r.id AND b.status='confirmed')) AS activeHolds,
      (SELECT COUNT(*) FROM product_variants WHERE active AND stock<=low_stock) AS lowStock,
      (SELECT COUNT(*) FROM lead_details WHERE follow_up_on<=${today}) AS dueFollowups`);
    res.json({data});
  });
  api.get('/crm/leads',workers,async(req,res)=>{
    const query=filter.parse(req.query);
    const {where,args}=filters(query);
    const limited=['consultant','staff'].includes(req.user.role);
    const [rows]=await pool.execute(`SELECT l.id,l.name,l.email,l.mobile,l.subject,l.source,l.status,l.assigned_to,l.created_at,
      DATE_FORMAT(d.follow_up_on,'%Y-%m-%d') AS follow_up_on${joined}WHERE ${where}${limited?' AND l.assigned_to=?':''}
      ORDER BY l.id DESC LIMIT 21 OFFSET ?`,[...args,...(limited?[req.user.id]:[]),(query.page-1)*20]);
    res.json({data:rows.slice(0,20),hasMore:rows.length>20});
  });
  api.get('/crm/export.csv',managers,async(req,res)=>{
    const {where,args}=filters(filter.parse(req.query));
    const columns=['id','name','email','mobile','subject','source','status'];
    const [rows]=await pool.execute(`SELECT ${columns.map(column=>'l.'+column).join(',')},d.city,DATE_FORMAT(d.follow_up_on,'%Y-%m-%d') AS follow_up_on
      ${joined}WHERE ${where} ORDER BY l.id DESC LIMIT 5001`,args);
    if(rows.length>5000)throw Object.assign(Error('Narrow your filters before exporting more than 5,000 leads.'),{status:409,publicMessage:'Narrow your filters before exporting more than 5,000 leads.'});
    const headers=[...columns,'city','follow_up_on'];
    res.type('text/csv').attachment('mahadevv-crm.csv').send('\uFEFF'+[headers.join(','),...rows.map(row=>headers.map(key=>csvField(row[key])).join(','))].join('\r\n'));
  });

  async function lead(db,user,id,lock=false) {
    const limited=['consultant','staff'].includes(user.role);
    const [[row]]=await db.execute('SELECT id,name,email,mobile,subject,message FROM leads WHERE id=?'+(limited?' AND assigned_to=?':'')+(lock?' FOR UPDATE':''),limited?[id,user.id]:[id]);
    if(!row)throw failure(404);
    return row;
  }
  api.get('/crm/leads/:id',workers,async(req,res)=>{
    const id=idSchema.parse(req.params.id);
    const db=await pool.getConnection();
    try {
      await db.beginTransaction();
      const record=await lead(db,req.user,id,true);
      const [[details]]=await db.execute(`SELECT age,city,address,DATE_FORMAT(birth_date,'%Y-%m-%d') AS birth_date,
        TIME_FORMAT(birth_time,'%H:%i') AS birth_time,birth_place,client_need,booking_status,consultation_status,project_value_paise,payment_status,
        DATE_FORMAT(follow_up_on,'%Y-%m-%d') AS follow_up_on FROM lead_details WHERE lead_id=?`,[id]);
      const [notes]=await db.execute('SELECT n.id,n.body,u.name AS author,n.created_at AS createdAt FROM lead_notes n JOIN users u ON u.id=n.author_id WHERE n.lead_id=? ORDER BY n.id DESC LIMIT 50',[id]);
      const [reports]=await db.execute('SELECT id,status FROM report_requests WHERE lead_id=?',[id]);
      await db.commit();
      res.json({data:{record,details:details??empty,notes,reports}});
    }catch(error){await db.rollback();throw error;}finally{db.release();}
  });
  api.put('/crm/leads/:id',workers,async(req,res)=>{
    const id=idSchema.parse(req.params.id);
    const {details,note}=z.object({details:schema,note:text(2000).default('')}).strict().parse(req.body);
    const db=await pool.getConnection();
    try {
      await db.beginTransaction();
      await lead(db,req.user,id,true);
      const values=fields.map(field=>details[field]);
      await db.execute(`INSERT INTO lead_details (lead_id,${fields.join(',')}) VALUES (?,${fields.map(()=>'?').join(',')})
        ON DUPLICATE KEY UPDATE ${fields.map(field=>field+'=?').join(',')}`,[id,...values,...values]);
      if(note)await db.execute('INSERT INTO lead_notes (lead_id,author_id,body) VALUES (?,?,?)',[id,req.user.id,note]);
      await db.execute('INSERT INTO audit_logs (actor_id,action,entity_id,details) VALUES (?,?,?,?)',[req.user.id,'crm.update',id,JSON.stringify({noteAdded:Boolean(note)})]);
      await db.commit();
      res.json({data:{id}});
    }catch(error){await db.rollback();throw error;}finally{db.release();}
  });
}

export const intakeDetails=z.object({
  birthDate:z.iso.date().refine(value=>value<=new Date().toISOString().slice(0,10)),
  need:z.string().trim().min(2).max(500),
  address:text(500).default('')
}).strict();

export async function recordEnquiry(db,user,row) {
  const [result]=await db.execute('INSERT INTO leads (user_id,name,email,mobile,subject,source,message) VALUES (?,?,?,?,?,?,?)',
    [user?.id??null,row.name,row.email,row.mobile,row.subject,row.source,row.message]);
  if(row.intake)await db.execute('INSERT INTO lead_details (lead_id,birth_date,client_need,address) VALUES (?,?,?,?)',
    [result.insertId,row.intake.birthDate,row.intake.need,row.intake.address]);
  return result.insertId;
}

export async function recordCapturedOrder(db,order,status,total) {
  const [[row]]=await db.execute('SELECT o.delivery,u.name,u.email FROM store_orders o JOIN users u ON u.id=o.customer_id WHERE o.id=?',[order.id]);
  const {phone,city,street,pincode,state}=row.delivery;
  // The legacy lead source enum uses "bracelet" for both store and bracelet enquiries.
  const [lead]=await db.execute("INSERT INTO leads (user_id,name,email,mobile,subject,source,status) VALUES (?,?,?,?,?,'bracelet','Converted')",
    [order.customer_id,row.name,row.email,phone,'Bracelet order #'+order.id]);
  await db.execute('INSERT INTO order_leads (order_id,lead_id) VALUES (?,?)',[order.id,lead.insertId]);
  await db.execute('INSERT INTO lead_details (lead_id,city,address,project_value_paise,payment_status) VALUES (?,?,?,?,?)',
    [lead.insertId,city,[street,city,state,pincode].join(', '),total,status==='paid'?'Sandbox captured':'Sandbox captured · stock review']);
}
