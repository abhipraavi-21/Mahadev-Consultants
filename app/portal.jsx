'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {useRouter} from 'next/navigation';
import {Profiles} from './profiles.jsx';
import {Activity} from './activity.jsx';
import {CrmOverview,LeadDetail} from './crm.jsx';
import {WorkspaceShell} from './workspace-shell.jsx';
import {api} from './ui.jsx';
import {ContentEditor} from './content-editor.jsx';
import {Orders} from './checkout.jsx';
import {TemplateManager} from './report-templates.jsx';
import {ReportWorkspace} from './reports.jsx';
import {InventoryManager} from './store.jsx';
import {Notifications} from './notifications.jsx';
import {BookingHistory,ScheduleManager} from './schedule.jsx';
import {RuleEditor} from './rules.jsx';
import {workspacePath} from '../lib/workspaces.js';
import {pipeline} from '../lib/catalogue.js';
import {LayoutDashboard,ListFilter,Search,CalendarDays,Bell,ShoppingBag,FileText,CalendarClock,Boxes,PanelTop,Calculator,Compass,Files,UsersRound,Building2,History} from 'lucide-react';
const workspaces={portal:['Customer portal',['customer']],consultant:['Consultant portal',['consultant','staff']],admin:['Admin panel',['admin']], 'super-admin':['Super admin panel',['superadmin']]};

