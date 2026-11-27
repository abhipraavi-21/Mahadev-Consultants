import {createApp} from '../../../server/app.js';

export const config={api:{bodyParser:false,externalResolver:true}};

let app;
export default async function handle(req,res) {
  if(!process.env.DATABASE_URL&&process.env.DEMO_MODE!=='true'){
    res.setHeader('Cache-Control','no-store');
    res.status(503).json({error:'The deployment database is not configured.'});
    return;
  }
  try{
    app??=createApp();
    const express=await app;
    await new Promise((resolve,reject)=>{
      res.once('finish',resolve);
      res.once('close',resolve);
      try{express(req,res);}
      catch(error){reject(error);}
    });
  }catch{
    app=undefined;
    if(!res.headersSent){
      res.setHeader('Cache-Control','no-store');
      res.status(503).json({error:'The deployment API could not start.'});
    }
  }
}
