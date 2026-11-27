'use client';
import {useState} from 'react';
import Link from 'next/link';
import {api} from './ui.jsx';
import {useEndpoint} from './use-endpoint.js';

const events={
  report_ready:['Approved report is ready', '#report-requests'],
  booking_created:['Consultation time held', '#bookings'],
  booking_moved:['Consultation hold moved', '#bookings'],
  booking_confirmed:['Sandbox consultation confirmed', '#bookings'],
  booking_review:['Sandbox consultation payment awaiting review', '#bookings'],
  booking_cancelled:['Consultation hold cancelled', '#bookings'],
  order_paid:['Sandbox payment captured', '#store-orders'],
  order_review:['Sandbox payment captured and awaiting stock review', '#store-orders']
};
const format=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});

export function Notifications() {
  const [before,setBefore]=useState(null);
  const result=useEndpoint('/notifications'+(before?'?before='+before:''));
  const [status,setStatus]=useState({});
  async function mark(id) {
    setStatus({busy:id});
    try {
      await api('/notifications/'+id+'/read',{method:'PATCH'});
      result.reload();
      setStatus({});
    }catch(error){setStatus({error:error.message});}
  }
  const {items=[],unread=0,next}=result.data;
  return <section id="notifications" className="rule">
    <div className="sectionHeader"><h2>Notifications</h2>{!result.loading&&!result.error&&<p>{unread} unread</p>}</div>
    {(status.error||result.error)&&<p role="alert">{status.error||result.error}</p>}
    {result.loading?<p role="status">Loading notifications…</p>:!items.length?<p>No notifications to show.</p>:
      <ul className="notificationList">{items.map(item=>{
        const [title,href]=events[item.kind];
        return <li key={item.id} className={item.readAt?'':'unread'}>
          <div><Link className="textLink" href={href}>{title}</Link><br/>
            <small>Reference #{item.referenceId} · {format.format(new Date(item.createdAt))} IST</small></div>
          {item.readAt?<small>Read</small>:<button type="button" className="button small" disabled={Boolean(status.busy)} onClick={()=>mark(item.id)}>Mark as read</button>}
        </li>;
      })}</ul>}
    <div className="actions">
      {before&&<button type="button" onClick={()=>setBefore(null)}>Latest</button>}
      {next&&<button type="button" onClick={()=>setBefore(next)}>Older</button>}
    </div>
  </section>;
}
