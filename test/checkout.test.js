import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {razorpaySandbox,validSignature} from '../server/razorpay.js';

test('checks exact signed bytes and rejects tampered or malformed signatures',()=>{
  const secret='local-test-secret';
  const payload=Buffer.from('{"event":"payment.captured"}');
  const proof=createHmac('sha256',secret).update(payload).digest('hex');
  assert.ok(validSignature(secret,payload,proof));
  assert.equal(validSignature(secret,Buffer.concat([payload,Buffer.from(' ')]),proof),false);
  assert.equal(validSignature(secret,payload,proof+'0'),false);
});
test('gateway requires sandbox credentials and sends server-derived order amounts',async()=>{
  const env={RAZORPAY_TEST_KEY_ID:'rzp_test_fixture',RAZORPAY_TEST_KEY_SECRET:'fixture',RAZORPAY_TEST_WEBHOOK_SECRET:'webhook-fixture'};
  assert.equal(razorpaySandbox({...env,RAZORPAY_TEST_KEY_ID:'rzp_live_fixture'}),null);
  const adapter=razorpaySandbox(env,async (url,options)=>{
    assert.equal(url,'https://api.razorpay.com/v1/orders');
    assert.deepEqual(JSON.parse(options.body),{amount:35000,currency:'INR',receipt:'MC-S-1',partial_payment:false});
    return new Response(JSON.stringify({id:'order_fixture',amount:35000,currency:'INR'}));
  });
  assert.equal((await adapter.createOrder(35000,'MC-S-1')).id,'order_fixture');
});
