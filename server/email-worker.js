import {setTimeout as delay} from 'node:timers/promises';
import {createPool} from './db.js';
import {emailSender,runEmailJob} from './email.js';

const send=emailSender();
if(!send)throw Error('Configure RESEND_API_KEY and TRANSACTIONAL_EMAIL_FROM before starting the email worker.');
const origin=new URL(process.env.APP_ORIGIN??'http://localhost:3000');
if(process.env.NODE_ENV==='production'&&origin.protocol!=='https:')throw Error('Production email links require an HTTPS APP_ORIGIN.');
const pool=createPool();
let stopping=false;
process.on('SIGINT',()=>{stopping=true;});
process.on('SIGTERM',()=>{stopping=true;});
try{
  while(!stopping){
    try{if(!await runEmailJob(pool,send,{origin}))await delay(1500);}
    catch{console.error('Email worker could not poll the queue. Retrying.');await delay(3000);}
  }
}finally{await pool.end();}
