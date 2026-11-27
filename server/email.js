import {randomUUID} from 'node:crypto';
import {makeResetToken,recoveryKey} from './recovery-token.js';

export function emailSender(env=process.env,fetcher=fetch) {
  const {RESEND_API_KEY:key,TRANSACTIONAL_EMAIL_FROM:from}=env;
  if(!key||!from)return null;
  return async({id,to,subject,text})=>{
    const response=await fetcher('https://api.resend.com/emails',{
      method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'mahadevv-email-'+id},
      body:JSON.stringify({from,to:[to],subject,text}),signal:AbortSignal.timeout(9000)
    });
    if(!response.ok)throw Error('Transactional provider rejected the message.');
    const {id:providerId}=await response.json();
    if(typeof providerId!=='string'||!providerId||providerId.length>120)throw Error('Transactional provider did not return an acceptance ID.');
    return providerId;
  };
}

export async function enqueueEmail(db,recipient,kind,reference) {
  await db.execute('INSERT INTO email_jobs (recipient_id,kind,reference_id,run_at) VALUES (?,?,?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE id=id',[recipient,kind,reference]);
}

export async function runEmailJob(pool,send,{origin,key=recoveryKey()}={}) {
  const connection=await pool.getConnection();
  let job;
  try{
    await connection.beginTransaction();
    const [[row]]=await connection.query(`SELECT id,recipient_id,kind,reference_id,attempts FROM email_jobs
      WHERE state='queued' AND run_at<=UTC_TIMESTAMP() AND (lease_until IS NULL OR lease_until<=UTC_TIMESTAMP())
      ORDER BY run_at,id LIMIT 1 FOR UPDATE SKIP LOCKED`);
    if(row){
      job={...row,lease:randomUUID()};
      await connection.execute('UPDATE email_jobs SET lease_token=?,lease_until=UTC_TIMESTAMP()+INTERVAL 2 MINUTE WHERE id=?',[job.lease,job.id]);
    }
    await connection.commit();
  }catch(error){await connection.rollback();throw error;}finally{connection.release();}
  if(!job)return false;
  try{
    const [[recipient]]=await pool.execute("SELECT email FROM users WHERE id=? AND status='active'",[job.recipient_id]);
    let message;
    if(recipient&&job.kind==='password_reset'){
      const [[reset]]=await pool.execute('SELECT selector FROM password_resets WHERE id=? AND user_id=? AND used_at IS NULL AND expires_at>UTC_TIMESTAMP()',[job.reference_id,job.recipient_id]);
      if(reset){
        if(!key)throw Error('Password recovery key is unavailable.');
        const url=new URL('/reset-password',origin);
        url.hash='token='+makeResetToken(reset.selector,key);
        message={subject:'Reset your Mahadevv Consultant password',text:'Use this one-time link within 30 minutes to reset your password:\n\n'+url.href+'\n\nIf you did not request this change, you can ignore this email.'};
      }
    }else if(recipient&&job.kind==='report_ready'){
      const [[report]]=await pool.execute("SELECT id FROM report_requests WHERE id=? AND customer_id=? AND status='approved'",[job.reference_id,job.recipient_id]);
      if(report)message={subject:'Your Mahadevv Consultant report is ready',text:'Sign in to download your approved report from My Reports:\n\n'+new URL('/portal#report-requests',origin).href};
    }
    const providerId=message?await send({id:job.id,to:recipient.email,...message}):null;
    await pool.execute("UPDATE email_jobs SET state=?,provider_id=?,lease_token=NULL,lease_until=NULL,finished_at=UTC_TIMESTAMP() WHERE id=? AND lease_token=?",
      [providerId?'sent':'skipped',providerId,job.id,job.lease]);
  }catch{
    const attempts=job.attempts+1;
    await pool.execute(`UPDATE email_jobs SET attempts=?,state=?,run_at=UTC_TIMESTAMP()+INTERVAL ? SECOND,
      finished_at=IF(?='failed',UTC_TIMESTAMP(),NULL),lease_token=NULL,lease_until=NULL WHERE id=? AND lease_token=?`,
      [attempts,attempts>=4?'failed':'queued',30*2**attempts,attempts>=4?'failed':'queued',job.id,job.lease]);
  }
  return true;
}
