import {z} from 'zod';
import {razorpaySandbox} from './razorpay.js';
import {notify} from './notifications.js';

const id=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const providerId=prefix=>z.string().max(80).regex(new RegExp('^'+prefix+'_[A-Za-z0-9]+$'));
const fail=(status,publicMessage)=>Object.assign(new Error(publicMessage),{status,publicMessage});

async function transact(pool,operation) {
  const db=await pool.getConnection();
  try{
    await db.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await db.beginTransaction();
    const result=await operation(db);
    await db.commit();
    return result;
  }catch(error){await db.rollback();throw error;}
  finally{db.release();}
}

export function createBookingPayments(pool,{gateway=razorpaySandbox(),serviceIds=process.env.SANDBOX_BOOKING_SERVICE_IDS?.split(',').map(value=>Number(value.trim()))??[]}={}) {
  const allowed=new Set(serviceIds.filter(value=>Number.isSafeInteger(value)&&value>0));
  async function capture(payment,actor) {
    if(payment?.status!=='captured'||payment.currency!=='INR')return null;
    const orderId=providerId('order').parse(payment.order_id);
    const paymentId=providerId('pay').parse(payment.id);
    const [[match]]=await pool.execute('SELECT b.booking_id,r.customer_id FROM booking_payments b JOIN booking_requests r ON r.id=b.booking_id WHERE b.provider_order=?',[orderId]);
    if(!match||actor!==undefined&&match.customer_id!==actor)return null;
    return transact(pool,async db=>{
      await db.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[match.customer_id]);
      const [[booking]]=await db.execute('SELECT id,slot_id,lead_id,cancelled_at,expires_at FROM booking_requests WHERE id=? FOR UPDATE',[match.booking_id]);
      const [[slot]]=await db.execute('SELECT id,blocked,starts_at FROM consultant_slots WHERE id=? FOR UPDATE',[booking.slot_id]);
      const [[record]]=await db.execute('SELECT amount,status,provider_payment FROM booking_payments WHERE booking_id=? FOR UPDATE',[booking.id]);
      if(payment.amount!==record.amount)throw fail(409,'Captured amount differs from the booking total.');
      if(record.provider_payment){
        if(record.provider_payment!==paymentId)throw fail(409,'A different payment is recorded for this booking.');
        return {id:booking.id,status:record.status};
      }
      const [[valid]]=await db.execute('SELECT r.cancelled_at IS NULL AND r.expires_at>UTC_TIMESTAMP() AND NOT s.blocked AND s.starts_at>UTC_TIMESTAMP() AS active FROM booking_requests r JOIN consultant_slots s ON s.id=r.slot_id WHERE r.id=?',[booking.id]);
      const status=slot&&valid?.active?'confirmed':'review';
      await db.execute('UPDATE booking_payments SET status=?,provider_payment=?,captured_at=UTC_TIMESTAMP() WHERE booking_id=?',[status,paymentId,booking.id]);
      if(status==='confirmed')await db.execute("UPDATE leads SET status='Converted' WHERE id=?",[booking.lead_id]);
      const bookingStatus=status==='confirmed'?'Sandbox confirmed':'Payment review';
      await db.execute(`INSERT INTO lead_details (lead_id,booking_status,project_value_paise,payment_status) VALUES (?,?,?,'Sandbox captured')
        ON DUPLICATE KEY UPDATE booking_status=?,project_value_paise=?,payment_status='Sandbox captured'`,
        [booking.lead_id,bookingStatus,record.amount,bookingStatus,record.amount]);
      await notify(db,match.customer_id,status==='confirmed'?'booking_confirmed':'booking_review',booking.id);
      return {id:booking.id,status};
    });
  }

  function register(api,requireRole) {
    const customer=requireRole('customer');
    api.get('/booking-payments/config',(_req,res)=>res.json({data:{enabled:Boolean(gateway&&allowed.size),serviceIds:[...allowed]}}));
    api.post('/booking-requests/:id/payment',customer,async(req,res)=>{
      if(!gateway)throw fail(503,'Sandbox booking payments are awaiting configuration.');
      const bookingId=id.parse(req.params.id);
      const data=await transact(pool,async db=>{
        await db.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
        const [[booking]]=await db.execute('SELECT id,slot_id FROM booking_requests WHERE id=? AND customer_id=? FOR UPDATE',[bookingId,req.user.id]);
        if(!booking)throw fail(404,'Booking unavailable.');
        await db.execute('SELECT id FROM consultant_slots WHERE id=? FOR UPDATE',[booking.slot_id]);
        const [[existing]]=await db.execute('SELECT status,amount,provider_order FROM booking_payments WHERE booking_id=? FOR UPDATE',[bookingId]);
        if(existing&&existing.status!=='pending')return {id:bookingId,status:existing.status};
        const [[quote]]=await db.execute(`SELECT s.service_id AS serviceId,v.price_rupees*100+ROUND(v.price_rupees*COALESCE(v.gst_percent,0)) AS amount
          FROM booking_requests r JOIN consultant_slots s ON s.id=r.slot_id JOIN services v ON v.id=s.service_id
          JOIN users u ON u.id=s.consultant_id WHERE r.id=? AND r.cancelled_at IS NULL AND r.expires_at>UTC_TIMESTAMP()
          AND NOT s.blocked AND s.starts_at>UTC_TIMESTAMP() AND v.available AND u.status='active' AND u.role='consultant'`,[bookingId]);
        if(!quote)throw fail(409,'This hold is no longer available.');
        if(!allowed.has(quote.serviceId))throw fail(409,'Online payment is unavailable for this service.');
        const amount=Number(existing?.amount??quote.amount);
        if(!Number.isSafeInteger(amount)||amount<100||amount>100_000_000)throw fail(409,'This service requires a price quotation.');
        let order=existing?.provider_order;
        if(!order){
          const result=await gateway.createOrder(amount,'MC-B-'+bookingId);
          if(result?.amount!==amount||result.currency!=='INR'||!providerId('order').safeParse(result.id).success)throw fail(502,'The provider returned an invalid booking order.');
          order=result.id;
          await db.execute('INSERT INTO booking_payments (booking_id,provider_order,amount) VALUES (?,?,?)',[bookingId,order,amount]);
        }
        return {id:bookingId,status:'pending',providerOrder:order,amount,key:gateway.key};
      });
      res.json({data});
    });
    api.post('/booking-requests/:id/payment/verify',customer,async(req,res)=>{
      if(!gateway)throw fail(503,'Sandbox booking payments are awaiting configuration.');
      const bookingId=id.parse(req.params.id);
      const {paymentId,proof}=z.object({paymentId:providerId('pay'),proof:z.string().regex(/^[a-f0-9]{64}$/i)}).strict().parse(req.body);
      const [[record]]=await pool.execute('SELECT b.provider_order FROM booking_payments b JOIN booking_requests r ON r.id=b.booking_id WHERE b.booking_id=? AND r.customer_id=?',[bookingId,req.user.id]);
      if(!record?.provider_order)throw fail(404,'Booking payment unavailable.');
      if(!gateway.checkoutSignature(record.provider_order,paymentId,proof))throw fail(400,'Invalid checkout signature.');
      const payment=await gateway.fetchPayment(paymentId);
      if(payment?.id!==paymentId||payment.order_id!==record.provider_order)throw fail(409,'Payment does not match this booking.');
      res.json({data:await capture(payment,req.user.id)??{id:bookingId,status:'pending'}});
    });
  }
  return {register,capture};
}
