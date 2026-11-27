import {cache} from 'react';
import {cookies} from 'next/headers';
import {getPool} from '../server/db.js';
import {visibleContent} from '../server/public-data.js';
import {apiOrigin,embeddedApi} from './runtime-config.js';
import {normalizeLocale} from './locales.js';

export const activeLocale=cache(async()=>normalizeLocale((await cookies()).get('mahadevv_locale')?.value));
export const publishedContent=cache(async(locale,slugs)=>{
  try {
    if(embeddedApi()){
      const data=await visibleContent(getPool(),locale,slugs.split(','));
      return Object.fromEntries(data.map(page=>[page.slug,page]));
    }
    const url=new URL('/api/v1/content/published',apiOrigin());
    url.search=new URLSearchParams({locale,slugs});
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
