'use client';
import {useEffect,useState} from 'react';
import {api} from './ui.jsx';
export function RuleEditor({owner}) {
  const [versions,setVersions]=useState([]);
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let current=true;
    api('/rules').then(({data})=>{if(current)setVersions(data);}).catch(err=>{if(current)setError(err.message);});
    return ()=>{current=false;};
  },[revision]);
  async function submit(event) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    const save=event.nativeEvent.submitter.value==='save';
    setResult(null);
    setError('');
    setPending(true);
    try {
      const request={key:fields.get('key'),formula:JSON.parse(fields.get('formula')),samples:JSON.parse(fields.get('samples'))};
      const {data}=await api(save?'/rules':'/rules/test',{method:'POST',body:JSON.stringify(request)});
      setResult(save?data.tests:data);
      if(save)setRevision(revision+1);
    }catch(err){setError(err instanceof SyntaxError?'Enter valid JSON for the formula and test cases.':err.message);}
    finally{setPending(false);}
  }
  async function publish(id) {
    if(!window.confirm('Make version '+id+' the active approved version?'))return;
    setPending(true);
    setError('');
    try {await api('/rules/'+id+'/publish',{method:'POST'});setRevision(revision+1);}
    catch(err){setError(err.message);}
    finally{setPending(false);}
  }
  return <section id="rules" className="rule">
    <h2>Calculation rule versions</h2>
    <p>Enter an owner-supplied formula. Supported operations are input, number, add and reduce. Public tools do not use these rule versions.</p>
    <form className="form" onSubmit={submit}>
      <label>Calculation<select name="key"><option value="captain">Captain number</option><option value="viceCaptain">Vice captain number</option><option value="personalYear">Personal year</option><option value="personalMonth">Personal month</option></select></label>
      <label>Formula JSON<textarea required name="formula" rows={4} spellCheck={false}/></label>
      <label>Test cases JSON<textarea required name="samples" rows={4} placeholder={'[{"dateOfBirth":"2000-01-01","asOf":"2026-11-27","expected":0}]'} spellCheck={false}/></label>
      <div className="actions"><button className="button" disabled={pending} value="test">Test formula</button><button className="button" disabled={pending} value="save">Save draft</button></div>
    </form>
    {error&&<p role="alert">{error}</p>}
    {result&&<ul>{result.map((test,index)=><li key={index}>{test.dateOfBirth} as of {test.asOf} · Expected {test.expected} · Actual {test.actual} · {test.passed?'Pass':'Fail'}</li>)}</ul>}
    <h3>Version history</h3>
    {versions.length===0?<p>No rule versions have been saved.</p>:<ul>{versions.map(version=><li key={version.id}>Version {version.id} · {version.rule_key} · {version.active?'Active':'Inactive'} {owner&&!version.active&&<button type="button" disabled={pending} onClick={()=>publish(version.id)}>Approve and activate</button>}</li>)}</ul>}
  </section>;
}
