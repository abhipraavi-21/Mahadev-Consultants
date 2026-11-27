import assert from 'node:assert/strict';
import test from 'node:test';
import {makeResetToken,resetSelector} from '../server/recovery-token.js';
import {emailSender} from '../server/email.js';

test('reset tokens are bound to both their selector and the deployment key',()=>{
  const key=Buffer.alloc(32,15);
  const selector='a'.repeat(64);
  const token=makeResetToken(selector,key);
  assert.equal(resetSelector(token,key),selector);
  assert.equal(resetSelector('b'+token.slice(1),key),null);
  assert.equal(resetSelector(token,Buffer.alloc(32,16)),null);
  assert.equal(resetSelector(selector,key),null);
});
test('configured email adapter uses a stable provider idempotency key',async()=>{
  const send=emailSender({RESEND_API_KEY:'fixture',TRANSACTIONAL_EMAIL_FROM:'preview@example.test'},async(url,request)=>{
    assert.equal(url,'https://api.resend.com/emails');
    assert.equal(request.headers['Idempotency-Key'],'mahadevv-email-42');
    assert.equal(JSON.parse(request.body).to[0],'customer@example.test');
    return Response.json({id:'fixture-accepted'});
  });
  assert.equal(await send({id:42,to:'customer@example.test',subject:'Test',text:'Fixture'}),'fixture-accepted');
});
