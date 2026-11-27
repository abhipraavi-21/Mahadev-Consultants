import {randomUUID} from 'node:crypto';
import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3';

export const maxReportBytes=8*1024*1024;
export function reportStorage(env=process.env,client) {
  if(!env.REPORTS_S3_BUCKET)return null;
  const endpoint=env.REPORTS_S3_ENDPOINT||undefined;
  if(endpoint&&new URL(endpoint).protocol!=='https:'&&env.NODE_ENV==='production'){
    throw Error('Production report storage requires an HTTPS endpoint.');
  }
  const s3=client??new S3Client({
    region:env.REPORTS_S3_REGION||env.AWS_REGION||'ap-south-1',
    endpoint,forcePathStyle:Boolean(endpoint),maxAttempts:2
  });
  const Bucket=env.REPORTS_S3_BUCKET;
  const send=command=>s3.send(command,{abortSignal:AbortSignal.timeout(10000)});
  return {
    async save(reportId,revision,bytes) {
      if(!bytes.length||bytes.length>maxReportBytes)throw Error('Report PDF exceeds the storage limit.');
      const key='private-reports/'+reportId+'/'+revision+'-'+randomUUID()+'.pdf';
      await send(new PutObjectCommand({Bucket,Key:key,Body:bytes,ContentType:'application/pdf',CacheControl:'private, no-store'}));
      return key;
    },
    async read(key) {
      const response=await send(new GetObjectCommand({Bucket,Key:key}));
      if(!response.Body)throw Error('Report object is missing.');
      const chunks=[];
      let size=0;
      for await(const chunk of response.Body) {
        size+=chunk.length;
        if(size>maxReportBytes)throw Error('Report object exceeds the storage limit.');
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    },
    async remove(key) {await send(new DeleteObjectCommand({Bucket,Key:key}));}
  };
}
