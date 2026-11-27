import './styles.css';
import {activeLocale,publishedContent} from '../lib/public-content.js';
import {legalPages} from '../lib/locales.js';
import {Chrome} from './ui.jsx';
export const metadata = {title:{default:'Mahadevv Consultant | Numerology & Vaastu in Nashik',template:'%s | Mahadevv Consultant'},description:'Personal and business consultations in numerology, Vaastu Shastra, astrology and gemstones in Nashik.',manifest:'/manifest.webmanifest'};
export default async function Layout({children}) {
  const locale=await activeLocale();
  const policies=await publishedContent(locale,Object.keys(legalPages).join(','));
  const legalLinks=Object.entries(policies).map(([slug,page])=>({slug,title:page.document.title,locale:page.locale}));
  return <html lang={locale}><body><Chrome locale={locale} legalLinks={legalLinks}>{children}</Chrome></body></html>;
}
