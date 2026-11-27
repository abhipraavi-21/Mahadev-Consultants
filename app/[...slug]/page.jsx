import Link from 'next/link';
import {notFound} from 'next/navigation';
import {MapPin,Phone,Mail} from 'lucide-react';
import {Auth,Calculator,Enquiry,Names} from '../ui.jsx';
import {Recovery} from '../recovery.jsx';
import {Checkout} from '../checkout.jsx';
import {Cart,ProductDetail,Storefront} from '../store.jsx';
import {RequestReport} from '../reports.jsx';
import {SlotRequest} from '../schedule.jsx';
import {Portal} from '../portal.jsx';
import {numerologyPageCopy} from '../../lib/calculator-copy.js';
import {activeLocale,publishedContent} from '../../lib/public-content.js';
import {legalPages} from '../../lib/locales.js';
import {getPublicServices} from '../../lib/public-catalogue.js';
import {groups,money,reportTypes,serviceSlug} from '../../lib/catalogue.js';

const articles = {
  'lo-shu-grid':['How to read the Lo Shu grid','The Lo Shu grid has a fixed place for each number from one to nine. The left column is associated with thought, the centre with will, and the right with action. Our public tool displays the digits in your birth date so you can see how they fit.'],
  'plan-your-consultation':['Preparing for a consultation','Choose the topic you want to discuss and bring any questions you would like to cover. If you are enquiring about Vaastu, share the property type and approximate area so the practice can advise you on the appropriate service.'],
  'chaldean-name-values':['How Chaldean name values work','A Chaldean name breakdown assigns letter values from one to eight. Adding the letter values gives the compound number, which can be reduced to a single digit. Use the comparison tool to see how two spellings differ.']
};
const pages={...legalPages,pages:'Page',services:'Consultations',about:'About us',contact:'Contact',knowledge:'Knowledge centre',faq:'Frequently asked questions',numerology:'Lo Shu numerology calculator','name-correction':'Chaldean name correction','name-comparison':'Compare two spellings',bracelets:'Cosmic bracelets',reports:'Report catalogue',book:'Request a consultation',cart:'Shopping cart',checkout:'Sandbox checkout',login:'Sign in',register:'Create a customer account','forgot-password':'Reset your password','reset-password':'Choose a new password',portal:'Customer portal',consultant:'Consultant portal',admin:'Admin panel','super-admin':'Super admin panel'};
function Crumb({section}) {
  return <nav className="crumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span>{section}</nav>;
}
function Page({title,section,lang,children,className}) {
  return <section className={className?'shell page '+className:'shell page'}><Crumb section={section??title}/><h1 lang={lang}>{title}</h1>{children}</section>;
}
function AccountPage({title,children}) {
  return <section className="shell accountPage">
    <div className="accountPanel">
      <Crumb section={title}/>
      <h1>{title}</h1>
      {children}
    </div>
  </section>;
}
function servicePrice(price,gst) {
  return price!==null?money(price)+(Number(gst)>0?' + '+Number(gst)+'% GST':''):'Price on request';
}
function serviceList(group,rows) {
  return <><p>{group[2]}</p>{rows.length===0?<p>There are currently no services listed in this category.</p>:<div className="catalogue">{rows.map(item=><article className="rule" key={item.id}><h3>{item.name}</h3><p>{servicePrice(item.price_rupees,item.gst_percent)} {item.pricing_note&&<small>{item.pricing_note}</small>}</p><Link className="textLink" href={'/services/'+group[0]+'/'+item.slug}>View consultation details</Link></article>)}</div>}<p>Confirm scope and pricing with the practice.</p></>;
}
function contentKey(area,detail) {
  if(area==='pages'&&detail&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(detail)&&detail.length<=95)return 'page-'+detail;
  if(area==='knowledge'&&Object.hasOwn(articles,detail))return 'article-'+detail;
  if(Object.hasOwn(legalPages,area)||['about','contact','faq','knowledge'].includes(area)&&!detail)return area;
  return null;
}
async function contentFor(area,detail) {
  const key=contentKey(area,detail);
  return key?(await publishedContent(await activeLocale(),key))[key]:undefined;
}
function Editorial({entry}) {
  return <div className="reading" lang={entry.locale}>
    {entry.document.summary&&<p>{entry.document.summary}</p>}
    {entry.document.sections.map((part,index)=><section key={index}>{part.heading&&<h2>{part.heading}</h2>}<p className="contentBody">{part.body}</p></section>)}
  </div>;
}
export async function generateMetadata({params}) {
  const {slug:[area,detail,service]}=await params;
  const group=groups.find(item=>item[0]===detail);
  const entry=await contentFor(area,detail);
  const title=entry?.document.title??(area==='services'&&detail?(service?group?.[3].find(item=>serviceSlug(item[0])===service)?.[0]:group?.[1]):area==='knowledge'&&detail?articles[detail]?.[0]:area==='reports'&&detail?reportTypes[Number(detail)-1]:pages[area]);
  return {description:entry?.document.summary||undefined,title:title??'Page unavailable',...(['portal','consultant','admin','super-admin','login','register','forgot-password','reset-password','cart','checkout'].includes(area)?{robots:{index:false,follow:false}}:{})};
}
export default async function Route({params,searchParams}) {
  const {slug:[area,detail,service,...rest]}=await params;
  if (!Object.hasOwn(pages,area)||rest.length||service&&area!=='services'||detail&&!['services','reports','knowledge','bracelets','pages'].includes(area)) notFound();
  if (['portal','consultant','admin','super-admin'].includes(area)) return <Portal area={area}/>;
  const entry=await contentFor(area,detail);
  if(area==='pages'||Object.hasOwn(legalPages,area)){
    if(!entry)notFound();
    return <Page title={entry.document.title} lang={entry.locale}><Editorial entry={entry}/></Page>;
  }
  const locale=await activeLocale();
  let title=entry?.document.title??pages[area];
  let content;
  switch(area){
    case 'services': {
      if(detail){
        const group=groups.find(group=>group[0]===detail);
        if(!group)notFound();
        title=group[1];
        const catalogue=await getPublicServices();
        if(!catalogue) {
          content=<p>Service details are temporarily unavailable. <Link className="textLink" href="/contact">Contact the practice</Link> for current pricing and availability.</p>;
        } else {
          const rows=catalogue.filter(item=>item.category===detail);
          if(service){
            const item=rows.find(item=>item.slug===service);
            if(!item)notFound();
            title=item.name;
            content=<div className="reading"><p><Link className="textLink" href={'/services/'+group[0]}>{group[1]}</Link></p><p>{item.description}</p><div className="rule"><h2>{servicePrice(item.price_rupees,item.gst_percent)}</h2>{item.pricing_note&&<p>{item.pricing_note}</p>}{item.price_rupees!==null&&<p>Confirm scope and pricing with the practice.</p>}<Link className="button" href={'/book?service='+encodeURIComponent(item.name)}>Request this consultation</Link></div></div>;
          } else {
            content=serviceList(group,rows);
          }
        }
      }
      else content=<div className="cardGrid">{groups.map(([key,name,summary])=><Link className="serviceCard" key={key} href={'/services/'+key}><h3>{name}</h3><p>{summary}</p></Link>)}</div>;
      break;
    }
    case 'about':
      content=<div className="reading"><p>Mahadevv Consultant is a Nashik-based practice led by founder and principal consultant Shshir B Gangurde.</p><p>The practice provides numerology, Vaastu Shastra, astrology, gemstone and business consultations.</p><Link className="button" href="/services">Explore the consultation catalogue</Link></div>;
      break;
    case 'contact':
      content=<div className="split"><div><h2>Visit the practice</h2><p><MapPin size={18}/> Shop No. 12, Hari Nakshatra, Datta Mandir, Nashik Road, Nashik, Maharashtra.</p><p><Phone size={18}/> <a href="tel:+919527635666">+91 95276 35666</a></p><p><Mail size={18}/> <a href="mailto:mahadevvconsultant99@gmail.com">mahadevvconsultant99@gmail.com</a></p><div className="actions"><a className="button" href="https://wa.me/917719959111">Contact us on WhatsApp</a><a className="textLink" href="https://www.google.com/maps/search/?api=1&query=Mahadevv+Consultant+Hari+Nakshatra+Datta+Mandir+Nashik+Road">Get directions</a></div></div><Enquiry locale={locale}/></div>;
      break;
    case 'knowledge':
      if(detail){if(!Object.hasOwn(articles,detail))notFound();const article=articles[detail];title=entry?.document.title??article[0];content=<div className="reading">{entry?<Editorial entry={entry}/>:<p>{article[1]}</p>}<Link className="textLink" href="/knowledge">All guides</Link></div>;}
      else content=<div className="cardGrid">{Object.entries(articles).map(([key,[heading]])=><Link className="serviceCard" key={key} href={'/knowledge/'+key}><h3>{heading}</h3></Link>)}</div>;
      break;
    case 'faq':
      content=<div className="reading"><h2>Consultations</h2><details><summary>Where do consultations take place?</summary><p>The practice is located at Hari Nakshatra, Datta Mandir, Nashik Road. Contact the office for available arrangements.</p></details><details><summary>How do I request a consultation?</summary><p>Send a <Link href="/book">consultation request</Link>. The practice handles availability and scheduling directly.</p></details><h2>Numerology tools</h2><details><summary>What does the public calculator show?</summary><p>It counts the digits in your birth date and displays them in the Lo Shu grid.</p></details></div>;
      break;
    case 'numerology': {
      const text=numerologyPageCopy[locale];
      if(locale!=='en')title=text.title;
      content=<Calculator locale={locale} intro={text.intro}>
        <details><summary>{text.review}</summary><Enquiry locale={locale} source="numerology" subject={locale==='en'?'Numerology review':text.review}/></details>
        <Link className="textLink" href="/name-correction">{text.names}</Link>
      </Calculator>;
      break;
    }
    case 'name-comparison':
    case 'name-correction':
      content=<div className="reading"><p>Explore the standard Chaldean letter mapping. Personal compatibility and corrected spelling suggestions require consultant review.</p><Names compare={area==='name-comparison'}/>{area==='name-correction'&&<p><Link className="textLink" href="/name-comparison">Compare two spellings</Link> · <Link className="textLink" href="/book?service=Name%20Correction">Request a consultant review</Link></p>}</div>;
      break;
    case 'bracelets':
      if(detail&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(detail))notFound();
      content=detail?<ProductDetail key={detail} slug={detail}/>:<>
        <Storefront/>
        <section className="braceletGuidance" aria-labelledby="bracelet-guidance-title">
          <img className="braceletGuidanceImage" src="/images/bracelet-guidance.jpg" alt="Pearl bracelet presented in a jewellery box"/>
          <div className="braceletGuidanceCopy">
            <h2 id="bracelet-guidance-title">Bracelet guidance</h2>
            <p>Tell us what you’re looking for. We’ll share available options and personalised guidance.</p>
            <p className="braceletPrice">Indicative starting price <strong>₹299</strong></p>
          </div>
          <div className="braceletEnquiry"><Enquiry locale={locale} source="bracelet" subject="Cosmic bracelet guidance"/></div>
        </section>
      </>;
      break;
    case 'reports':
      if(detail){const index=reportTypes.findIndex((_,i)=>String(i+1)===detail);if(index<0)notFound();title=reportTypes[index];content=<div className="reading"><p>Request a report for consultant review. The practice will contact you about scope and pricing.</p><RequestReport typeId={index+1}/></div>;}
      else content=<div className="cardGrid">{reportTypes.map((report,index)=><Link href={'/reports/'+(index+1)} className="serviceCard" key={report}><h3>{report}</h3><p>View report details</p></Link>)}</div>;
      break;
    case 'book': {
      const {service}=await searchParams;
      const subject=typeof service==='string'?service.slice(0,180):'';
      content=<div className="bookingLayout">
        <SlotRequest subject={subject}/>
        <section id="booking-enquiry" aria-labelledby="booking-enquiry-title">
          <h2 id="booking-enquiry-title">Send a general enquiry</h2>
          <p>Tell us which service you’re interested in. The practice will contact you to discuss availability.</p>
          <Enquiry locale={locale} source={subject==='Name Correction'?'name':'consultation'} subject={subject}/>
        </section>
      </div>;
      break;
    }
    case 'checkout':
      content=<Checkout/>;
      break;
    case 'cart':
      return <Page title={title} className="cartPage"><Cart/></Page>;
    case 'forgot-password':
    case 'reset-password':
      return <AccountPage title={title}><Recovery reset={area==='reset-password'}/></AccountPage>;
    case 'login':
    case 'register':
      return <AccountPage title={title}><Auth register={area==='register'}/></AccountPage>;
    default:notFound();
  }
  return <Page title={title} lang={entry?.locale}>
    {entry&&!(area==='knowledge'&&detail)&&<Editorial entry={entry}/>}
    {!(entry&&area==='about')&&content}
  </Page>;
}
