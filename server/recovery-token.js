import {createHmac,timingSafeEqual} from 'node:crypto';

export function recoveryKey(value=process.env.RECOVERY_TOKEN_KEY_HEX) {
  return /^[a-f0-9]{64}$/i.test(value??'')?Buffer.from(value,'hex'):null;
}
export function makeResetToken(selector,key) {
  const proof=createHmac('sha256',key).update('mahadevv.password-reset:'+selector).digest('hex');
  return selector+'.'+proof;
}
export function resetSelector(token,key) {
  if(!key||!/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(token))return null;
  const [selector]=token.split('.');
  return timingSafeEqual(Buffer.from(token),Buffer.from(makeResetToken(selector,key)))?selector:null;
}
