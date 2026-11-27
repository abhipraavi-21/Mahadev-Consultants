'use client';
import {useState} from 'react';
import Link from 'next/link';
import {api} from './ui.jsx';
import {useEndpoint} from './use-endpoint.js';
import {legalPages,locales} from '../lib/locales.js';

const standard={
  'home-hero':'Homepage hero',about:'About us',contact:'Contact introduction',faq:'FAQ introduction',
  knowledge:'Knowledge centre introduction','article-lo-shu-grid':'Article · Lo Shu grid',
  'article-plan-your-consultation':'Article · Preparing for consultation',
  'article-chaldean-name-values':'Article · Chaldean name values',...legalPages
};
const empty={title:'',summary:'',kicker:'',accent:'',sections:[]};
const section=()=>({key:crypto.randomUUID(),heading:'',body:''});
const withKeys=parts=>parts.map(part=>({...part,key:crypto.randomUUID()}));

export function ContentEditor() {
  const [choice,setChoice]=useState('home-hero');
  const [custom,setCustom]=useState('');
  const [slug,setSlug]=useState('home-hero');
  const [locale,setLocale]=useState('en');
  return <section id="website-content" className="rule">
    <h2>Website content</h2>
    <div className="formColumns">
      <label>Page<select value={choice} onChange={event=>{setChoice(event.target.value);setSlug(event.target.value==='custom'?'':event.target.value);}}>
        {Object.entries(standard).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        <option value="custom">Custom page</option>
      </select></label>
      <label>Content language<select value={locale} onChange={event=>setLocale(event.target.value)}>
        {Object.entries(locales).map(([code,name])=><option key={code} value={code}>{name}</option>)}
      </select></label>
    </div>
    {choice==='custom'&&<form className="quickForm result" onSubmit={event=>{event.preventDefault();setSlug('page-'+custom);}}>
      <label>Page URL slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={95} value={custom} onChange={event=>setCustom(event.target.value)}/></label>
      <button className="button">Open page</button>
    </form>}
    {slug&&<LoadDraft key={slug+'/'+locale} slug={slug} locale={locale}/>}
  </section>;
}

function LoadDraft({slug,locale}) {
  const path='/content/editor/'+slug+'/'+locale;
  const saved=useEndpoint(path);
  if(saved.loading)return <p role="status">Loading draft…</p>;
  if(saved.error)return <p role="alert">{saved.error}</p>;
  return <DocumentForm page={saved.data} path={path} slug={slug} locale={locale} reload={saved.reload}/>;
}

function DocumentForm({page,path,slug,locale,reload}) {
  const initial=page.draft??empty;
  const [draft,setDraft]=useState(()=>({...initial,sections:withKeys(initial.sections)}));
  const [preview,setPreview]=useState(false);
  const [status,setStatus]=useState({});
  const [revision,setRevision]=useState(page.revision);
  const [published,setPublished]=useState(page.publishedRevision);
  const [history,setHistory]=useState(page.history);
  const set=(name,value)=>setDraft(previous=>({...previous,[name]:value}));
  const changeSection=(index,name,value)=>set('sections',draft.sections.map((part,i)=>i===index?{...part,[name]:value}:part));
  function move(index,target) {
    const parts=[...draft.sections];
    [parts[index],parts[target]]=[parts[target],parts[index]];
    set('sections',parts);
  }
  async function submit(event){
    event.preventDefault();
    const publish=event.nativeEvent.submitter?.value==='publish';
    if(publish&&!window.confirm('Publish this version to the website?'))return;
    setStatus({busy:true});
    try {
      const document={...draft,sections:draft.sections.map(({heading,body})=>({heading,body}))};
      const {data}=await api(path,{method:'PUT',body:JSON.stringify({revision,draft:document,publish})});
      setRevision(data.revision);
      setPublished(data.publishedRevision);
      setHistory(previous=>[{revision:data.revision,document},...previous].slice(0,10));
      setStatus({message:publish?'Published revision '+data.revision+'.':'Draft revision '+data.revision+' saved.'});
    }catch(error){setStatus({error:error.message});}
  }
  async function unpublish() {
    if(!window.confirm('Remove the published version for this language?'))return;
    setStatus({busy:true});
    try{
      const {data}=await api(path+'/unpublish',{method:'POST',body:JSON.stringify({revision})});
      setRevision(data.revision);
      setPublished(null);
      setStatus({message:'Published version removed.'});
    }catch(error){setStatus({error:error.message});}
  }
  const hero=slug==='home-hero';
  const url=hero?'/':slug.startsWith('page-')?'/pages/'+slug.slice(5):slug.startsWith('article-')?'/knowledge/'+slug.slice(8):'/'+slug;
  return <div className="result">
    <p>Draft revision {revision} · {published?'Public revision '+published:'Unpublished'}</p>
    {published&&<Link className="textLink" href={url}>Open public page</Link>}
    <form className="form" onSubmit={submit}>
      <label>Title<input value={draft.title} required maxLength={180} onChange={event=>set('title',event.target.value)}/></label>
      {hero&&<>
        <label>Eyebrow<input value={draft.kicker} maxLength={150} onChange={event=>set('kicker',event.target.value)}/></label>
        <label>Accent line<input value={draft.accent} maxLength={180} onChange={event=>set('accent',event.target.value)}/></label>
      </>}
      <label>Summary<textarea rows={3} value={draft.summary} maxLength={320} onChange={event=>set('summary',event.target.value)}/></label>
      {!hero&&draft.sections.map((part,index)=><fieldset className="rule" key={part.key}>
        <legend>Section {index+1}</legend>
        <label>Heading<input value={part.heading} maxLength={180} onChange={event=>changeSection(index,'heading',event.target.value)}/></label>
        <label>Body<textarea rows={5} required value={part.body} maxLength={2000} onChange={event=>changeSection(index,'body',event.target.value)}/></label>
        <div className="actions">
          {index>0&&<button type="button" onClick={()=>move(index,index-1)}>Move up</button>}
          {index+1<draft.sections.length&&<button type="button" onClick={()=>move(index,index+1)}>Move down</button>}
          <button type="button" onClick={()=>set('sections',draft.sections.filter((_,i)=>i!==index))}>Remove section</button>
        </div>
      </fieldset>)}
      {!hero&&draft.sections.length<10&&<button type="button" onClick={()=>set('sections',[...draft.sections,section()])}>Add section</button>}
      <div className="actions"><button type="button" onClick={()=>setPreview(!preview)}>{preview?'Hide preview':'Preview draft'}</button>
        <button className="button" disabled={status.busy} value="draft">Save draft</button>
        <button className="button" disabled={status.busy} value="publish">Publish</button>
        {published&&<button type="button" disabled={status.busy} onClick={unpublish}>Unpublish</button>}
      </div>
      {status.message&&<p role="status">{status.message}</p>}
      {status.error&&<p role="alert">{status.error} <button type="button" onClick={reload}>Reload saved version</button></p>}
    </form>
    {preview&&<article className="rule result" lang={locale}>
      {hero&&draft.kicker&&<p className="eyebrow">{draft.kicker}</p>}
      <h3>{draft.title} {hero&&draft.accent}</h3><PublishedBody document={draft}/>
    </article>}
    {history.length>0&&<details className="result"><summary>Version history</summary>
      <ul>{history.map(item=><li key={item.revision}>Revision {item.revision} · {item.document.title} <button type="button" onClick={()=>{
        if(window.confirm('Load this version into the editor?'))setDraft({...item.document,sections:withKeys(item.document.sections)});
      }}>Load version</button></li>)}</ul>
    </details>}
  </div>;
}

function PublishedBody({document}) {
  return <>{document.summary&&<p>{document.summary}</p>}{document.sections.map((part,index)=><section key={index}>
    {part.heading&&<h3>{part.heading}</h3>}<p className="contentBody">{part.body}</p>
  </section>)}</>;
}
