import {createHmac,timingSafeEqual} from 'node:crypto';

export function validSignature(secret,message,signature) {
  if(!secret || typeof signature!=='string' || !/^[a-f0-9]{64}$/i.test(signature))return false;
  return timingSafeEqual(createHmac('sha256',secret).update(message).digest(),Buffer.from(signature,'hex'));
}

export function razorpaySandbox(env=process.env,fetcher=fetch) {
  const key=env.RAZORPAY_TEST_KEY_ID;
  const secret=env.RAZORPAY_TEST_KEY_SECRET;
  const webhookSecret=env.RAZORPAY_TEST_WEBHOOK_SECRET;
  if(!key?.startsWith('rzp_test_')||!secret||!webhookSecret)return null;
  const authorization='Basic '+Buffer.from(key+':'+secret).toString('base64');
  async function request(path,body) {
    const response=await fetcher('https://api.razorpay.com/v1/'+path,{
      method:body?'POST':'GET',headers:{authorization,'content-type':'application/json'},
      ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)
    });
    if(!response.ok)throw Object.assign(new Error('Razorpay API request failed.'),{status:502,publicMessage:'The payment provider is temporarily unavailable.'});
    return response.json();
  }
  return {
    key,
    createOrder:(amount,receipt)=>request('orders',{amount,currency:'INR',receipt,partial_payment:false}),
    fetchPayment:id=>request('payments/'+encodeURIComponent(id)),
    checkoutSignature:(order,payment,signature)=>validSignature(secret,order+'|'+payment,signature),
    webhookSignature:(raw,signature)=>validSignature(webhookSecret,raw,signature)
  };
}
