import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import {hashPassword} from './security.js';
import {recoveryKey,resetSelector} from './recovery-token.js';
import {emailSender,enqueueEmail} from './email.js';

const generic='If an eligible customer account matches, a reset link will be emailed.';
const invalid='This reset link is invalid or expired. Request a new link.';
async function transaction(pool,run) {
  const db=await pool.getConnection();
  try{await db.beginTransaction();const result=await run(db);await db.commit();return result;}
  catch(error){await db.rollback();throw error;}finally{db.release();}
}

export function registerRecovery(api,pool,throttle,{key=recoveryKey(),hasEmail=Boolean(emailSender())}={}) {
  api.get('/password-recovery/config',(_req,res)=>res.json({data:{enabled:Boolean(key&&hasEmail)}}));
  api.post('/password-recovery',throttle(8),async(req,res)=>{
    const {email}=z.object({email:z.email().max(254).transform(value=>value.toLowerCase())}).strict().parse(req.body);
    if(key&&hasEmail){
      await transaction(pool,async db=>{
        const [[user]]=await db.execute("SELECT id FROM users WHERE email=? AND role='customer' AND status='active' FOR UPDATE",[email]);
        if(!user)return;
        const [[recent]]=await db.execute('SELECT id FROM password_resets WHERE user_id=? AND created_at>UTC_TIMESTAMP()-INTERVAL 2 MINUTE LIMIT 1',[user.id]);
        if(recent)return;
        await db.execute('UPDATE password_resets SET used_at=UTC_TIMESTAMP() WHERE user_id=? AND used_at IS NULL',[user.id]);
        const [row]=await db.execute('INSERT INTO password_resets (user_id,selector,expires_at,created_at) VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 30 MINUTE,UTC_TIMESTAMP())',
          [user.id,randomBytes(32).toString('hex')]);
        await enqueueEmail(db,user.id,'password_reset',row.insertId);
      });
    }
    res.status(202).json({data:{message:generic}});
  });
  api.post('/password-recovery/confirm',throttle(12),async(req,res)=>{
    const {token,password}=z.object({token:z.string().max(129),password:z.string().min(12).max(128)}).strict().parse(req.body);
    const selector=resetSelector(token,key);
    if(!selector)return res.status(400).json({error:invalid});
    const [[request]]=await pool.execute('SELECT user_id FROM password_resets WHERE selector=? AND used_at IS NULL AND expires_at>UTC_TIMESTAMP()',[selector]);
    if(!request)return res.status(400).json({error:invalid});
    const hash=await hashPassword(password);
    const changed=await transaction(pool,async db=>{
      const [[user]]=await db.execute("SELECT id FROM users WHERE id=? AND role='customer' AND status='active' FOR UPDATE",[request.user_id]);
      if(!user)return false;
      const [used]=await db.execute('UPDATE password_resets SET used_at=UTC_TIMESTAMP() WHERE selector=? AND user_id=? AND used_at IS NULL AND expires_at>UTC_TIMESTAMP()',[selector,user.id]);
      if(!used.affectedRows)return false;
      await db.execute('UPDATE users SET password_hash=? WHERE id=?',[hash,user.id]);
      await db.execute('DELETE FROM sessions WHERE user_id=?',[user.id]);
      return true;
    });
    if(!changed)return res.status(400).json({error:invalid});
    res.json({data:{message:'Password updated. Sign in with your new password.'}});
  });
}
