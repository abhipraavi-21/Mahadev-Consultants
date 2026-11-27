'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {motion,useReducedMotion} from 'framer-motion';
import {usePathname,useRouter} from 'next/navigation';
import {Compass,Menu,X,UserRound,ShoppingBag,MessageCircle,Phone,MapPin,Mail} from 'lucide-react';
import {workspacePath} from '../lib/workspaces.js';
import {enquiryCopy} from '../lib/enquiry-copy.js';
import {homeCopy} from '../lib/home-copy.js';
import {calculatorCopy} from '../lib/calculator-copy.js';
import {chromeLabels,locales} from '../lib/locales.js';
import {cells,dateFrequency,nameBreakdown} from '../lib/numerology.js';

const nav = [['/services','services'],['/numerology','tools'],['/bracelets','bracelets'],['/reports','reports'],['/knowledge','knowledge']];
export const whatsapp = 'https://wa.me/917719959111';
export function Chrome({children,locale,legalLinks}) {
  const labels=chromeLabels(locale);
  const text=homeCopy(locale);
  const router=useRouter();
  function chooseLanguage(code) {
    document.cookie='mahadevv_locale='+code+'; Path=/; Max-Age=31536000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');
    router.refresh();
  }
  const [open,setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => {if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => {});},[]);
  if(['/portal','/consultant','/admin','/super-admin'].includes(path))return <>
    <a className="skip" href="#content">{labels.skip}</a>
    <main id="content">{children}</main>
  </>;
  return <>
    <a className="skip" href="#content">{labels.skip}</a>
    <div className="announcement"><span><MapPin size={13}/> {labels.location}</span><a href="tel:+919527635666"><Phone size={13}/> +91 95276 35666</a></div>
    <header className="siteHeader"><div className="shell headerInner">
      <Link className="brand" href="/"><Compass size={39} strokeWidth={1.15}/><span>Mahadevv<small>CONSULTANT</small></span></Link>
      <button type="button" className="icon menuToggle" aria-label={open?labels.close:labels.open} aria-expanded={open} onClick={() => setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      <nav aria-label={text.menu} className={open?'nav show':'nav'}>{nav.map(([href,label])=><Link key={href} href={href} onClick={()=>setOpen(false)} aria-current={path.startsWith(href)?'page':undefined}>{labels[label]}</Link>)}</nav>
      <div className="headerActions"><div className="headerUtilities"><select className="localeSelect" aria-label={labels.language} value={locale} onChange={event=>chooseLanguage(event.target.value)}>
        {Object.entries(locales).map(([code,language])=><option key={code} value={code} lang={code}>{language}</option>)}
      </select><Link href="/portal" className="icon" aria-label={labels.account}><UserRound size={19}/></Link><Link href="/cart" className="icon" aria-label={labels.cart}><ShoppingBag size={19}/></Link></div><Link href="/book" className="button small">{labels.book}</Link></div>
    </div></header>
    <main id="content">{children}</main>
    <footer><div className="shell footerGrid"><div><Link className="brand" href="/"><Compass size={39}/><span>Mahadevv<small>CONSULTANT</small></span></Link><p>{labels.summary}</p></div><div><h3>{labels.explore}</h3>{nav.map(([href,label])=><Link href={href} key={href}>{labels[label]}</Link>)}</div><div><h3>Mahadevv Consultant</h3><Link href="/about">{labels.about}</Link><Link href="/faq">{labels.faq}</Link><Link href="/portal">{labels.account}</Link><Link href="/contact">{labels.contact}</Link></div><div><h3>{labels.visit}</h3><p>{text.address}</p><a href="tel:+919527635666"><Phone size={15}/> +91 95276 35666</a><a href="mailto:mahadevvconsultant99@gmail.com"><Mail size={15}/> {labels.email}</a></div></div><div className="shell copyright">{legalLinks.map(link=><Link className="legalLink" key={link.slug} href={'/'+link.slug} lang={link.locale}>{link.title}</Link>)}<div>© {new Date().getFullYear()} Mahadevv Consultant</div></div></footer>
    <a href={whatsapp} className="whatsapp" aria-label={text.whatsapp}><MessageCircle size={24}/></a>
  </>;
}
export function Grid({counts,locale='en'}) {
  const text=calculatorCopy[locale]??calculatorCopy.en;
  return <div className="gridBox">
    <div className="gridLabels">{text.columns.map(column=><span key={column}>{column}</span>)}</div>
    <div className="loShu" aria-label={text.grid}>{cells.map(([number,planet],index)=>
      <div className={counts ? counts[number]>1?'repeated':counts[number]?'present':'missing' : ''} key={number}>
        <strong>{number}</strong><span>{text.planets?.[index]??planet}</span>{counts&&<small>{text.occurrences(counts[number])}</small>}
      </div>)}</div>
    {counts&&<p>{text.zero(counts[0])}</p>}
  </div>;
}
export function Calculator({locale='en',intro,children}) {
  const [result,setResult] = useState(null);
  const [invalid,setInvalid] = useState(false);
  const text=calculatorCopy[locale]??calculatorCopy.en;
  function calculate(event) {
    event.preventDefault();
    try {setResult(dateFrequency(new FormData(event.currentTarget).get('dob')));setInvalid(false);}
    catch {setInvalid(true);setResult(null);}
  }
  const form=<>
    <form className="quickForm" onSubmit={calculate}><label>{text.birth}<input type="date" name="dob" required/></label><button className="button">{text.submit}</button></form>
    {invalid&&<p role="alert">{text.invalid}</p>}
  </>;
  if(intro)return <div className="calculatorWorkspace">
    <div className="calculatorEntry"><p>{intro}</p>{form}</div>
    <section className="calculatorGridPanel" aria-labelledby="calculator-grid-title">
      <h2 id="calculator-grid-title">{text.grid}</h2>
      <div aria-live="polite"><Grid locale={locale} counts={result}/></div>
    </section>
    <div className="calculatorLinks">{children}</div>
  </div>;
  return <>{form}{result&&<div className="result" aria-live="polite"><Grid locale={locale} counts={result}/></div>}</>;
}
export function Names({compare=false}) {
  const [results,setResults] = useState(null);
  const [error,setError] = useState('');
  return <><form className="form" onSubmit={event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    try {setResults((compare?['name','other']:['first','name']).map(key=>({name:data.get(key),...nameBreakdown(data.get(key))})));setError('');}
    catch (err) {setError(err.message);setResults(null);}
  }}>{!compare&&<label>First name<input required name="first" maxLength={120}/></label>}<label>{compare?'First spelling':'Full name'}<input required name="name" maxLength={120}/></label>{compare&&<label>Second spelling<input required name="other" maxLength={120}/></label>}<button className="button">{compare?'Compare spellings':'Show letter values'}</button></form>{error&&<p role="alert">{error}</p>}{results&&<div aria-live="polite">{results.map((result,index)=><article className="rule" key={index}><h3>{compare?result.name:(index===0?'First name · ':'Full name · ')+result.name}</h3><p>{result.letters.map(({letter,value})=>letter+' '+value).join(' · ')}</p><p>Compound number {result.compound} · Single-digit number {result.reduced}</p><p>Value frequency {result.frequencies.map((count,i)=>(i+1)+': '+count).join(' · ')}</p></article>)}</div>}</>;
}
export async function api(path,options={}) {
  let response;
  try {response=await fetch('/api/v1'+path,{...options,headers:options.body?{'Content-Type':'application/json'}:undefined});}
  catch {throw Error('The service is temporarily unavailable.');}
  const result=await response.json().catch(()=>({}));
  if(!response.ok) throw Object.assign(Error(result.error ?? 'The service is temporarily unavailable.'),{code:result.code});
  return result;
}
export function Enquiry({source='enquiry',subject='',locale='en'}) {
  const text=enquiryCopy[locale]??enquiryCopy.en;
  const structured=source==='numerology'||source==='bracelet';
  const [status,setStatus] = useState({});
  async function submit(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const data=Object.fromEntries(new FormData(form));
    const {birthDate,need,address,...contact}=data;
    const intake=structured?{birthDate,need,address:address??''}:undefined;
    setStatus({pending:true});
    try {
      const {data:result}=await api('/leads',{method:'POST',body:JSON.stringify({...contact,source,intake,consent:data.consent==='on'})});
      setStatus({success:text.success(result.reference)});
      form.reset();
    } catch(error) {setStatus({error:error.message});}
  }
  return <form className="form" onSubmit={submit}>
    <div className="formColumns"><label>{text.name}<input name="name" autoComplete="name" required maxLength={120}/></label><label>{text.mobile}<input name="mobile" type="tel" autoComplete="tel" required maxLength={20}/></label></div>
    <label>{text.email}<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
    <label>{text.subject}<input name="subject" defaultValue={subject} required maxLength={180}/></label>
    {structured&&<>
      <label>{text.birth}<input name="birthDate" type="date" required/></label>
      {source==='bracelet'&&<label>{text.address}<input name="address" maxLength={500}/></label>}
      <label>{text.need}<textarea name="need" rows={2} required maxLength={500}/></label>
    </>}
    <label>{text.details}<textarea name="message" rows={4} maxLength={2000}/></label>
    <label className="checkbox"><input type="checkbox" name="consent" required/> {text.consent}</label>
    <button className="button" disabled={status.pending}>{status.pending?text.sending:text.send}</button>
    {status.success&&<p role="status">{status.success}</p>}{status.error&&<p role="alert">{status.error}</p>}
  </form>;
}
export function Auth({register=false}) {
  const router=useRouter();
  const [status,setStatus]=useState({});
  const [secondFactor,setSecondFactor]=useState(false);
  async function submit(event){
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    setStatus({pending:true});
    try {
      const {data:user}=await api(register?'/register':'/login',{method:'POST',body:JSON.stringify(data)});
      router.push(workspacePath(user.role)??'/portal');
    } catch(error){
      if(error.code==='AUTHENTICATOR_REQUIRED')setSecondFactor(true);
      setStatus({error:error.message});
    }
  }
  return <form className="form" onSubmit={submit}>
    {register&&<label>Full name<input name="name" required autoComplete="name" maxLength={120}/></label>}
    <label>Email address<input name="email" type="email" required autoComplete="email" maxLength={254}/></label>
    <label>Password<input name="password" type="password" required minLength={register?12:undefined} maxLength={128} autoComplete={register?'new-password':'current-password'}/></label>
    {secondFactor&&<label>Authenticator code<input name="authenticator" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}/></label>}
    <button className="button" disabled={status.pending}>{register?'Create account':'Sign in'}</button>
    {status.error&&<p role="alert">{status.error}</p>}
    {!register&&<Link className="textLink" href="/forgot-password">Forgot your password?</Link>}
    <Link href={register?'/login':'/register'}>{register?'Already have an account? Sign in':'Create a customer account'}</Link>
  </form>;
}

export function HeroEntrance({children}) {
  const reduced=useReducedMotion();
  const content=useRef(null);
  useEffect(()=>{
    const bars=[document.querySelector('.announcement'),document.querySelector('.siteHeader')].filter(Boolean);
    const element=content.current;
    const sync=()=>element.style.setProperty('--home-header-height',bars.reduce((height,bar)=>height+bar.getBoundingClientRect().height,0)+'px');
    sync();
    const observer=new ResizeObserver(sync);
    bars.forEach(bar=>observer.observe(bar));
    return ()=>observer.disconnect();
  },[]);
  return <motion.div ref={content} initial={false} animate={reduced?{y:0}:{y:[8,0]}} transition={{duration:.4}} className="shell heroContent">{children}</motion.div>;
}
