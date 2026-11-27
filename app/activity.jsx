'use client';
import {useState} from 'react';
import {useEndpoint} from './use-endpoint.js';

const types=[['','All activity'],['lead.','Lead assignments and stages'],['crm.','CRM updates'],['booking.','Bookings'],['slot.','Appointment slots'],['service.','Services'],['report.','Reports'],['rule.','Calculation rules']];
const format=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});

export function Activity() {
  const [filter,setFilter]=useState('');
  const [before,setBefore]=useState(null);
  const query=new URLSearchParams({action:filter,...(before?{before}:{})});
  const result=useEndpoint('/activity?'+query);
  const {items=[],next}=result.data;
  return <section className="rule" id="activity">
    <div className="sectionHeader"><h2>Activity log</h2><button type="button" onClick={result.reload}>Refresh</button></div>
    <label>Activity category<select value={filter} onChange={event=>{setFilter(event.target.value);setBefore(null);}}>
      {types.map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    {result.error&&<p role="alert">{result.error}</p>}
    {result.loading?<p role="status">Loading activity…</p>:!items.length?<p>No recorded activity matches this category.</p>:
      <div className="tableScroll"><table><thead><tr><th>Time (IST)</th><th>Action</th><th>Staff member</th><th>Reference</th></tr></thead>
        <tbody>{items.map(item=><tr key={item.id}>
          <td><time dateTime={item.createdAt}>{format.format(new Date(item.createdAt))}</time></td>
          <td>{item.action.replaceAll('.',' · ')}</td><td>{item.actor}</td><td>#{item.entityId}</td>
        </tr>)}</tbody>
      </table></div>}
    <div className="actions">{before&&<button type="button" onClick={()=>setBefore(null)}>Latest</button>}{next&&<button type="button" onClick={()=>setBefore(next)}>Older</button>}</div>
  </section>;
}
