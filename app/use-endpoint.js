'use client';
import {useEffect,useState} from 'react';
import {api} from './ui.jsx';

export function useEndpoint(path) {
  const [state,setState]=useState({data:[],loading:true});
  const [revision,refresh]=useState(0);
  useEffect(()=>{
    if(!path)return;
    let active=true;
    setState({data:[],loading:true});
    api(path).then(({data,hasMore})=>{if(active)setState({data,hasMore,loading:false});})
      .catch(error=>{if(active)setState({data:[],loading:false,error:error.message});});
    return ()=>{active=false;};
  },[path,revision]);
  return {...state,reload:()=>refresh(value=>value+1)};
}
