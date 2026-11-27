import {notify} from './notifications.js';
import {z} from 'zod';

const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const catalogueFields = 'id,category,slug,name,description,price_rupees,gst_percent,pricing_note,available';
const confirmed="EXISTS (SELECT 1 FROM booking_payments b WHERE b.booking_id=r.id AND b.status='confirmed')";
const held = `r.cancelled_at IS NULL AND r.expires_at>UTC_TIMESTAMP() AND NOT ${confirmed}`;
const occupied = `r.cancelled_at IS NULL AND (r.expires_at>UTC_TIMESTAMP() OR ${confirmed})`;
const utc = value => new Date(value);
const slotDate = column => `DATE_FORMAT(${column}, '%Y-%m-%dT%H:%i:%sZ')`;
const problem = (status,message) => Object.assign(new Error(message),{status,publicMessage:message});

async function transaction(pool,operation) {
  const db=await pool.getConnection();
  try {
    await db.beginTransaction();
    const result=await operation(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

async function audit(db,actor,action,entity,details) {
  await db.execute('INSERT INTO audit_logs (actor_id,action,entity_id,details) VALUES (?,?,?,?)',
    [actor,action,entity,JSON.stringify(details)]);
}

export function registerConsultations(api,pool,requireRole) {
  const managers=requireRole('admin','superadmin');
  const customer=requireRole('customer');
  const readers=requireRole('customer','staff','consultant','admin','superadmin');

  api.get('/services',async (_req,res)=>{
    const [data]=await pool.query(`SELECT ${catalogueFields} FROM services WHERE available=TRUE ORDER BY id`);
    res.json({data});
  });
  api.get('/schedule/services',managers,async (_req,res)=>{
    const [data]=await pool.query(`SELECT ${catalogueFields} FROM services ORDER BY id`);
    res.json({data});
  });
  api.patch('/schedule/services/:id',managers,async (req,res)=>{
    const serviceId=id.parse(req.params.id);
    const service=z.object({
      description:z.string().trim().min(1).max(4000),
      price:z.number().int().min(0).max(10000000).nullable(),
      gst:z.number().min(0).max(100).nullable(),
      note:z.string().trim().max(500).nullable(),
      available:z.boolean()
    }).strict().parse(req.body);
    await transaction(pool,async db=>{
      const [[existing]]=await db.execute('SELECT id FROM services WHERE id=? FOR UPDATE',[serviceId]);
      if(!existing)throw problem(404,'Service unavailable.');
      await db.execute('UPDATE services SET description=?,price_rupees=?,gst_percent=?,pricing_note=?,available=? WHERE id=?',
        [service.description,service.price,service.gst,service.note,service.available,serviceId]);
      await audit(db,req.user.id,'service.update',serviceId,service);
    });
    res.json({data:{id:serviceId}});
  });
  api.get('/slots',async (req,res)=>{
    const serviceId=id.parse(req.query.service);
    const [data]=await pool.execute(`SELECT s.id,${slotDate('s.starts_at')} AS startsAt,${slotDate('s.ends_at')} AS endsAt
      FROM consultant_slots s JOIN services v ON v.id=s.service_id JOIN users u ON u.id=s.consultant_id
      WHERE s.service_id=? AND v.available=TRUE AND u.status='active' AND u.role='consultant' AND s.blocked=FALSE
        AND s.starts_at>UTC_TIMESTAMP()+INTERVAL 15 MINUTE
        AND NOT EXISTS (SELECT 1 FROM booking_requests r WHERE r.slot_id=s.id AND ${occupied})
      ORDER BY s.starts_at LIMIT 60`,[serviceId]);
    res.json({data});
  });
  api.get('/schedule/slots',managers,async (_req,res)=>{
    const [data]=await pool.query(`SELECT s.id,${slotDate('s.starts_at')} AS startsAt,${slotDate('s.ends_at')} AS endsAt,
      s.blocked,u.name AS consultant,v.name AS service,
      EXISTS (SELECT 1 FROM booking_requests r WHERE r.slot_id=s.id AND ${occupied}) AS reserved
      FROM consultant_slots s JOIN services v ON v.id=s.service_id JOIN users u ON u.id=s.consultant_id
      WHERE s.ends_at>UTC_TIMESTAMP() ORDER BY s.starts_at LIMIT 100`);
    res.json({data});
  });
  api.post('/schedule/slots',managers,async (req,res)=>{
    const {consultantId,serviceId,startsAt,duration}=z.object({
      consultantId:id,serviceId:id,startsAt:z.iso.datetime(),duration:z.number().int().min(15).max(240)
    }).strict().parse(req.body);
    const start=utc(startsAt);
    if(+start<Date.now()+15*60_000 || +start>Date.now()+365*86400_000 || start.getUTCSeconds() || start.getUTCMilliseconds()) {
      throw problem(400,'Choose a start time at least 15 minutes ahead and within the next year.');
    }
    const end=new Date(+start+duration*60_000);
    const slotId=await transaction(pool,async db=>{
      const [[consultant]]=await db.execute("SELECT id FROM users WHERE id=? AND role='consultant' AND status='active' FOR UPDATE",[consultantId]);
      if(!consultant)throw problem(400,'Choose an active consultant.');
      const [[service]]=await db.execute('SELECT id FROM services WHERE id=? AND available=TRUE',[serviceId]);
      if(!service)throw problem(400,'Choose an available service.');
      const [[overlap]]=await db.execute('SELECT id FROM consultant_slots WHERE consultant_id=? AND starts_at<? AND ends_at>? LIMIT 1',
        [consultantId,end,start]);
      if(overlap)throw problem(409,'The consultant already has an overlapping slot.');
      const [row]=await db.execute('INSERT INTO consultant_slots (consultant_id,service_id,starts_at,ends_at) VALUES (?,?,?,?)',
        [consultantId,serviceId,start,end]);
      await audit(db,req.user.id,'slot.create',row.insertId,{consultantId,serviceId,startsAt,duration});
      return row.insertId;
    });
    res.status(201).json({data:{id:slotId}});
  });
  api.patch('/schedule/slots/:id',managers,async (req,res)=>{
    const slotId=id.parse(req.params.id);
    const {blocked}=z.object({blocked:z.boolean()}).strict().parse(req.body);
    await transaction(pool,async db=>{
      const [[slot]]=await db.execute('SELECT id FROM consultant_slots WHERE id=? AND starts_at>UTC_TIMESTAMP() FOR UPDATE',[slotId]);
      if(!slot)throw problem(404,'Slot unavailable.');
      const [[reservation]]=await db.execute(`SELECT r.id FROM booking_requests r WHERE r.slot_id=? AND ${occupied} LIMIT 1`,[slotId]);
      if(blocked&&reservation)throw problem(409,'Cancel the active request before blocking this slot.');
      await db.execute('UPDATE consultant_slots SET blocked=? WHERE id=?',[blocked,slotId]);
      await audit(db,req.user.id,'slot.update',slotId,{blocked});
    });
    res.json({data:{id:slotId,blocked}});
  });
  api.post('/booking-requests',customer,async (req,res)=>{
    const {slotId,mobile}=z.object({
      slotId:id,mobile:z.string().trim().regex(/^\+?[0-9][0-9 ()-]{7,17}$/),consent:z.literal(true)
    }).strict().parse(req.body);
    const data=await transaction(pool,async db=>{
      await db.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      const [[slot]]=await db.execute('SELECT id,service_id,consultant_id,blocked,starts_at FROM consultant_slots WHERE id=? AND starts_at>UTC_TIMESTAMP()+INTERVAL 15 MINUTE FOR UPDATE',[slotId]);
      if(!slot||slot.blocked)throw problem(409,'This slot is no longer available.');
      const [[service]]=await db.execute('SELECT name FROM services WHERE id=? AND available=TRUE FOR SHARE',[slot.service_id]);
      const [[consultant]]=await db.execute("SELECT id FROM users WHERE id=? AND role='consultant' AND status='active'",[slot.consultant_id]);
      if(!service||!consultant)throw problem(409,'This slot is no longer available.');
      const [[existing]]=await db.execute(`SELECT r.id,r.customer_id,r.slot_id,${confirmed} AS isConfirmed,${slotDate('r.expires_at')} AS expiresAt
        FROM booking_requests r WHERE (r.slot_id=? AND ${occupied}) OR (r.customer_id=? AND ${held}) LIMIT 1`,[slotId,req.user.id]);
      if(existing?.customer_id===req.user.id&&existing.slot_id===slotId&&!existing.isConfirmed&&Date.parse(existing.expiresAt)>Date.now()) return {id:existing.id,expiresAt:existing.expiresAt};
      if(existing)throw problem(409,existing.customer_id===req.user.id?'Cancel your current hold before requesting another.':'This slot is already on hold.');
      const [lead]=await db.execute("INSERT INTO leads (user_id,assigned_to,name,email,mobile,subject,source) VALUES (?,?,?,?,?,?,'consultation')",
        [req.user.id,slot.consultant_id,req.user.name,req.user.email,mobile,service.name]);
      const [request]=await db.execute('INSERT INTO booking_requests (slot_id,customer_id,lead_id,expires_at) VALUES (?,?,?,UTC_TIMESTAMP()+INTERVAL 15 MINUTE)',
        [slotId,req.user.id,lead.insertId]);
      const [[reservation]]=await db.execute(`SELECT id,${slotDate('expires_at')} AS expiresAt FROM booking_requests WHERE id=?`,[request.insertId]);
      await notify(db,req.user.id,'booking_created',request.insertId);
      return reservation;
    });
    res.status(201).json({data});
  });
  api.get('/booking-requests',readers,async (req,res)=>{
    const {role,id:actor}=req.user;
    const scope=role==='customer'?'r.customer_id=?':['consultant','staff'].includes(role)?'s.consultant_id=?':'TRUE';
    const [data]=await pool.execute(`SELECT r.id,s.service_id AS serviceId,v.name AS service,u.name AS customer,${slotDate('s.starts_at')} AS startsAt,
      ${slotDate('r.expires_at')} AS expiresAt,
      CASE WHEN ${confirmed} THEN 'Sandbox confirmed' WHEN b.status='review' THEN 'Payment review' WHEN r.cancelled_at IS NOT NULL THEN 'Cancelled' WHEN r.expires_at<=UTC_TIMESTAMP() THEN 'Expired' ELSE 'On hold' END AS status,
      (v.price_rupees IS NOT NULL) AS hasPrice
      FROM booking_requests r JOIN consultant_slots s ON s.id=r.slot_id JOIN services v ON v.id=s.service_id
      JOIN users u ON u.id=r.customer_id LEFT JOIN booking_payments b ON b.booking_id=r.id WHERE ${scope} ORDER BY r.id DESC LIMIT 100`,scope==='TRUE'?[]:[actor]);
    res.json({data});
  });
  api.patch('/booking-requests/:id/time',customer,async(req,res)=>{
    const requestId=id.parse(req.params.id);
    const {slotId}=z.object({slotId:id}).strict().parse(req.body);
    const data=await transaction(pool,async db=>{
      await db.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      const [[request]]=await db.execute(`SELECT r.slot_id,${slotDate('r.expires_at')} AS expiresAt
        FROM booking_requests r WHERE r.id=? AND r.customer_id=? AND ${held} FOR UPDATE`,[requestId,req.user.id]);
      if(!request)throw problem(404,'Active hold unavailable.');
      if(request.slot_id===slotId)return {id:requestId,slotId,expiresAt:request.expiresAt};
      const [slots]=await db.execute(`SELECT id,service_id,consultant_id,blocked,starts_at>UTC_TIMESTAMP()+INTERVAL 15 MINUTE AS upcoming
        FROM consultant_slots WHERE id IN (?,?) ORDER BY id FOR UPDATE`,[request.slot_id,slotId]);
      const source=slots.find(row=>row.id===request.slot_id);
      const target=slots.find(row=>row.id===slotId);
      if(!target?.upcoming||target.blocked||target.service_id!==source.service_id)throw problem(409,'Choose another available time for the same service.');
      const [[eligible]]=await db.execute(`SELECT v.id FROM services v JOIN users u ON u.id=?
        WHERE v.id=? AND v.available AND u.status='active' AND u.role='consultant'`,[target.consultant_id,target.service_id]);
      const [[taken]]=await db.execute(`SELECT r.id FROM booking_requests r WHERE r.slot_id=? AND ${occupied} LIMIT 1`,[slotId]);
      if(!eligible||taken)throw problem(409,'This time is no longer available.');
      const [updated]=await db.execute(`UPDATE booking_requests r SET slot_id=? WHERE r.id=? AND ${held}`,[slotId,requestId]);
      if(!updated.affectedRows)throw problem(409,'This hold expired. Request a new time.');
      await db.execute('UPDATE leads l JOIN booking_requests r ON r.lead_id=l.id SET l.assigned_to=? WHERE r.id=?',[target.consultant_id,requestId]);
      await audit(db,req.user.id,'booking.move',requestId,{from:request.slot_id,to:slotId});
      await notify(db,req.user.id,'booking_moved',requestId);
      return {id:requestId,slotId,expiresAt:request.expiresAt};
    });
    res.json({data});
  });
  api.delete('/booking-requests/:id',requireRole('customer','admin','superadmin'),async (req,res)=>{
    const requestId=id.parse(req.params.id);
    await transaction(pool,async db=>{
      const [[request]]=await db.execute('SELECT slot_id,customer_id FROM booking_requests WHERE id=?',[requestId]);
      if(!request||(req.user.role==='customer'&&request.customer_id!==req.user.id))throw problem(404,'Request unavailable.');
      await db.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[request.customer_id]);
      const [[current]]=await db.execute('SELECT slot_id FROM booking_requests WHERE id=? FOR UPDATE',[requestId]);
      await db.execute('SELECT id FROM consultant_slots WHERE id=? FOR UPDATE',[current.slot_id]);
      const [update]=await db.execute(`UPDATE booking_requests r SET cancelled_at=UTC_TIMESTAMP() WHERE r.id=? AND ${held}`,[requestId]);
      if(update.affectedRows){
        await audit(db,req.user.id,'booking.cancel',requestId,{});
        await notify(db,request.customer_id,'booking_cancelled',requestId);
      }
    });
    res.json({data:{id:requestId}});
  });
}
