'use client';
import {useRef,useState} from 'react';
import Link from 'next/link';
import {api} from './ui.jsx';
import {useEndpoint} from './use-endpoint.js';

const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const money=amount=>currency.format(amount/100);
const orderLabels={pending:'Awaiting payment',expired:'Stock reservation expired',paid:'Sandbox payment captured',stock_review:'Payment captured · stock review required'};
let script;
export function loadCheckout() {
  if(window.Razorpay)return Promise.resolve();
  if(!script)script=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src='https://checkout.razorpay.com/v1/checkout.js';
    tag.onload=()=>window.Razorpay?resolve():reject(new Error('Razorpay could not initialise.'));
    tag.onerror=()=>reject(new Error('Razorpay could not load.'));
    document.head.append(tag);
  }).catch(error=>{script=null;throw error;});
  return script;
}

export function CheckoutAvailability({hasItems}) {
  const settings=useEndpoint('/checkout/config');
  if(settings.loading)return null;
  if(settings.error)return <p role="alert">{settings.error}</p>;
  return settings.data.enabled&&hasItems?<Link className="button" href="/checkout">Open sandbox checkout</Link>:<p>Online checkout is currently unavailable.</p>;
}

export function Checkout() {
  const settings=useEndpoint('/checkout/config');
  const session=useEndpoint('/session');
  const cart=useEndpoint(session.data?.role==='customer'?'/cart':null);
  const [status,setStatus]=useState({});
  const previous=useRef(null);
  async function buy(event) {
    event.preventDefault();
    const address=Object.fromEntries(new FormData(event.currentTarget));
    const snapshot=JSON.stringify({address,lines:cart.data.lines.map(({id,quantity,pricePaise,gst})=>({id,quantity,pricePaise,gst})),shipping:settings.data.shipping});
    if(previous.current?.snapshot!==snapshot)previous.current={snapshot,requestKey:crypto.randomUUID()};
    setStatus({busy:true});
    try {
      await loadCheckout();
      const {data:order}=await api('/checkout/orders',{method:'POST',body:JSON.stringify({requestKey:previous.current.requestKey,address})});
      if(order.status==='expired'){
        previous.current=null;
        throw Error('Your stock reservation expired. Start a new checkout.');
      }
      if(order.status!=='pending'){setStatus({order});return;}
      const expected=cart.data.subtotal+cart.data.tax+settings.data.shipping;
      if(order.amount!==expected) {
        cart.reload();
        previous.current=null;
        throw Error('The order total changed. Review the new total before paying.');
      }
      const payment=new window.Razorpay({
        key:order.key,order_id:order.providerOrder,amount:order.amount,currency:'INR',
        name:'Mahadevv Consultant',description:'Sandbox order #'+order.id,
        modal:{ondismiss:()=>setStatus({message:'Checkout closed. You can retry this order.'})},
        handler:async response=>{
          setStatus({busy:true});
          try {
            const {data}=await api('/checkout/orders/'+order.id+'/verify',{method:'POST',body:JSON.stringify({
              paymentId:response.razorpay_payment_id,proof:response.razorpay_signature
            })});
            setStatus({order:data});
          }catch(error){setStatus({error:error.message});}
        }
      });
      payment.on('payment.failed',()=>setStatus({message:'Payment failed. Retry after closing the payment window.'}));
      payment.open();
    }catch(error){setStatus({error:error.message});}
  }
  if(settings.loading||session.loading)return <p role="status">Checking checkout availability…</p>;
  if(settings.error||session.error||cart.error)return <p role="alert">{settings.error||session.error||cart.error}</p>;
  if(!settings.data.enabled)return <p>Sandbox checkout is awaiting configuration.</p>;
  if(session.data?.role!=='customer')return <Link className="button" href="/login">Sign in as a customer</Link>;
  if(cart.loading)return <p role="status">Loading cart…</p>;
  if(status.order)return <p role="status">Order #{status.order.id} · {orderLabels[status.order.status]}. <Link className="textLink" href="/portal#store-orders">View orders</Link>.</p>;
  if(!cart.data.lines?.length||cart.data.lines.some(line=>!line.available))return <p>Review availability before checkout. <Link className="textLink" href="/cart">View cart</Link></p>;
  return <div className="reading">
    <p>Razorpay test mode. Checkout reserves stock for 15 minutes. Use sandbox payment details.</p>
    <p>Items {money(cart.data.subtotal)} · GST {money(cart.data.tax)} · Shipping {money(settings.data.shipping)}</p>
    <p><strong>Total {money(cart.data.subtotal+cart.data.tax+settings.data.shipping)}</strong></p>
    <form className="form" onSubmit={buy}>
      <label>Recipient name<input name="name" required maxLength={120} autoComplete="shipping name"/></label>
      <label>Street address<input name="street" required maxLength={220} autoComplete="shipping street-address"/></label>
      <div className="formColumns"><label>City<input name="city" required maxLength={80} autoComplete="shipping address-level2"/></label>
        <label>State<input name="state" required maxLength={80} autoComplete="shipping address-level1"/></label></div>
      <div className="formColumns"><label>PIN code<input name="pincode" required inputMode="numeric" pattern="[1-9][0-9]{5}" autoComplete="shipping postal-code"/></label>
        <label>Phone<input name="phone" type="tel" required maxLength={15} autoComplete="shipping tel"/></label></div>
      <button className="button" disabled={status.busy}>Pay in sandbox</button>
      {status.error&&<p role="alert">{status.error}</p>}
      {status.message&&<p role="status">{status.message}</p>}
    </form>
  </div>;
}

export function Orders() {
  const orders=useEndpoint('/orders');
  return <section id="store-orders" className="rule">
    <h2>Bracelet orders</h2>
    {orders.loading?<p role="status">Loading orders…</p>:orders.error?<p role="alert">{orders.error}</p>:!orders.data.length?<p>No orders yet.</p>:
      <div className="tableScroll"><table><thead><tr><th>Reference</th><th>Amount</th><th>Status</th></tr></thead><tbody>
        {orders.data.map(order=><tr key={order.id}><td>#{order.id}</td><td>{money(Number(order.subtotal)+Number(order.tax)+Number(order.shipping))}</td><td>{orderLabels[order.status]}</td></tr>)}
      </tbody></table></div>}
  </section>;
}
