'use client';
import {useState} from 'react';
import {api} from './ui.jsx';
import {useEndpoint} from './use-endpoint.js';

const fields=[
  ['age','Age','number',130],['city','City','text',100],['address','Street address','text',500],
  ['birth_date','Birth date','date'],['birth_time','Birth time','time'],['birth_place','Birth place','text',150],
  ['client_need','Client need','text',500],['booking_status','Booking status','text',80],
  ['consultation_status','Consultation status','text',80],['project_value_paise','Project value (₹)','money'],
  ['payment_status','Payment status','text',80],['follow_up_on','Follow-up date (IST)','date']
];
const metrics=[
  ['customers','Active customers'],['newLeads','New leads'],['orders','Sandbox orders'],['pendingPayments','Pending sandbox payments'],
  ['pendingReports','Pending reports'],['activeHolds','Active booking holds'],['lowStock','Low-stock variations'],['dueFollowups','Follow-ups due']
];
export function CrmOverview() {
  const result=useEndpoint('/crm/overview');
  return <section className="rule">
    <h2>Business overview</h2>
    {result.loading?<p role="status">Loading metrics…</p>:result.error?<p role="alert">{result.error}</p>:
      <dl className="crmMetrics">{metrics.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{result.data[key]}</dd></div>)}</dl>}
  </section>;
}

export function LeadDetail({id,close,reload}) {
  const detail=useEndpoint('/crm/leads/'+id);
  if(detail.loading)return <p role="status">Loading customer details…</p>;
  if(detail.error)return <p role="alert">{detail.error}</p>;
  return <LeadForm data={detail.data} id={id} close={close} reload={()=>{detail.reload();reload();}}/>;
}
function LeadForm({data,id,close,reload}) {
  const [status,setStatus]=useState({});
  const {record,details,notes,reports}=data;
  async function save(event){
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const payload=Object.fromEntries(fields.map(([key,,type])=>{
      const value=values.get(key);
      if(type==='text')return [key,value];
      if(value==='')return [key,null];
      if(type==='number')return [key,Number(value)];
      if(type==='money')return [key,Math.round(Number(value)*100)];
      return [key,value];
    }));
    setStatus({busy:true});
    try {
      await api('/crm/leads/'+id,{method:'PUT',body:JSON.stringify({details:payload,note:values.get('note')})});
      reload();
    }catch(error){setStatus({error:error.message});}
  }
  return <section className="rule result">
    <div className="sectionHeader"><h3>{record.name} · #{id}</h3><button type="button" onClick={close}>Close details</button></div>
    <p>{record.subject} · {record.email} · {record.mobile}</p>
    {record.message&&<p className="contentBody">{record.message}</p>}
    <form className="form" onSubmit={save}>
      <div className="formColumns">{fields.map(([key,label,type,max])=><label key={key}>{label}<input name={key}
        type={type==='money'?'number':type} defaultValue={type==='money'&&details[key]!==null?Number(details[key])/100:details[key]??''}
        maxLength={type==='text'?max:undefined} max={type==='number'?max:type==='money'?1_000_000_000:undefined}
        min={type==='number'||type==='money'?0:undefined} step={type==='money'?'.01':undefined}/></label>)}</div>
      <label>Add internal note<textarea name="note" rows={3} maxLength={2000}/></label>
      <button className="button" disabled={status.busy}>Save details</button>
      {status.error&&<p role="alert">{status.error}</p>}
    </form>
    {notes.length>0&&<><h4>Internal note history</h4><ul>{notes.map(note=><li key={note.id}><strong>{note.author}</strong> · <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</time><p className="contentBody">{note.body}</p></li>)}</ul></>}
    {reports.length>0&&<><h4>Linked reports</h4><ul>{reports.map(report=><li key={report.id}>{report.status==='approved'?<a className="textLink" href={'/api/v1/report-requests/'+report.id+'/pdf'}>Download MC-R-{report.id}</a>:<>MC-R-{report.id} · {report.status}</>}</li>)}</ul></>}
  </section>;
}
