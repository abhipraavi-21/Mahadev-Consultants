import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {reportStorage,maxReportBytes} from '../server/report-storage.js';

test('private report storage writes and reads through the SDK, with no public ACL',async()=>{
  const calls=[];
  const payload=Buffer.from('%PDF-fixture');
  const storage=reportStorage({REPORTS_S3_BUCKET:'private-test'},{async send(command){
    calls.push(command);
    if(command.constructor.name==='GetObjectCommand')return {Body:Readable.from([payload])};
    return {};
  }});
  const key=await storage.save(12,3,payload);
  assert.match(key,/^private-reports\/12\/3-[a-f0-9-]+\.pdf$/);
  assert.equal(calls[0].input.CacheControl,'private, no-store');
  assert.equal(calls[0].input.ACL,undefined);
  assert.deepEqual(await storage.read(key),payload);
  await storage.remove(key);
  assert.equal(calls[2].input.Key,key);
  await assert.rejects(storage.save(12,3,Buffer.alloc(maxReportBytes+1)));
});
