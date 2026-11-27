import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import {pipeline} from '../lib/catalogue.js';

const demoLeads=[
  ['Aarav Kulkarni','aarav.k@example.test','+91 98765 21001','Business numerology consultation','consultation','New Lead','2026-11-27'],
  ['Meera Shah','meera.s@example.test','+91 98765 21002','Home Vastu guidance','enquiry','Contacted','2026-11-28'],
  ['Rohan Patil','rohan.p@example.test','+91 98765 21003','Personal numerology report','report','Qualified','2026-11-29'],
  ['Isha Deshmukh','isha.d@example.test','+91 98765 21004','Cosmic bracelet guidance','bracelet','Proposal Sent','2026-12-01'],
  ['Kabir Joshi','kabir.j@example.test','+91 98765 21005','Name correction consultation','name','Converted','2026-11-26'],
  ['Ananya Rao','ananya.r@example.test','+91 98765 21006','Birth-date numerology review','numerology','New Lead','2026-12-02']
].map(([name,email,mobile,subject,source,status,follow_up_on],index)=>({
  id:index+1,name,email,mobile,subject,source,status,follow_up_on,assigned_to:null,
  created_at:new Date(Date.UTC(2026,10,20-index)).toISOString()
}));

const demoUser={id:1,name:'Mahadevv Admin',email:process.env.DEMO_ADMIN_EMAIL,role:'superadmin'};

function environment(name) {
  const value=process.env[name];
  if(!value) throw new Error(`${name} must be set when DEMO_MODE is enabled.`);
  return value;
}

function signature(value) {
  return createHmac('sha256',environment('DEMO_SESSION_KEY')).update(value).digest('hex');
}

function secureEqual(left,right) {
  const leftBytes=Buffer.from(left);
  const rightBytes=Buffer.from(right);
  return leftBytes.length===rightBytes.length&&timingSafeEqual(leftBytes,rightBytes);
}

function sessionFrom(req,cookieName) {
  const token=req.headers.cookie?.split(';').map(value=>value.trim()).find(value=>value.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(!token) return null;
  const [payload,tokenSignature]=token.split('.');
  if(!payload||!tokenSignature||!secureEqual(signature(payload),tokenSignature)) return null;
  try {
    const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
    return data.email===demoUser.email&&data.expiresAt>Date.now()?demoUser:null;
  } catch { return null; }
}

function createSession() {
  const payload=Buffer.from(JSON.stringify({email:demoUser.email,expiresAt:Date.now()+8*60*60_000})).toString('base64url');
  return payload+'.'+signature(payload);
}

export function createDemoApp({origin,secure,trustProxy}) {
  environment('DEMO_ADMIN_EMAIL');
  environment('DEMO_ADMIN_PASSWORD');
  environment('DEMO_SESSION_KEY');
  const app=express();
  const api=express.Router();
  const cookieName=secure?'__Host-mahadevv-demo':'mahadevv-demo';
  const cookieOptions={httpOnly:true,secure,sameSite:'strict',path:'/'};
  app.disable('x-powered-by');
  if(trustProxy) app.set('trust proxy',1);
  app.use(helmet());
  app.use(express.json({limit:'16kb'}));
  app.use('/api/v1',api);
  api.use(rateLimit({windowMs:15*60_000,limit:200,handler:(_req,res)=>res.status(429).json({error:'Too many requests. Try again later.'})}));
  api.use((req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('origin')!==origin) return res.status(403).json({error:'Request origin is invalid.'});
    req.user=sessionFrom(req,cookieName);
    next();
  });
  const requireAdmin=(req,res,next)=>req.user?next():res.status(401).json({error:'Sign in to continue.'});
  api.get('/health',(_req,res)=>res.json({data:{database:'demo',mode:'demo'}}));
  api.get('/session',(req,res)=>res.json({data:req.user??null}));
  api.post('/login',(req,res)=>{
    const email=String(req.body?.email??'').trim().toLowerCase();
    const password=String(req.body?.password??'');
    if(!secureEqual(email,demoUser.email)||!secureEqual(password,environment('DEMO_ADMIN_PASSWORD'))){
      return res.status(401).json({error:'Email or password is incorrect.'});
    }
    res.cookie(cookieName,createSession(),{...cookieOptions,maxAge:8*60*60_000});
    res.json({data:{name:demoUser.name,role:demoUser.role}});
  });
  api.post('/logout',(_req,res)=>res.clearCookie(cookieName,cookieOptions).json({data:null}));
  api.get('/lead-summary',requireAdmin,(_req,res)=>res.json({data:pipeline.map(status=>({status,total:demoLeads.filter(lead=>lead.status===status).length}))}));
  api.get('/lead-assignees',requireAdmin,(_req,res)=>res.json({data:[]}));
  api.get('/crm/overview',requireAdmin,(_req,res)=>res.json({data:{customers:18,newLeads:2,orders:4,pendingPayments:1,pendingReports:2,activeHolds:1,lowStock:1,dueFollowups:3}}));
  api.get('/crm/leads',requireAdmin,(req,res)=>{
    const search=String(req.query.search??'').trim().toLowerCase();
    const stage=String(req.query.stage??'');
    const records=demoLeads.filter(lead=>{
      const matches=!search||[lead.name,lead.subject,lead.email,lead.mobile].some(value=>value.toLowerCase().includes(search));
      return matches&&(!stage||lead.status===stage);
    });
    res.json({data:records,hasMore:false});
  });
  api.patch('/leads/:id',requireAdmin,(req,res)=>{
    const lead=demoLeads.find(item=>item.id===Number(req.params.id));
    if(!lead) return res.status(404).json({error:'Request not found.'});
    if(pipeline.includes(req.body?.status)) lead.status=req.body.status;
    res.json({data:{id:lead.id}});
  });
  api.post('/leads',(req,res)=>res.status(201).json({data:{reference:'DEMO-'+randomBytes(3).toString('hex').toUpperCase()}}));
  api.use((_req,res)=>res.status(404).json({error:'This feature needs the production database.'}));
  return app;
}
