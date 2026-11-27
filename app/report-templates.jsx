'use client';
import {useState} from 'react';
import {api} from './ui.jsx';
import {useEndpoint} from './use-endpoint.js';
import {reportTypes} from '../lib/catalogue.js';

const makeSection=()=>({key:crypto.randomUUID(),title:'',body:''});
export const withKeys=sections=>sections.map(part=>({...part,key:crypto.randomUUID()}));

export function SectionFields({parts,onChange}) {
  function move(index,to) {
    const next=[...parts];
    [next[index],next[to]]=[next[to],next[index]];
    onChange(next);
  }
  const edit=(index,property,value)=>onChange(parts.map((part,i)=>index===i?{...part,[property]:value}:part));
  return <>
    {parts.map((part,index)=><fieldset key={part.key} className="rule">
      <legend>Section {index+1}</legend>
      <label>Heading<input value={part.title} maxLength={160} required onChange={event=>edit(index,'title',event.target.value)}/></label>
      <label>Content<textarea rows={5} value={part.body} maxLength={6000} required onChange={event=>edit(index,'body',event.target.value)}/></label>
      <div className="actions result">
        {index>0&&<button type="button" onClick={()=>move(index,index-1)}>Move up</button>}
        {index<parts.length-1&&<button type="button" onClick={()=>move(index,index+1)}>Move down</button>}
        {parts.length>1&&<button type="button" onClick={()=>onChange(parts.filter((_,i)=>i!==index))}>Remove section</button>}
      </div>
    </fieldset>)}
    {parts.length<12&&<button type="button" onClick={()=>onChange([...parts,makeSection()])}>Add section</button>}
  </>;
}

export function TemplatePicker({typeId,language,onPick}) {
  const versions=useEndpoint('/report-templates?'+new URLSearchParams({typeId,language}));
  const [choice,setChoice]=useState('');
  const selected=versions.data.find(item=>String(item.id)===choice);
  return <div className="result">
    {versions.error&&<p role="alert">{versions.error}</p>}
    <label>Template version<select value={choice} disabled={versions.loading} onChange={event=>setChoice(event.target.value)}>
      <option value="">{versions.loading?'Loading templates…':versions.data.length?'Select a template':'No templates saved'}</option>
      {versions.data.map(version=><option key={version.id} value={version.id}>Version #{version.id}</option>)}
    </select></label>
    {selected&&<button type="button" onClick={()=>onPick(withKeys(selected.sections))}>Load template sections</button>}
  </div>;
}

export function TemplateManager() {
  const [typeId,setType]=useState(1);
  const [language,setLanguage]=useState('en');
  return <section id="report-templates" className="rule">
    <h2>Report templates</h2>
    <div className="formColumns">
      <label>Report type<select value={typeId} onChange={event=>setType(Number(event.target.value))}>
        {reportTypes.map((title,index)=><option key={title} value={index+1}>{title}</option>)}
      </select></label>
      <label>Language<select value={language} onChange={event=>setLanguage(event.target.value)}>
        <option value="en">English</option><option value="mr">Marathi</option><option value="hi">Hindi</option>
      </select></label>
    </div>
    <TemplateForm key={typeId+'-'+language} typeId={typeId} language={language}/>
  </section>;
}
function TemplateForm({typeId,language}) {
  const [parts,setParts]=useState(()=>[makeSection()]);
  const [status,setStatus]=useState({});
  const [revision,setRevision]=useState(0);
  async function submit(event) {
    event.preventDefault();
    setStatus({busy:true});
    try {
      const {data}=await api('/report-templates',{method:'POST',body:JSON.stringify({typeId,language,content:parts.map(({title,body})=>({title,body}))})});
      setRevision(value=>value+1);
      setStatus({message:'Template version #'+data.id+' saved.'});
    }catch(error){setStatus({error:error.message});}
  }
  return <>
    <TemplatePicker key={revision} typeId={typeId} language={language} onPick={setParts}/>
    <form className="form result" onSubmit={submit}>
      <p>Use <code>{'{{customer}}'}</code>, <code>{'{{reference}}'}</code> and <code>{'{{reviewer}}'}</code> to insert values when the PDF is generated.</p>
      <SectionFields parts={parts} onChange={setParts}/>
      <button className="button" disabled={status.busy}>Save new version</button>
      {status.message&&<p role="status">{status.message}</p>}
      {status.error&&<p role="alert">{status.error}</p>}
    </form>
  </>;
}
