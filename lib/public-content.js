import {cache} from 'react';
import {cookies} from 'next/headers';
import {normalizeLocale} from './locales.js';

export const activeLocale=cache(async()=>normalizeLocale((await cookies()).get('mahadevv_locale')?.value));
export const publishedContent=cache(async(locale,slugs)=>{
  const url=new URL('/api/v1/content/published',process.env.API_ORIGIN??'http://127.0.0.1:4000');
  url.search=new URLSearchParams({locale,slugs});
  try {
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(1800)});
    if(response.ok){
      const {data}=await response.json();
      return Object.fromEntries(data.map(page=>[page.slug,page]));
    }
  }catch{
    return {};
  }
  return {};
});
