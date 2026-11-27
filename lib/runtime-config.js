export function embeddedApi(env=process.env) {
  return !env.API_ORIGIN&&(env.VERCEL==='1'||env.EMBED_API==='true');
}

export function apiOrigin(env=process.env) {
  return env.API_ORIGIN??'http://127.0.0.1:4000';
}

export function configuredSiteOrigin(env=process.env) {
  if(env.APP_ORIGIN)return new URL(env.APP_ORIGIN).origin;
  const domain=(env.VERCEL_ENV==='production'?env.VERCEL_PROJECT_PRODUCTION_URL:undefined)||env.VERCEL_URL;
  return domain?'https://'+domain:'http://localhost:3000';
}