export function Portal({area}) {
  const [title,roles]=workspaces[area];
  const [route,setRoute]=useState('workspace');
  const [session,setSession]=useState(undefined);
  const [leadId,setLeadId]=useState(null);
  const [records,setRecords]=useState([]);
  const [assignees,setAssignees]=useState([]);
  const [summary,setSummary]=useState(null);
  const [query,setQuery]=useState({search:'',page:1});
  const [hasMore,setHasMore]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(false);
  const [board,setBoard]=useState(false);
  const [revision,setRevision]=useState(0);
  const router=useRouter();
  const access=roles.includes(session?.role);
  const ownWorkspace=workspacePath(session?.role);
  const destination=area==='portal'&&!error
    ?session===null?'/login':ownWorkspace&&ownWorkspace!=='/portal'?ownWorkspace:null
    :null;
  useEffect(()=>{
    if(destination)router.replace(destination);
  },[destination,router]);
  const manager=area==='admin'||area==='super-admin';
  const sections=[
    {id:'workspace',label:'Overview',icon:LayoutDashboard},
    {id:'requests',label:manager?'CRM leads':'Requests',icon:ListFilter},
    {id:'bookings',label:'Appointments',icon:CalendarDays},
    ...(area==='portal'?[
      {id:'notifications',label:'Notifications',icon:Bell},
      {id:'family-profiles',label:'Family profiles',icon:UsersRound},
      {id:'business-profiles',label:'Business profiles',icon:Building2}
    ]:[]),
    ...(manager||area==='portal'?[{id:'store-orders',label:'Bracelet orders',icon:ShoppingBag}]:[]),
    ...(session?.role==='staff'?[]:[{id:'report-requests',label:'Reports',icon:FileText}]),
    ...(manager?[
      {id:'availability',label:'Services and availability',icon:CalendarClock},
      {id:'inventory',label:'Bracelet inventory',icon:Boxes},
      {id:'website-content',label:'Website content',icon:PanelTop},
      {id:'report-templates',label:'Report templates',icon:Files},
      {id:'rules',label:'Calculation rules',icon:Calculator},
      {id:'activity',label:'Activity log',icon:History}
    ]:[])
  ];
  const sectionId=route==='service-settings'?'availability':route;
  const active=sections.some(section=>section.id===sectionId)?sectionId:'workspace';
  useEffect(()=>{
    function updateRoute(){
      const hash=window.location.hash.slice(1);
      if(hash!=='content')setRoute(hash||'workspace');
    }
    updateRoute();
    window.addEventListener('hashchange',updateRoute);
    return ()=>window.removeEventListener('hashchange',updateRoute);
  },[]);
  useEffect(()=>{
    let active=true;
    api('/session').then(({data})=>{if(active)setSession(data);}).catch(err=>{if(active){setSession(null);setError(err.message);}});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{
    if(!access||active!=='requests')return;
    let current=true;
    setLoading(true);
    api((area==='portal'?'/leads?':'/crm/leads?')+new URLSearchParams(query)).then(result=>{
      if(current){setRecords(result.data);setHasMore(result.hasMore);setLoading(false);}
    }).catch(err=>{if(current){setError(err.message);setLoading(false);}});
    return ()=>{current=false;};
  },[access,active,area,query,revision]);
  useEffect(()=>{
    if(!access||!manager||active!=='requests')return;
    let current=true;
    api('/lead-assignees').then(({data})=>{if(current)setAssignees(data);}).catch(err=>{if(current)setError(err.message);});
    return ()=>{current=false;};
  },[access,manager,active]);
  useEffect(()=>{
    if(!access||!manager)return;
    let active=true;
    api('/lead-summary').then(({data})=>{if(active)setSummary(data);}).catch(err=>{if(active)setError(err.message);});
    return ()=>{active=false;};
  },[access,manager,revision]);
  async function update(id,patch) {
    setBusy(true);
    setError('');
    try {await api('/leads/'+id,{method:'PATCH',body:JSON.stringify(patch)});setRevision(revision+1);}
    catch(err){setError(err.message);}
    finally{setBusy(false);}
  }
  async function logout() {
    try{await api('/logout',{method:'POST'});router.push('/login');}
    catch(err){setError(err.message);}
  }
  if(!access)return <div className="workspaceGate"><section className="rule">
    <Link className="workspaceGateBrand" href="/"><Compass size={24}/> Mahadevv Consultant</Link>
    <h1>{title}</h1>{error&&<p role="alert">{error}</p>}
    {session===undefined?<p role="status">Checking your session…</p>:destination?<p role="status">Opening {session?'your dashboard':'sign in'}…</p>:
      session?<><p>This workspace is restricted to authorised accounts.</p>{ownWorkspace&&<Link className="button" href={ownWorkspace}>Open your dashboard</Link>}</>:
        <Link className="button" href="/login">Sign in</Link>}
  </section></div>;
  return <WorkspaceShell title={title} session={session} sections={sections} active={active} onLogout={logout}>
    {error&&active!=='requests'&&<p role="alert">{error}</p>}
    {active==='workspace'&&<div id="workspace">
      <div className="workspaceWelcome"><h1>Welcome, {session.name}</h1><p>{title}</p></div>
      <div className="workspaceCards">{sections.slice(1).map(({id,label,icon:Icon})=><a key={id} href={'#'+id}><Icon size={22}/><strong>{label}</strong></a>)}</div>
      {manager&&<CrmOverview/>}
      {summary&&<section className="rule"><p className="eyebrow">All CRM leads</p><h2>{summary.reduce((sum,stage)=>sum+stage.total,0)}</h2>{summary.some(stage=>stage.total>0)&&<div className="leadChart" role="group" aria-label="Lead counts by pipeline stage"><ResponsiveContainer width="100%" height={260}><BarChart data={summary} layout="vertical"><CartesianGrid strokeDasharray="3 3" horizontal={false}/><XAxis type="number" allowDecimals={false}/><YAxis type="category" dataKey="status" width={124} tick={{fontSize:11}}/><Tooltip/><Bar name="Leads" dataKey="total" fill="#18352f"/></BarChart></ResponsiveContainer></div>}</section>}
    </div>}
    {active==='requests'&&<div className="rule" id="requests"><div className="sectionHeader"><h2>{manager?'CRM leads':'Consultation and service requests'}</h2>{manager&&<button className="button" onClick={()=>setBoard(!board)}>{board?'Table view':'Pipeline view'}</button>}</div>
      <form className="quickForm crmFilters" onSubmit={event=>{
        event.preventDefault();
        setError('');
        setLeadId(null);
        const filters=new FormData(event.currentTarget);
        setQuery({search:filters.get('search'),page:1,...(filters.get('stage')?{stage:filters.get('stage')}:{}) ,...(filters.get('due')?{due:'yes'}:{})});
      }}>
        <label>Search requests<input name="search" type="search" placeholder={area==='portal'?'Name or subject':'Name, subject, email, phone or city'} maxLength={120}/></label>
        {area!=='portal'&&<><label>Pipeline stage<select name="stage"><option value="">All stages</option>{pipeline.map(stage=><option key={stage}>{stage}</option>)}</select></label><label className="checkbox"><input type="checkbox" name="due"/> Follow-up due</label></>}
        <button className="button" aria-label="Search"><Search size={18}/></button>
        {manager&&<a className="button" href={'/api/v1/crm/export.csv?'+new URLSearchParams(query)}>Export CSV</a>}
      </form>
      {error&&<p role="alert">{error}</p>}
      {loading?<p role="status">Loading requests…</p>:records.length===0?<p>No requests match this view.</p>:board?<div className="board">{pipeline.map(stage=><section key={stage}><h3>{stage}</h3>{records.filter(record=>record.status===stage).map(record=><div key={record.id}>{record.subject}<small>{record.name}</small></div>)}</section>)}</div>:<div className="tableScroll"><table><thead><tr><th>Reference</th><th>Name</th><th>Subject</th><th>Status</th>{manager&&<th>Assigned to</th>}</tr></thead><tbody>{records.map(record=><tr key={record.id}><td>#{record.id}</td><td>{record.name}</td><td>{area==='portal'?record.subject:<button type="button" className="crmRecordLink" onClick={()=>setLeadId(record.id)}>{record.subject}</button>}{record.follow_up_on&&<small>Follow up {record.follow_up_on}</small>}</td><td>{manager?<select aria-label={'Status for request '+record.id} disabled={busy} value={record.status} onChange={e=>update(record.id,{status:e.target.value})}>{pipeline.map(stage=><option key={stage}>{stage}</option>)}</select>:record.status}</td>{manager&&<td><select aria-label={'Assignee for request '+record.id} disabled={busy} value={record.assigned_to??''} onChange={event=>update(record.id,{assignedTo:event.target.value?Number(event.target.value):null})}><option value="">Unassigned</option>{record.assigned_to&&!assignees.some(user=>user.id===record.assigned_to)&&<option value={record.assigned_to}>Unavailable account</option>}{assignees.map(user=><option key={user.id} value={user.id}>{user.name} ({user.role})</option>)}</select></td>}</tr>)}</tbody></table></div>}
      <div className="actions"><button className="button" disabled={loading||query.page===1} onClick={()=>setQuery({...query,page:query.page-1})}>Previous</button><button className="button" disabled={loading||!hasMore} onClick={()=>setQuery({...query,page:query.page+1})}>Next</button></div>
      </div> }
    {active==='requests'&&area!=='portal'&&leadId&&<LeadDetail key={leadId} id={leadId} close={()=>setLeadId(null)} reload={()=>setRevision(value=>value+1)}/>}
    {active==='store-orders'&&<Orders/>}
    {active==='notifications'&&<Notifications/>}
    {active==='bookings'&&<BookingHistory canCancel={manager||area==='portal'} canMove={area==='portal'}/>}
    {active==='report-requests'&&<ReportWorkspace customer={area==='portal'} reviewer={session.role==='consultant'}/>}
    {active==='availability'&&<ScheduleManager/>}
    {active==='inventory'&&<InventoryManager/>}
    {active==='website-content'&&<ContentEditor/>}
    {active==='report-templates'&&<TemplateManager/>}
    {active==='family-profiles'&&<Profiles key="family" kind="family"/>}
    {active==='business-profiles'&&<Profiles key="business" kind="business"/>}
    {active==='activity'&&<Activity/>}
    {active==='rules'&&<RuleEditor owner={area==='super-admin'}/>}
  </WorkspaceShell>;
}
