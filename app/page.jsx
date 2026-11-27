import Link from 'next/link';
import {Orbit,House,Sun,Diamond,BriefcaseBusiness,Layers,MapPin} from 'lucide-react';
import {Calculator,Grid,HeroEntrance} from './ui.jsx';
import {activeLocale,publishedContent} from '../lib/public-content.js';
import {homepage} from '../lib/locales.js';
import {homeCopy,homeServices,homeReports} from '../lib/home-copy.js';

const icons=[Orbit,House,Sun,Diamond,BriefcaseBusiness,Layers];
export default async function Home() {
  const locale=await activeLocale();
  const text=homeCopy(locale);
  const [kicker,title,accent,summary,book,explore]=homepage[locale];
  const published=(await publishedContent(locale,'home-hero'))['home-hero'];
  const hero=published?.locale===locale?published:null;
  return <>
    <section className="hero" lang={locale}><div className="heroArt"/><HeroEntrance>
      <p className="eyebrow">{hero?.document.kicker??kicker}</p>
      <h1>{hero?.document.title??title}<br/><em>{hero?.document.accent??accent}</em></h1>
      <p className="heroCopy">{hero?.document.summary??summary}</p>
      <div className="actions"><Link className="button gold" href="/book" lang={locale}>{book}</Link><Link className="button outline" href="/services" lang={locale}>{explore}</Link></div>
    </HeroEntrance></section>
    <section className="shell intro" aria-labelledby="home-calculator-title">
      <div className="quick"><h2 id="home-calculator-title">{text.calculator}</h2><Calculator locale={locale}/></div>
      <div className="introCopy"><h2>{text.meet}</h2><p>{text.intro}</p><Link className="textLink" href="/about">{text.about}</Link></div>
    </section>
    <section className="section light"><div className="shell"><p className="eyebrow">{text.consultations}</p><div className="sectionHeader"><h2>{text.guidance}</h2><Link className="textLink" href="/services">{text.allConsultations}</Link></div>
      <div className="cardGrid">{homeServices(locale).map(([key,title,desc],index)=>{const Icon=icons[index];return <Link href={'/services/'+key} className="serviceCard" key={key}><Icon size={28} strokeWidth={1.35}/><h3>{title}</h3><p>{desc}</p></Link>;})}</div></div></section>
    <section className="section"><div className="shell split"><div><p className="eyebrow">{text.grid}</p><h2>{text.nine}</h2><p>{text.gridInfo}</p><Link className="button" href="/numerology">{text.tryGrid}</Link></div><Grid locale={locale}/></div></section>
    <section className="section light"><div className="shell featureGrid visualFeatureGrid">
      <article><p className="eyebrow">{text.chaldean}</p><h2>{text.name}</h2><p>{text.nameInfo}</p><Link className="textLink" href="/name-correction">{text.nameLink}</Link></article>
      <article className="visualFeature"><img src="/images/bracelet-guidance.jpg" alt="Pearl bracelet presented in a jewellery box" loading="lazy"/><div><p className="eyebrow">{text.bracelets}</p><h2>{text.braceletTitle}</h2><p>{text.braceletInfo}</p><Link className="textLink" href="/bracelets">{text.braceletLink}</Link></div></article>
    </div></section>
    <section className="section"><div className="shell"><p className="eyebrow">{text.reports}</p><div className="sectionHeader"><h2>{text.reportTitle}</h2><Link className="textLink" href="/reports">{text.reportList}</Link></div><div className="cardGrid">{homeReports(locale).map((report,index)=><Link className="serviceCard" href={'/reports/'+(index+1)} key={report}><h3>{report}</h3><p>{text.reportLink}</p></Link>)}</div></div></section>
    <section className="section dark"><div className="shell split"><div><p className="eyebrow">{text.together}</p><h2>{text.bookTitle}</h2></div><div><p>{text.bookInfo}</p><Link className="button gold" href="/book">{text.bookLink}</Link></div></div></section>
    <section className="section"><div className="shell featureGrid visualFeatureGrid"><article><p className="eyebrow">{text.business}</p><h2>{text.businessTitle}</h2><p>{text.businessInfo}</p><Link className="textLink" href="/services/business">{text.businessLink}</Link></article><article className="visualFeature"><img src="/images/personal-guidance.jpg" alt="Person practicing a balanced yoga pose at sunset" loading="lazy"/><div><p className="eyebrow">{text.consultant}</p><h2>{text.consultantName}</h2><p>{text.founder}</p><Link className="textLink" href="/about">{text.consultantLink}</Link></div></article></div></section>
    <section className="section light"><div className="shell featureGrid"><article><p className="eyebrow">{text.knowledge}</p><h2>{text.beforeVisit}</h2><Link className="textLink" href="/knowledge">{text.guides}</Link><p><Link className="textLink" href="/faq">{text.faq}</Link></p></article><article><MapPin/><h2>{text.visit}</h2><p>{text.address}</p><Link className="textLink" href="/contact">{text.contact}</Link></article></div></section>
  </>;
}
