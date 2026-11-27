import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {Secret,TOTP} from 'otpauth';

const algorithm='aes-256-gcm';
const context=userId=>Buffer.from('mahadevv.staff-totp:'+userId);
export function keyFrom(value=process.env.STAFF_TOTP_KEY_HEX) {
  if(!/^[a-f0-9]{64}$/i.test(value??''))throw Error('Configure a 32-byte STAFF_TOTP_KEY_HEX.');
  return Buffer.from(value,'hex');
}
function authenticator(base32) {
  if(!/^[A-Z2-7]{32,64}$/.test(base32))throw Error('Provide a 32–64 character Base32 TOTP secret.');
  return new TOTP({secret:Secret.fromBase32(base32),algorithm:'SHA1',digits:6,period:30});
}
export function sealSecret(base32,userId,key) {
  authenticator(base32);
  const iv=randomBytes(12);
  const cipher=createCipheriv(algorithm,key,iv).setAAD(context(userId));
  const encrypted=Buffer.concat([cipher.update(base32,'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),encrypted]);
}
export function verifiedStep({sealed,userId,key,token,timestamp=Date.now()}) {
  if(typeof token!=='string'||!/^\d{6}$/.test(token))return null;
  const decipher=createDecipheriv(algorithm,key,sealed.subarray(0,12)).setAAD(context(userId));
  decipher.setAuthTag(sealed.subarray(12,28));
  const base32=Buffer.concat([decipher.update(sealed.subarray(28)),decipher.final()]).toString('utf8');
  const delta=authenticator(base32).validate({token,timestamp,window:1});
  return delta===null?null:Math.floor(timestamp/30000)+delta;
}
export async function consumeFactor(pool,{sealed,userId,token,key=keyFrom()}) {
  const step=verifiedStep({sealed,userId,token,key});
  if(step===null)return false;
  const [row]=await pool.execute('UPDATE staff_factors SET last_step=? WHERE user_id=? AND sealed_secret=? AND (last_step IS NULL OR last_step<?)',
    [step,userId,sealed,step]);
  return row.affectedRows===1;
}
