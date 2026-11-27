'use client';
import {useState} from 'react';
import Link from 'next/link';
import {api} from './ui.jsx';
import {SectionFields,TemplatePicker,withKeys} from './report-templates.jsx';
import {useEndpoint} from './use-endpoint.js';
import {reportTypes} from '../lib/catalogue.js';

const languages={en:'English',mr:'Marathi',hi:'Hindi'};
export function RequestReport({typeId}) {
  const session=useEndpoint('/session');
  const [state,setState]=useState({});
  async function submit(event) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    setState({pending:true});
    try{
      const {data}=await api('/report-requests',{method:'POST',body:JSON.stringify({
        typeId,language:fields.get('language'),mobile:fields.get('mobile'),consent:fields.get('consent')==='on'
      })});
      setState({id:data.id});
    }catch(error){setState({error:error.message});}
  }
  if(session.loading)return <p role="status">Checking your session…</p>;
  if(session.error)return <p role="alert">{session.error}</p>;
  if(session.data?.role!=='customer')return <Link className="button" href="/login">Sign in to request this report</Link>;
  if(state.id)return <p role="status">Report request MC-R-{state.id} received. <Link className="textLink" href="/portal#report-requests">View your requests</Link>.</p>;
  return <form className="form" onSubmit={submit}>
    <label>Report language<select name="language">{Object.entries(languages).map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
    <label>Mobile number<input name="mobile" type="tel" autoComplete="tel" maxLength={20} required/></label>
    <label className="checkbox"><input name="consent" type="checkbox" required/> I agree to be contacted about this request.</label>
    <button className="button" disabled={state.pending}>Request this report</button>
    {state.error&&<p role="alert">{state.error}</p>}
  </form>;
}
function Draft({id,reviewer,onChange}) {
  const response=useEndpoint('/report-requests/'+id+'/draft');
  if(response.loading)return <p role="status">Loading draft…</p>;
  if(response.error)return <p role="alert">{response.error}</p>;
  return <DraftForm draft={response.data} reviewer={reviewer} onChange={onChange}/>;
}
function DraftForm({draft,reviewer,onChange}) {
  const [parts,setParts]=useState(()=>withKeys(draft.sections??[{title:'',body:''}]));
  const [revision,setRevision]=useState(draft.revision);
  const [dirty,setDirty]=useState(false);
  const [status,setStatus]=useState({});
  const approved=draft.status==='approved'||status.approved;
  function change(next) {setParts(next);setDirty(true);setStatus({});}
  async function save(event) {
    event.preventDefault();
    setStatus({busy:true});
    try {
      const {data}=await api('/report-requests/'+draft.id+'/draft',{method:'PUT',body:JSON.stringify({
        revision,content:parts.map(({title,body})=>({title,body}))
      })});
      setRevision(data.revision);
      setDirty(false);
      setStatus({saved:true});
      onChange();
    }catch(error){setStatus({error:error.message});}
  }
  async function approve() {
    if(!window.confirm('Approve this revision and release the PDF to the customer?'))return;
    setStatus({busy:true});
    try {
      await api('/report-requests/'+draft.id+'/approve',{method:'POST',body:JSON.stringify({revision})});
      setStatus({approved:true});
      onChange();
    }catch(error){setStatus({error:error.message});}
  }
  return <div className="rule">
    <h3>Report MC-R-{draft.id}</h3>
    <p>{reportTypes[draft.typeId-1]} · {languages[draft.language]} · Revision {revision}</p>
    {approved?<a className="textLink" href={'/api/v1/report-requests/'+draft.id+'/pdf'}>Download approved PDF</a>:<form className="form" onSubmit={save}>
      <TemplatePicker typeId={draft.typeId} language={draft.language} onPick={next=>{
        if(window.confirm('Replace the current draft sections with this template?'))change(next);
      }}/>
      <SectionFields parts={parts} onChange={change}/>
      <div className="actions"><button className="button" disabled={status.busy}>Save draft</button>
        {reviewer&&revision>0&&<button type="button" className="button" onClick={approve} disabled={dirty||status.busy}>Approve and generate PDF</button>}</div>
    </form>}
    {status.saved&&<p role="status">Draft saved.</p>}
    {status.approved&&<p role="status">Approved PDF is available to the customer.</p>}
    {status.error&&<p role="alert">{status.error}</p>}
  </div>;
}

export function ReportWorkspace({customer,reviewer}) {
  const reports=useEndpoint('/report-requests');
  const [selected,setSelected]=useState(null);
  return <section id="report-requests" className="rule">
    <h2>{customer?'My reports':'Report requests'}</h2>
    {reports.loading?<p role="status">Loading reports…</p>:reports.error?<p role="alert">{reports.error}</p>:reports.data.length===0?<p>No report requests yet.</p>:
      <div className="tableScroll"><table><thead><tr><th>Reference</th><th>Report</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {reports.data.map(row=><tr key={row.id}><td>MC-R-{row.id}</td><td>{reportTypes[row.typeId-1]}<small>{languages[row.language]}{!customer?' · '+row.customer+' · CRM #'+row.leadId:''}</small></td><td>{row.status}</td><td>
          {row.status==='approved'?<a className="textLink" href={'/api/v1/report-requests/'+row.id+'/pdf'}>Download PDF</a>:!customer?<button className="button" onClick={()=>setSelected(row.id)}>Open draft</button>:null}
        </td></tr>)}
      </tbody></table></div>}
    {selected&&<Draft key={selected} id={selected} reviewer={reviewer} onChange={reports.reload}/>}
  </section>;
}
