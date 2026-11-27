'use client';
import {useState} from 'react';
import {api} from './ui.jsx';
import {useEndpoint} from './use-endpoint.js';

const titles={family:'Family profiles',business:'Business profiles'};
export function Profiles({kind}) {
  const profiles=useEndpoint('/profiles?kind='+kind);
  const [selected,setSelected]=useState(null);
  const [message,setMessage]=useState('');
  const item=profiles.data.find(profile=>profile.id===selected);
  function complete(text) {
    setSelected(null);
    setMessage(text);
    profiles.reload();
  }
  return <section id={kind+'-profiles'} className="rule">
    <div className="sectionHeader"><h2>{titles[kind]}</h2>
      <button type="button" className="button" onClick={()=>{setSelected('new');setMessage('');}}>Add {kind} profile</button>
    </div>
    {message&&<p role="status">{message}</p>}
    {profiles.error&&<p role="alert">{profiles.error}</p>}
    {profiles.loading?<p role="status">Loading profiles…</p>:profiles.data.length===0?<p>No {kind} profiles saved.</p>:
      <ul className="notificationList">{profiles.data.map(profile=><li key={profile.id}>
        <div><strong>{profile.name}</strong><br/><small>{kind==='family'?profile.details.relationship:[profile.details.industry,profile.details.city].filter(Boolean).join(' · ')}</small></div>
        <button type="button" className="button small" aria-label={'Edit '+profile.name} onClick={()=>{setSelected(profile.id);setMessage('');}}>Edit</button>
      </li>)}</ul>}
    {(selected==='new'||item)&&<ProfileForm key={selected} kind={kind} item={item} complete={complete} close={()=>setSelected(null)}/>}
  </section>;
}

function ProfileForm({kind,item,complete,close}) {
  const [status,setStatus]=useState({});
  const details=item?.details??{};
  async function submit(event) {
    event.preventDefault();
    const values=Object.fromEntries(new FormData(event.currentTarget));
    const data=kind==='family'
      ?{kind,name:values.name,relationship:values.relationship,birthDate:values.birthDate||null,birthPlace:values.birthPlace,permission:values.permission==='on'}
      :{kind,name:values.name,industry:values.industry,city:values.city,establishedOn:values.establishedOn||null,website:values.website};
    setStatus({busy:true});
    try{
      await api('/profiles'+(item?'/'+item.id:''),{method:item?'PUT':'POST',body:JSON.stringify(item?{revision:item.revision,data}:data)});
      complete(item?'Profile updated.':'Profile saved.');
    }catch(error){setStatus({error:error.message});}
  }
  async function remove() {
    if(!window.confirm('Delete the saved profile for '+item.name+'?'))return;
    setStatus({busy:true});
    try{await api('/profiles/'+item.id+'?revision='+item.revision,{method:'DELETE'});complete('Profile deleted.');}
    catch(error){setStatus({error:error.message});}
  }
  return <form className="form rule result" onSubmit={submit}>
    <h3>{item?'Edit':'Add'} {kind} profile</h3>
    <label>{kind==='family'?'Full name':'Business name'}<input name="name" required minLength={2} maxLength={120} defaultValue={item?.name??''}/></label>
    {kind==='family'?<>
      <label>Relationship<input name="relationship" required maxLength={80} defaultValue={details.relationship??''}/></label>
      <div className="formColumns">
        <label>Birth date<input type="date" name="birthDate" defaultValue={details.birthDate??''}/></label>
        <label>Birth place<input name="birthPlace" maxLength={150} defaultValue={details.birthPlace??''}/></label>
      </div>
      <label className="checkbox"><input name="permission" type="checkbox" required defaultChecked={details.permission===true}/> I have permission to save this person’s details.</label>
    </>:<>
      <div className="formColumns">
        <label>Industry<input name="industry" maxLength={120} defaultValue={details.industry??''}/></label>
        <label>City<input name="city" maxLength={120} defaultValue={details.city??''}/></label>
        <label>Date established<input type="date" name="establishedOn" defaultValue={details.establishedOn??''}/></label>
        <label>Website<input type="url" name="website" maxLength={300} defaultValue={details.website??''}/></label>
      </div>
    </>}
    {status.error&&<p role="alert">{status.error}</p>}
    <div className="actions"><button className="button" disabled={status.busy}>Save profile</button>
      <button type="button" onClick={close} disabled={status.busy}>Cancel</button>
      {item&&<button type="button" onClick={remove} disabled={status.busy}>Delete profile</button>}
    </div>
  </form>;
}
