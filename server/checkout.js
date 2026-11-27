import {z} from 'zod';
import {recordCapturedOrder} from './crm.js';
import {notify} from './notifications.js';
import {razorpaySandbox} from './razorpay.js';

const fail=(status,publicMessage)=>Object.assign(new Error(publicMessage),{status,publicMessage});
const id=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const gatewayId=(prefix)=>z.string().max(80).regex(new RegExp('^'+prefix+'_[A-Za-z0-9]+$'));
const signature=z.string().regex(/^[a-f0-9]{64}$/i);
const text=max=>z.string().trim().min(2).max(max);
const delivery=z.object({name:text(120),street:text(220),city:text(80),state:text(80),pincode:z.string().regex(/^[1-9][0-9]{5}$/),phone:z.string().regex(/^\+?[0-9]{10,14}$/)}).strict();
const total=order=>Number(order.subtotal)+Number(order.tax)+Number(order.shipping);
const orderFields='id,customer_id,gateway_order,gateway_payment,status,subtotal,tax,shipping,created_at';

async function transact(pool,fn) {
  const db=await pool.getConnection();
  try {
    await db.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
    await db.beginTransaction();
    const result=await fn(db);
    await db.commit();
    return result;
  }catch(error){await db.rollback();throw error;}
  finally{db.release();}
}

