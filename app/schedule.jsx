'use client';
import {useState} from 'react';
import Link from 'next/link';
import {api} from './ui.jsx';
import {loadCheckout} from './checkout.jsx';
import {useEndpoint} from './use-endpoint.js';

const formatter = new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const display = value => formatter.format(new Date(value));

export function SlotRequest({subject}) {
  const services=useEndpoint('/services');
  const session=useEndpoint('/session');
  const [choice,setChoice]=useState(null);
  const selected=choice??(services.data.find(service=>service.name===subject)?.id||'');
  const slots=useEndpoint(selected?'/slots?service='+selected:null);
  const [result,setResult]=useState({});
  async function submit(event) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    setResult({pending:true});
    try{
      const {data}=await api('/booking-requests',{method:'POST',body:JSON.stringify({
        slotId:Number(fields.get('slot')),mobile:fields.get('mobile'),consent:fields.get('consent')==='on'
      })});
      slots.reload();
      setResult({booking:data});
    }catch(error){setResult({error:error.message});slots.reload();}
  }

  return <section className="bookingTimes" aria-labelledby="booking-times-title">
    <div className="bookingTimesHeader">
      <div>
        <h2 id="booking-times-title">Available times</h2>
        <p>Times are in India Standard Time. A 15-minute hold keeps a slot available while you complete your booking.</p>
      </div>
      <label>Consultation service<select value={selected} onChange={event=>{setChoice(event.target.value);setResult({});}} disabled={services.loading||result.pending}>
        <option value="">Choose a service</option>{services.data.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
    </div>
    {services.error&&<p role="alert">{services.error}</p>}
    {selected&&<div className="result">
      {slots.loading&&<p role="status">Checking current availability…</p>}
      {slots.error&&<p role="alert">{slots.error}</p>}
      {!slots.loading&&!slots.error&&slots.data.length===0&&<p>No times are currently available for this service. <Link className="textLink" href="#booking-enquiry">Send an enquiry</Link> to discuss availability.</p>}
      {result.booking&&<p role="status">Hold #{result.booking.id} expires at {display(result.booking.expiresAt)}. <Link className="textLink" href="/portal">View or cancel the hold</Link>.</p>}
      {result.error&&<p role="alert">{result.error}</p>}
      {slots.data.length>0&&<form className="form" onSubmit={submit}>
        <label>Available time<select name="slot" required defaultValue=""><option value="">Choose a time</option>{slots.data.map(slot=><option key={slot.id} value={slot.id}>{display(slot.startsAt)}</option>)}</select></label>
        {session.data?.role==='customer'?<>
          <label>Mobile number<input name="mobile" type="tel" required maxLength={20} autoComplete="tel"/></label>
          <label className="checkbox"><input name="consent" type="checkbox" required/> I agree to be contacted about this request.</label>
          <button className="button" disabled={result.pending}>Hold this time</button>
        </>:<Link className="textLink" href="/login">Sign in as a customer to request a time</Link>}
      </form>}
    </div>}
  </section>;
}

function ChangeTime({entry,done}) {
  const slots=useEndpoint('/slots?service='+entry.serviceId);
  const [status,setStatus]=useState({});
  async function submit(event) {
    event.preventDefault();
    const slotId=Number(new FormData(event.currentTarget).get('slotId'));
    setStatus({busy:true});
    try {
      await api('/booking-requests/'+entry.id+'/time',{method:'PATCH',body:JSON.stringify({slotId})});
      done();
    }catch(error){setStatus({error:error.message});slots.reload();}
  }
  return <form className="form result" onSubmit={submit}>
    <h3>Change time for hold #{entry.id}</h3>
    <p>The current hold expires at {display(entry.expiresAt)}. Changing the time keeps that expiry.</p>
    {(slots.error||status.error)&&<p role="alert">{status.error||slots.error}</p>}
    {slots.loading?<p role="status">Loading times…</p>:!slots.data.length?<p>No other time is available.</p>:<>
      <label>New time (IST)<select name="slotId" defaultValue="" required><option value="">Choose another time</option>
        {slots.data.map(slot=><option key={slot.id} value={slot.id}>{display(slot.startsAt)}</option>)}
      </select></label>
      <button className="button" disabled={status.busy}>Move hold</button>
    </>}
  </form>;
}

function BookingPayment({entry,onUpdate}) {
  const [status,setStatus]=useState({});
  async function start(){
    setStatus({busy:true});
    try{
      await loadCheckout();
      const path='/booking-requests/'+entry.id+'/payment';
      const {data}=await api(path,{method:'POST'});
      if(data.status!=='pending'){onUpdate();return;}
      const payment=new window.Razorpay({
        key:data.key,order_id:data.providerOrder,amount:data.amount,currency:'INR',
        name:'Mahadevv Consultant',description:'Sandbox consultation #'+entry.id,
        modal:{ondismiss:()=>setStatus({message:'Checkout closed. You can retry while the hold is active.'})},
        handler:async response=>{
          try{
            const {data:verified}=await api(path+'/verify',{method:'POST',body:JSON.stringify({paymentId:response.razorpay_payment_id,proof:response.razorpay_signature})});
            if(verified.status==='pending')setStatus({message:'Awaiting verified capture. Refresh appointment history shortly.'});
            else onUpdate();
          }catch(error){setStatus({error:error.message});}
        }
      });
      payment.open();
    }catch(error){setStatus({error:error.message});}
  }
  return <div>
    <button type="button" className="button" onClick={start} disabled={status.busy}>Pay in sandbox</button>
    {status.message&&<p role="status">{status.message}</p>}{status.error&&<p role="alert">{status.error}</p>}
  </div>;
}

export function BookingHistory({canCancel,canMove=false}) {
  const entries=useEndpoint('/booking-requests');
  const paymentConfig=useEndpoint(canMove?'/booking-payments/config':null);
  const [moving,setMoving]=useState(null);
  const [state,setState]=useState({});
  async function cancel(id) {
    if(!window.confirm('Release this reserved time?'))return;
    setState({busy:true});
    try{await api('/booking-requests/'+id,{method:'DELETE'});entries.reload();setMoving(null);setState({});}
    catch(error){setState({error:error.message});}
  }
  return <section id="bookings" className="rule">
    <div className="sectionHeader"><h2>Appointment requests</h2><button type="button" onClick={entries.reload}>Refresh</button></div>
    {(state.error||entries.error)&&<p role="alert">{state.error||entries.error}</p>}
    {entries.loading?<p role="status">Loading requests…</p>:entries.data.length===0?<p>No appointment requests yet.</p>:
      <div className="tableScroll"><table><thead><tr><th>Reference</th><th>Service</th><th>Requested time (IST)</th><th>Status</th>{canCancel&&<th>Action</th>}</tr></thead>
        <tbody>{entries.data.map(entry=><tr key={entry.id}><td>#{entry.id}</td><td>{entry.service}</td><td>{display(entry.startsAt)}</td><td>{entry.status}{entry.status==='On hold'&&<small>Until {display(entry.expiresAt)}</small>}</td>{canCancel&&<td>{entry.status==='On hold'&&<div className="actions">{canMove&&entry.hasPrice&&paymentConfig.data?.enabled&&paymentConfig.data.serviceIds.includes(entry.serviceId)&&<BookingPayment entry={entry} onUpdate={entries.reload}/>} {canMove&&<button className="button" disabled={state.busy} onClick={()=>setMoving(moving?.id===entry.id?null:entry)}>Change time</button>}<button className="button" disabled={state.busy} onClick={()=>cancel(entry.id)}>Cancel hold</button></div>}</td>}</tr>)}</tbody>
      </table></div>}
    {moving&&<ChangeTime key={moving.id} entry={moving} done={()=>{setMoving(null);entries.reload();}}/>}
  </section>;
}

function CatalogueEditor({services}) {
  const [id,setId]=useState('');
  const selected=services.data.find(service=>String(service.id)===id);
  const [status,setStatus]=useState({});
  async function save(event) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    const value=key=>fields.get(key)===''?null:Number(fields.get(key));
    setStatus({pending:true});
    try {
      await api('/schedule/services/'+selected.id,{method:'PATCH',body:JSON.stringify({
        description:fields.get('description'),price:value('price'),gst:value('gst'),note:fields.get('note')||null,available:fields.get('available')==='on'
      })});
      services.reload();
      setStatus({message:'Service saved.'});
    } catch(error){setStatus({error:error.message});}
  }
  return <section id="service-settings" className="rule">
    <h2>Service catalogue</h2>
    {services.error&&<p role="alert">{services.error}</p>}
    <label>Select a service<select value={id} onChange={event=>{setId(event.target.value);setStatus({});}}>
      <option value="">Choose a service</option>{services.data.map(service=><option key={service.id} value={service.id}>{service.name}{service.available?'':' (hidden)'}</option>)}
    </select></label>
    {selected&&<form key={selected.id} className="form result" onSubmit={save}>
      <label>Description<textarea name="description" required maxLength={4000} defaultValue={selected.description}/></label>
      <div className="formColumns">
        <label>Price (₹)<input type="number" name="price" min="0" max="10000000" defaultValue={selected.price_rupees??''}/></label>
        <label>GST (%)<input type="number" name="gst" step=".01" min="0" max="100" defaultValue={selected.gst_percent??''}/></label>
      </div>
      <label>Pricing notes<input name="note" maxLength={500} defaultValue={selected.pricing_note??''}/></label>
      <label className="checkbox"><input type="checkbox" name="available" defaultChecked={Boolean(selected.available)}/> Show in public catalogue</label>
      <button className="button" disabled={status.pending}>Save service</button>
    </form>}
    {status.error&&<p role="alert">{status.error}</p>}
    {status.message&&<p role="status">{status.message}</p>}
  </section>;
}

export function ScheduleManager() {
  const services=useEndpoint('/schedule/services');
  const people=useEndpoint('/lead-assignees');
  const slots=useEndpoint('/schedule/slots');
  const [status,setStatus]=useState({});
  async function create(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    setStatus({pending:true});
    try{
      await api('/schedule/slots',{method:'POST',body:JSON.stringify({
        consultantId:Number(values.get('consultant')),serviceId:Number(values.get('service')),
        startsAt:new Date(values.get('start')+'+05:30').toISOString(),duration:Number(values.get('duration'))
      })});
      slots.reload();
      form.reset();
      setStatus({message:'Appointment time added.'});
    }catch(error){setStatus({error:error.message});}
  }
  async function block(slot) {
    setStatus({pending:true});
    try {
      await api('/schedule/slots/'+slot.id,{method:'PATCH',body:JSON.stringify({blocked:!slot.blocked})});
      slots.reload();
      setStatus({});
    }catch(error){setStatus({error:error.message});}
  }
  return <>
    <CatalogueEditor services={services}/>
    <section id="availability" className="rule">
      <h2>Consultation availability</h2>
      <form className="form" onSubmit={create}>
        <label>Consultant<select name="consultant" required defaultValue=""><option value="">Choose a consultant</option>{people.data.filter(person=>person.role==='consultant').map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
        {!people.loading&&!people.error&&!people.data.some(person=>person.role==='consultant')&&<p>Add an active consultant account to publish availability.</p>}
        <label>Service<select name="service" required defaultValue=""><option value="">Choose a service</option>{services.data.filter(item=>item.available).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <div className="formColumns"><label>Start time (IST)<input type="datetime-local" name="start" required/></label><label>Duration (minutes)<input type="number" name="duration" defaultValue={60} min={15} max={240} required/></label></div>
        <button className="button" disabled={status.pending}>Add appointment time</button>
      </form>
      {(status.error||slots.error||people.error)&&<p role="alert">{status.error||slots.error||people.error}</p>}
      {status.message&&<p role="status">{status.message}</p>}
      {slots.data.length>0&&<div className="tableScroll"><table><thead><tr><th>Time (IST)</th><th>Service</th><th>Consultant</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {slots.data.map(slot=><tr key={slot.id}><td>{display(slot.startsAt)}</td><td>{slot.service}</td><td>{slot.consultant}</td><td>{slot.blocked?'Blocked':slot.reserved?'On hold':'Available'}</td><td><button className="button" disabled={status.pending||slot.reserved} onClick={()=>block(slot)}>{slot.blocked?'Unblock':'Block'}</button></td></tr>)}
      </tbody></table></div>}
    </section>
  </>;
}
