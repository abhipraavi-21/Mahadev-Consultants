import {readFileSync} from 'node:fs';
import {z} from 'zod';
import {createPool} from './db.js';
import {keyFrom,sealSecret} from './totp.js';

const email=z.email().parse(process.argv[2]?.toLowerCase());
if(process.stdin.isTTY)throw Error('Pass the Base32 secret through protected standard input.');
const key=keyFrom();
const secret=readFileSync(0,'utf8').trim();
const pool=createPool();
try{
  const db=await pool.getConnection();
  try {
    await db.beginTransaction();
    const [[user]]=await db.execute("SELECT id FROM users WHERE email=? AND role<>'customer' AND status='active' FOR UPDATE",[email]);
    if(!user)throw Error('Active staff account unavailable.');
    const sealed=sealSecret(secret,user.id,key);
    await db.execute('INSERT INTO staff_factors (user_id,sealed_secret) VALUES (?,?) ON DUPLICATE KEY UPDATE sealed_secret=?,last_step=NULL',[user.id,sealed,sealed]);
    await db.execute('DELETE FROM sessions WHERE user_id=?',[user.id]);
    await db.commit();
    console.log('Authenticator enrolled and prior sessions revoked.');
  }catch(error){await db.rollback();throw error;}
  finally{db.release();}
}finally{await pool.end();}
