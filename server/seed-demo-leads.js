import {createHash} from 'node:crypto';
import {createPool} from './db.js';

const databaseUrl=new URL(process.env.DATABASE_URL??'');
const localHosts=new Set(['localhost','127.0.0.1','[::1]']);
if(process.env.NODE_ENV==='production'||databaseUrl.protocol!=='mysql:'||!localHosts.has(databaseUrl.hostname)||databaseUrl.pathname.length<2){
  throw Error('Demo leads require a local, non-production MySQL database.');
}

const examples=[
  ['Aarav Joshi','Nashik','Birth Date Analysis','numerology','New Lead','Explore birth-date numbers and book a consultation.',null,null],
  ['Isha Kulkarni','Pune','Cosmic bracelet guidance','bracelet','New Lead','Compare bracelet options and sizes.',299,null],
  ['Vihaan Deshmukh','Nashik','Name Correction','name','New Lead','Request a review of two name spellings.',7399,null],
  ['Anaya Patil','Mumbai','Residential Vaastu','consultation','Contacted','Discuss a consultation for a new apartment.',null,2],
  ['Rohan Shah','Pune','Brand Name Numerology','consultation','Interested','Review name options for a new business.',41999,3],
  ['Meera Jadhav','Nashik','Lifetime Gemstone Report','report','Follow-up Required','Check whether the client wants to proceed with a report.',23999,0],
  ['Nikhil More','Nashik','Business Growth Numerology','enquiry','Follow-up Required','Follow up on the consultation scope.',10999,-1],
  ['Tara Kulkarni','Mumbai','Visiting Card Design','consultation','Payment Pending','Illustrative lead awaiting a quotation decision.',14999,null]
];

const pool=createPool();
const lockName=createHash('sha256').update('mahadevv-demo-leads:'+databaseUrl.pathname).digest('hex');
try{
  const db=await pool.getConnection();
  try{
    const [[{acquired}]]=await db.execute('SELECT GET_LOCK(?,5) AS acquired',[lockName]);
    if(acquired!==1)throw Error('Another demo seed is running.');
    try{
      await db.beginTransaction();
      let added=0;
      for(const [index,[name,city,subject,source,stage,need,rupees,offset]] of examples.entries()){
        const email='mahadevv-demo-lead-'+(index+1)+'@example.test';
        const displayName='Demo · '+name;
        const [[existing]]=await db.execute('SELECT id FROM leads WHERE email=? AND name=? LIMIT 1',[email,displayName]);
        if(existing)continue;
        const [lead]=await db.execute('INSERT INTO leads (name,email,mobile,subject,source,status,message) VALUES (?,?,?,?,?,?,?)',
          [displayName,email,'0000000000',subject,source,stage,'Fictional client demonstration record.']);
        await db.execute(`INSERT INTO lead_details (lead_id,city,client_need,project_value_paise,follow_up_on)
          VALUES (?,?,?,?,IF(? IS NULL,NULL,DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE)+INTERVAL ? DAY))`,
          [lead.insertId,city,need,rupees===null?null:rupees*100,offset,offset]);
        added++;
      }
      await db.commit();
      console.log('Added '+added+' of '+examples.length+' demo leads.');
    }catch(error){await db.rollback();throw error;}
    finally{await db.execute('SELECT RELEASE_LOCK(?)',[lockName]);}
  }finally{db.release();}
}finally{await pool.end();}
