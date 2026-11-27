'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {api} from './ui.jsx';
import {useEndpoint} from './use-endpoint.js';

export function Recovery({reset=false}) {
  const config=useEndpoint(reset?null:'/password-recovery/config');
  const [status,setStatus]=useState({});
  const [token,setToken]=useState(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    if(!reset)return;
    const value=new URLSearchParams(window.location.hash.slice(1)).get('token');
    if(value){
      setToken(value);
      window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);
    }
    setReady(true);
  },[reset]);
  async function submit(event){
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    if(reset&&values.get('password')!==values.get('confirm')){
      setStatus({error:'The passwords must match.'});
      return;
    }
    setStatus({busy:true});
    try{
      const {data}=await api('/password-recovery'+(reset?'/confirm':''),{method:'POST',body:JSON.stringify(
        reset?{token,password:values.get('password')}:{email:values.get('email')}
      )});
      setStatus({message:data.message});
    }catch(error){setStatus({error:error.message});}
  }
  if(reset&&!ready||!reset&&config.loading)return <p role="status">Loading account recovery…</p>;
  if(!reset&&(config.error||!config.data.enabled))return <p>{config.error||'Email account recovery is unavailable. Contact the practice for assistance.'}</p>;
  if(reset&&!token)return <p>This page requires a reset link. <Link className="textLink" href="/forgot-password">Request a link</Link>.</p>;
  if(status.message)return <div><p role="status">{status.message}</p><Link className="textLink" href="/login">Return to sign in</Link></div>;
  return <form className="form" onSubmit={submit}>
    {reset?<>
      <label>New password<input type="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <label>Confirm password<input type="password" name="confirm" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
    </>:<label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>}
    <button className="button" disabled={status.busy}>{reset?'Update password':'Email a reset link'}</button>
    {status.error&&<p role="alert">{status.error}</p>}
  </form>;
}
