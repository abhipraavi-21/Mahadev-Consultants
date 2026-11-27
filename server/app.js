import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import {getPool} from './db.js';
import {configuredSiteOrigin} from '../lib/runtime-config.js';
import {digest,hashPassword,verifyPassword} from './security.js';
import {pipeline} from '../lib/catalogue.js';
import {registerConsultations} from './consultations.js';
import {consumeFactor} from './totp.js';
import {registerRecovery} from './recovery.js';
import {registerProfiles} from './profiles.js';
import {registerActivity} from './activity.js';
import {registerCrm,intakeDetails,recordEnquiry} from './crm.js';
import {registerNotifications} from './notifications.js';
import {registerContent} from './content.js';
import {createBookingPayments} from './booking-payments.js';
import {createCheckout} from './checkout.js';
import {registerReports} from './reports.js';
import {registerStore} from './store.js';
import {registerRules} from './rules.js';
import {createDemoApp} from './demo-app.js';

export async function createApp({pool,origin=configuredSiteOrigin(),secure=process.env.NODE_ENV==='production',trustProxy=process.env.VERCEL==='1'}={}) {
  if(process.env.DEMO_MODE==='true') return createDemoApp({origin,secure,trustProxy});
  pool ??= getPool();
  const app = express();
  if (secure && !origin.startsWith('https://')) throw new Error('Production requires an HTTPS APP_ORIGIN.');
  const cookieName = secure ? '__Host-mahadevv' : 'mahadevv';
  const cookieOptions = {httpOnly:true,secure,sameSite:'strict',path:'/'};
  const throttle = limit => rateLimit({windowMs:15*60_000,limit,handler:(_req,res) => res.status(429).json({error:'Too many requests. Try again later.'})});
  const api = express.Router();
  app.disable('x-powered-by');
  if(trustProxy)app.set('trust proxy',1);
  app.use(helmet());
  const bookingPayments=createBookingPayments(pool);
  const checkout=createCheckout(pool,{additionalCapture:bookingPayments.capture});
  app.post('/api/v1/webhooks/razorpay',throttle(120),express.raw({type:'application/json',limit:'128kb'}),checkout.webhook);
  const parseJson=express.json({limit:'16kb'});
  const parseReportJson=express.json({limit:'448kb'});
  app.use((req,res,next)=>{
    const reportBody=req.method==='PUT'&&/^\/api\/v1\/report-requests\/\d+\/draft\/?$/.test(req.path)
      ||req.method==='POST'&&req.path==='/api/v1/report-templates'
      ||req.method==='PUT'&&req.path.startsWith('/api/v1/content/editor/');
    (reportBody?parseReportJson:parseJson)(req,res,next);
  });
  app.use('/api/v1',api);
  api.use((req,res,next) => {
    res.set('Cache-Control','no-store');
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.get('origin') !== origin) return res.status(403).json({error:'Request origin is invalid.'});
    next();
  });
  api.use(throttle(200));
  api.use(async (req,_res,next) => {
    const token = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(cookieName+'='))?.slice(cookieName.length+1);
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      req.tokenHash = digest(token);
      const [rows] = await pool.execute("SELECT u.id,u.name,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND u.status='active'",[req.tokenHash]);
      req.user = rows[0];
    }
    next();
  });
  const email = z.email().max(254).transform(value => value.toLowerCase());
  const name = z.string().trim().min(2).max(120);
  const password = z.string().min(12).max(128);
  const requireRole = (...roles) => (req,res,next) => {
    if (!req.user) return res.status(401).json({error:'Sign in to continue.'});
    if (!roles.includes(req.user.role)) return res.status(403).json({error:'This workspace is restricted.'});
    next();
  };
  async function createSession(db,id) {
    const token = randomBytes(32).toString('hex');
    await db.execute('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 8 HOUR)',[digest(token),id]);
    return token;
  }
  function setSession(res,token) {
    res.cookie(cookieName,token,{...cookieOptions,maxAge:8*60*60_000});
  }
  api.get('/health',async (_req,res) => {
    await pool.query('SELECT 1');
    res.json({data:{database:'connected'}});
  });
  api.get('/session',(req,res) => res.json({data:req.user ?? null}));
  api.post('/register',throttle(8),async (req,res) => {
    const data = z.object({name,email,password}).parse(req.body);
    const [record] = await pool.execute('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)',[data.name,data.email,await hashPassword(data.password)]);
    setSession(res,await createSession(pool,record.insertId));
    res.status(201).json({data:{name:data.name,role:'customer'}});
  });
  const dummyPassword = await hashPassword(randomBytes(32).toString('hex'));
  api.post('/login',throttle(12),async (req,res) => {
    const data = z.object({email,password:z.string().min(1).max(128),authenticator:z.string().regex(/^\d{6}$/).optional()}).parse(req.body);
    const [rows] = await pool.execute('SELECT id,name,role,status,password_hash FROM users WHERE email=?',[data.email]);
    const user = rows[0];
    const valid = await verifyPassword(data.password,user?.password_hash ?? dummyPassword);
    if (!valid || user?.status !== 'active') return res.status(401).json({error:'Email or password is incorrect.'});
    const db=await pool.getConnection();
    try{
      await db.beginTransaction();
      const [[current]]=await db.execute('SELECT status,role,password_hash FROM users WHERE id=? FOR UPDATE',[user.id]);
      if(current?.status!=='active'||current.role!==user.role||current.password_hash!==user.password_hash){
        await db.rollback();
        return res.status(401).json({error:'Account changed. Sign in again.'});
      }
      if(user.role!=='customer'){
        const [[factor]]=await db.execute('SELECT sealed_secret FROM staff_factors WHERE user_id=? FOR UPDATE',[user.id]);
        if(secure&&!factor){
          await db.rollback();
          return res.status(503).json({error:'Staff access requires authenticator enrollment.'});
        }
        if(factor){
          if(!data.authenticator){
            await db.rollback();
            return res.status(401).json({error:'Enter your authenticator code.',code:'AUTHENTICATOR_REQUIRED'});
          }
          if(!await consumeFactor(db,{sealed:factor.sealed_secret,userId:user.id,token:data.authenticator})){
            await db.rollback();
            return res.status(401).json({error:'Invalid or already used authenticator code.'});
          }
        }
      }
      if(req.tokenHash)await db.execute('DELETE FROM sessions WHERE token_hash=?',[req.tokenHash]);
      const token=await createSession(db,user.id);
      await db.commit();
      setSession(res,token);
    }catch(error){await db.rollback();throw error;}
    finally{db.release();}
    res.json({data:{name:user.name,role:user.role}});
  });
  api.post('/logout',async (req,res) => {
    if (req.tokenHash) await pool.execute('DELETE FROM sessions WHERE token_hash=?',[req.tokenHash]);
    res.clearCookie(cookieName,cookieOptions).json({data:null});
  });
  api.post('/leads',throttle(12),async (req,res) => {
    const row = z.object({name,email,mobile:z.string().trim().regex(/^\+?[\d ()-]{8,18}$/),subject:z.string().trim().min(2).max(180),source:z.enum(['enquiry','consultation','report','bracelet','numerology','name']),message:z.string().trim().max(2000).default(''),consent:z.literal(true),intake:intakeDetails.optional()}).parse(req.body);
    const connection=await pool.getConnection();
    try{
      await connection.beginTransaction();
      const reference=await recordEnquiry(connection,req.user,row);
      await connection.commit();
      res.status(201).json({data:{reference}});
    }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  });
  api.get('/leads',requireRole('customer','consultant','staff','admin','superadmin'),async (req,res) => {
    const {search,page} = z.object({search:z.string().max(120).default(''),page:z.coerce.number().int().min(1).max(10000).default(1)}).parse(req.query);
    const roles = {customer:'user_id=?',consultant:'assigned_to=?',staff:'assigned_to=?',admin:'1=1',superadmin:'1=1'};
    const scope = roles[req.user.role];
    const args = scope.includes('?') ? [req.user.id] : [];
    const limit = 20;
    const [data] = await pool.execute(`SELECT id,name,email,mobile,subject,source,status,assigned_to,created_at FROM leads WHERE ${scope} AND (LOCATE(?,name)>0 OR LOCATE(?,subject)>0 OR ?='') ORDER BY id DESC LIMIT ? OFFSET ?`,[...args,search,search,search,limit+1,(page-1)*limit]);
    res.json({data:data.slice(0,limit),hasMore:data.length>limit});
  });
  api.get('/lead-summary',requireRole('admin','superadmin'),async (_req,res)=>{
    const [rows]=await pool.query('SELECT status,COUNT(*) AS total FROM leads GROUP BY status');
    res.json({data:pipeline.map(status=>({status,total:Number(rows.find(row=>row.status===status)?.total??0)}))});
  });
  api.get('/lead-assignees',requireRole('admin','superadmin'),async (_req,res)=>{
    const [data]=await pool.query("SELECT id,name,role FROM users WHERE status='active' AND role IN ('consultant','staff') ORDER BY name,id LIMIT 200");
    res.json({data});
  });
  api.patch('/leads/:id',requireRole('admin','superadmin'),async (req,res) => {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const patch = z.object({status:z.enum(pipeline).optional(),assignedTo:z.number().int().positive().nullable().optional()}).strict().refine(data=>Object.keys(data).length>0).parse(req.body);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[row]] = await connection.execute('SELECT status,assigned_to FROM leads WHERE id=? FOR UPDATE',[id]);
      if (!row) {
        await connection.rollback();
        return res.status(404).json({error:'Request not found.'});
      }
      const status=patch.status??row.status;
      const assignedTo=patch.assignedTo===undefined?row.assigned_to:patch.assignedTo;
      if(assignedTo!==null && assignedTo!==row.assigned_to){
        const [[assignee]]=await connection.execute("SELECT id FROM users WHERE id=? AND role IN ('consultant','staff') AND status='active' FOR SHARE",[assignedTo]);
        if(!assignee){await connection.rollback();return res.status(400).json({error:'Choose an active consultant or staff member.'});}
      }
      if (row.status!==status || row.assigned_to!==assignedTo) {
        await connection.execute('UPDATE leads SET status=?,assigned_to=? WHERE id=?',[status,assignedTo,id]);
        await connection.execute('INSERT INTO audit_logs (actor_id,action,entity_id,details) VALUES (?,?,?,?)',[req.user.id,'lead.update',id,JSON.stringify({from:{status:row.status,assignedTo:row.assigned_to},to:{status,assignedTo}})]);
      }
      await connection.commit();
      res.json({data:{status,assignedTo}});
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });
  registerRules(api,pool,requireRole);
  registerConsultations(api,pool,requireRole);
  registerStore(api,pool,requireRole);
  registerReports(api,pool,requireRole);
  checkout.register(api,requireRole);
  bookingPayments.register(api,requireRole);
  registerContent(api,pool,requireRole);
  registerNotifications(api,pool,requireRole);
  registerCrm(api,pool,requireRole);
  registerProfiles(api,pool,requireRole);
  registerRecovery(api,pool,throttle);
  registerActivity(api,pool,requireRole);
  app.use((_req,res) => res.status(404).json({error:'Endpoint not found.'}));
  app.use((error,_req,res,_next) => {
    if (error instanceof z.ZodError) return res.status(400).json({error:'Check the request fields and try again.',fields:error.issues.map(issue => issue.path.join('.'))});
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({error:'This email is already registered.'});
    if (error.status >= 400 && error.status < 500) return res.status(error.status).json({error:error.publicMessage ?? 'Invalid request.'});
    if (error.publicMessage && [502,503].includes(error.status)) return res.status(error.status).json({error:error.publicMessage});
    console.error('API request failed',error.code ?? error.name);
    res.status(503).json({error:'The service is temporarily unavailable.'});
  });
  return app;
}