export function createCheckout(pool,{gateway=razorpaySandbox(),shipping=process.env.SANDBOX_SHIPPING_PAISE,additionalCapture}={}) {
  const charge=typeof shipping==='number'?shipping:/^\d{1,7}$/.test(shipping??'')?Number(shipping):NaN;
  const enabled=Boolean(gateway&&Number.isSafeInteger(charge)&&charge>=0);
  async function applyPayment(payment,customerId) {
    if(payment?.status!=='captured'||payment.currency!=='INR')return null;
    const gatewayOrder=gatewayId('order').parse(payment.order_id);
    const gatewayPayment=gatewayId('pay').parse(payment.id);
    return transact(pool,async db=>{
      const [[order]]=await db.execute('SELECT '+orderFields+' FROM store_orders WHERE gateway_order=? FOR UPDATE',[gatewayOrder]);
      if(!order || customerId!==undefined&&order.customer_id!==customerId)return null;
      if(payment.amount!==total(order))throw fail(409,'Captured amount differs from the order total.');
      if(order.gateway_payment) {
        if(order.gateway_payment!==gatewayPayment)throw fail(409,'The order already has a different captured payment.');
        return {id:order.id,status:order.status};
      }
      const [lines]=await db.execute(`SELECT i.variant_id,i.quantity,v.stock FROM store_order_items i
        JOIN product_variants v ON v.id=i.variant_id WHERE i.order_id=? ORDER BY i.variant_id FOR UPDATE`,[order.id]);
      const [[hold]]=await db.execute('SELECT expires_at>UTC_TIMESTAMP() AS active FROM store_stock_reservations WHERE order_id=?',[order.id]);
      const status=hold?.active&&lines.length&&lines.every(line=>line.stock>=line.quantity)?'paid':'stock_review';
      if(status==='paid'){
        for(const line of lines)await db.execute('UPDATE product_variants SET stock=stock-? WHERE id=?',[line.quantity,line.variant_id]);
      }
      await db.execute('UPDATE store_orders SET gateway_payment=?,status=? WHERE id=?',[gatewayPayment,status,order.id]);
      await db.execute('DELETE FROM store_stock_reservations WHERE order_id=?',[order.id]);
      await recordCapturedOrder(db,order,status,total(order));
      await notify(db,order.customer_id,status==='paid'?'order_paid':'order_review',order.id);
      return {id:order.id,status};
    });
  }

  async function webhook(req,res) {
    res.set('Cache-Control','no-store');
    if(!gateway)throw fail(503,'Sandbox checkout is not configured.');
    if(!Buffer.isBuffer(req.body)||!gateway.webhookSignature(req.body,req.get('x-razorpay-signature')))throw fail(401,'Invalid webhook signature.');
    let webhook;
    try{webhook=JSON.parse(req.body.toString('utf8'));}
    catch{throw fail(400,'Invalid webhook body.');}
    if(webhook?.event==='payment.captured'){
      const payment=webhook.payload?.payment?.entity;
      if(!await applyPayment(payment))await additionalCapture?.(payment);
    }
    res.json({data:null});
  }

  function register(api,requireRole) {
    const customers=requireRole('customer');
    api.get('/checkout/config',(_req,res)=>res.json({data:{enabled,shipping:enabled?charge:null}}));
    api.get('/orders',requireRole('customer','admin','superadmin'),async(req,res)=>{
      const customer=req.user.role==='customer';
      const [data]=await pool.execute(`SELECT o.id,CASE WHEN o.status='pending' AND (r.expires_at IS NULL OR r.expires_at<=UTC_TIMESTAMP())
        THEN 'expired' ELSE o.status END AS status,o.subtotal,o.tax,o.shipping,o.created_at AS createdAt
        FROM store_orders o LEFT JOIN store_stock_reservations r ON r.order_id=o.id`+(customer?' WHERE o.customer_id=?':'')+' ORDER BY o.id DESC LIMIT 100',customer?[req.user.id]:[]);
      res.json({data});
    });
    api.post('/checkout/orders',customers,async(req,res)=>{
      if(!enabled)throw fail(503,'Sandbox checkout is not configured.');
      const {requestKey,address}=z.object({requestKey:z.uuid(),address:delivery}).strict().parse(req.body);
      const actor=req.user.id;
      const orderId=await transact(pool,async db=>{
        await db.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[actor]);
        const [[existing]]=await db.execute('SELECT id FROM store_orders WHERE customer_id=? AND request_key=?',[actor,requestKey]);
        if(existing)return existing.id;
        const [lines]=await db.execute(`SELECT c.variant_id,c.quantity,v.stock,v.active,p.visible,v.price_paise AS price,
          ROUND(c.quantity*v.price_paise*v.gst_percent/100) AS tax,CONCAT(p.name,' · ',v.label) AS label
          FROM cart_items c JOIN product_variants v ON v.id=c.variant_id JOIN products p ON p.id=v.product_id
          WHERE c.customer_id=? ORDER BY c.variant_id LIMIT 51 FOR UPDATE`,[actor]);
        if(!lines.length||lines.length>50||lines.some(line=>!line.visible||!line.active||line.stock<line.quantity))throw fail(409,'Review item availability and quantities in your cart.');
        const placeholders=lines.map(()=>'?').join(',');
        const [holds]=await db.execute(`SELECT h.variant_id,SUM(h.quantity) AS reserved FROM reserved_stock h
          JOIN store_stock_reservations r ON r.order_id=h.order_id WHERE r.expires_at>UTC_TIMESTAMP()
          AND h.variant_id IN (${placeholders}) GROUP BY h.variant_id`,lines.map(line=>line.variant_id));
        const reserved=new Map(holds.map(hold=>[hold.variant_id,Number(hold.reserved)]));
        if(lines.some(line=>line.stock-(reserved.get(line.variant_id)??0)<line.quantity))throw fail(409,'Stock is currently held by another checkout. Try again later.');
        const amounts=lines.reduce((sum,line)=>({subtotal:sum.subtotal+line.price*line.quantity,tax:sum.tax+Number(line.tax)}),{subtotal:0,tax:0});
        if(amounts.subtotal+amounts.tax+charge<100||amounts.subtotal+amounts.tax+charge>100_000_000)throw fail(400,'The payable amount is outside the sandbox checkout range.');
        const [row]=await db.execute('INSERT INTO store_orders (customer_id,request_key,subtotal,tax,shipping,delivery) VALUES (?,?,?,?,?,?)',[actor,requestKey,amounts.subtotal,amounts.tax,charge,JSON.stringify(address)]);
        await db.execute('INSERT INTO store_stock_reservations (order_id,expires_at) VALUES (?,UTC_TIMESTAMP()+INTERVAL 15 MINUTE)',[row.insertId]);
        for(const line of lines){
          await db.execute('INSERT INTO store_order_items (order_id,variant_id,label,quantity,price,tax) VALUES (?,?,?,?,?,?)',[row.insertId,line.variant_id,line.label,line.quantity,line.price,line.tax]);
          await db.execute('INSERT INTO reserved_stock (order_id,variant_id,quantity) VALUES (?,?,?)',[row.insertId,line.variant_id,line.quantity]);
        }
        return row.insertId;
      });
      const data=await transact(pool,async db=>{
        const [[order]]=await db.execute('SELECT '+orderFields+' FROM store_orders WHERE id=? FOR UPDATE',[orderId]);
        if(order.status!=='pending')return {id:order.id,status:order.status};
        const [[hold]]=await db.execute('SELECT expires_at>UTC_TIMESTAMP() AS active FROM store_stock_reservations WHERE order_id=?',[orderId]);
        if(!hold?.active)return {id:order.id,status:'expired'};
        let providerOrder=order.gateway_order;
        if(!providerOrder){
          const amount=total(order);
          const created=await gateway.createOrder(amount,'MC-S-'+order.id);
          if(created?.amount!==amount||created.currency!=='INR'||!gatewayId('order').safeParse(created.id).success)throw fail(502,'The payment provider returned an invalid order.');
          providerOrder=created.id;
          await db.execute('UPDATE store_orders SET gateway_order=? WHERE id=?',[providerOrder,order.id]);
        }
        return {id:order.id,status:order.status,amount:total(order),providerOrder,key:gateway.key};
      });
      res.json({data});
    });
    api.post('/checkout/orders/:id/verify',customers,async(req,res)=>{
      if(!enabled)throw fail(503,'Sandbox checkout is not configured.');
      const orderId=id.parse(req.params.id);
      const {paymentId,proof}=z.object({paymentId:gatewayId('pay'),proof:signature}).strict().parse(req.body);
      const [[order]]=await pool.execute('SELECT gateway_order FROM store_orders WHERE id=? AND customer_id=?',[orderId,req.user.id]);
      if(!order?.gateway_order)throw fail(404,'Order unavailable.');
      if(!gateway.checkoutSignature(order.gateway_order,paymentId,proof))throw fail(400,'Invalid checkout signature.');
      const payment=await gateway.fetchPayment(paymentId);
      if(payment.id!==paymentId||payment.order_id!==order.gateway_order)throw fail(409,'Payment does not match this order.');
      const data=await applyPayment(payment,req.user.id);
      res.json({data:data??{id:orderId,status:'pending'}});
    });
  }
  return {register,webhook};
}
