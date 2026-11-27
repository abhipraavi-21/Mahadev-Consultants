export default function robots() {
  const origin=process.env.APP_ORIGIN;
  return {rules:{userAgent:'*',allow:'/',disallow:['/api/','/portal','/consultant','/admin','/super-admin','/login','/register','/forgot-password','/reset-password','/cart','/checkout']},...(origin?{sitemap:new URL('/sitemap.xml',origin).href}:{})};
}
