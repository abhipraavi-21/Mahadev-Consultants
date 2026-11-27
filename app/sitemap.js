import {groups,reportTypes,serviceSlug} from '../lib/catalogue.js';
export default function sitemap() {
  const origin=process.env.APP_ORIGIN;
  if(!origin)return [];
  return ['','services','about','contact','knowledge','faq','numerology','name-correction','name-comparison','bracelets','reports','book',...groups.flatMap(([key,,,services])=>['services/'+key,...services.map(([name])=>'services/'+key+'/'+serviceSlug(name))]),...reportTypes.map((_,i)=>'reports/'+(i+1)),'knowledge/lo-shu-grid','knowledge/plan-your-consultation','knowledge/chaldean-name-values'].map(path=>({url:new URL('/'+path,origin).href}));
}
