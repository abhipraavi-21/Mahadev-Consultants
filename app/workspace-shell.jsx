'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {Bell,Compass,ExternalLink,LogOut,Menu,PanelLeftClose,PanelLeftOpen,UserRound,X} from 'lucide-react';

export function WorkspaceShell({title,session,sections,active,onLogout,children}) {
  const [collapsed,setCollapsed]=useState(false);
  const [mobile,setMobile]=useState(false);
  useEffect(()=>{
    if(!mobile)return;
    function close(event){if(event.key==='Escape')setMobile(false);}
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[mobile]);
  const label=sections.find(item=>item.id===active)?.label??'Overview';
  return <div className={collapsed?'workspace appWorkspace isCollapsed':'workspace appWorkspace'}>
    {mobile&&<button className="workspaceOverlay" aria-label="Close workspace navigation" onClick={()=>setMobile(false)}/>}
    <aside className={mobile?'workspaceSidebar isOpen':'workspaceSidebar'} id="workspace-sidebar">
      <Link className="workspaceBrand" href="/" aria-label="Mahadevv Consultant home"><Compass size={25}/><span>Mahadevv<small>CONSULTANT</small></span></Link>
      <nav aria-label="Workspace navigation">
        {sections.map(({id,label,icon:Icon})=><a key={id} href={'#'+id} aria-label={label} title={collapsed?label:undefined} aria-current={active===id?'page':undefined} onClick={()=>setMobile(false)}>
          <Icon size={18}/><span>{label}</span>
        </a>)}
      </nav>
      <div className="workspaceExit">
        <Link href="/" title="Public website" aria-label="Public website"><ExternalLink size={17}/> <span>Public website</span></Link>
        <button type="button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut size={18}/> <span>Sign out</span></button>
      </div>
    </aside>
    <div className="workspaceMain">
      <header className="workspaceTop">
        <div className="workspacePath">
          <button type="button" className="workspaceDesktopToggle" aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="workspace-sidebar" onClick={()=>setCollapsed(!collapsed)}>
            {collapsed?<PanelLeftOpen size={20}/>:<PanelLeftClose size={20}/>}
          </button>
          <button type="button" className="workspaceMobileToggle" aria-label={mobile?'Close workspace menu':'Open workspace menu'} aria-expanded={mobile} aria-controls="workspace-sidebar" onClick={()=>setMobile(!mobile)}>{mobile?<X size={20}/>:<Menu size={20}/>}</button>
          <span className="workspaceRole">{title}</span><span className="workspaceSlash" aria-hidden="true">/</span><strong>{label}</strong>
        </div>
        <div className="workspaceIdentity">
          {session.role==='customer'&&<a href="#notifications" aria-label="Notifications"><Bell size={19}/></a>}
          <span className="workspaceUser"><UserRound size={17}/><span>{session.name}</span></span>
        </div>
      </header>
      <section className="workspaceContent" aria-label={label}>{children}</section>
    </div>
  </div>;
}
