import test from 'node:test';
import assert from 'node:assert/strict';
import {TOTP,Secret} from 'otpauth';
import {sealSecret,verifiedStep} from '../server/totp.js';

test('encrypted authenticator seed is bound to its account and enforces a limited time window',()=>{
  const key=Buffer.alloc(32,42);
  const secret='JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
  const userId=10;
  const timestamp=1_700_000_000_000;
  const sealed=sealSecret(secret,userId,key);
  const token=new TOTP({secret:Secret.fromBase32(secret)}).generate({timestamp});
  assert.equal(verifiedStep({sealed,userId,key,token,timestamp}),Math.floor(timestamp/30000));
  assert.equal(verifiedStep({sealed,userId,key,token,timestamp:timestamp+120000}),null);
  assert.throws(()=>verifiedStep({sealed,userId:99,key,token,timestamp}));
});
