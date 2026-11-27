import {getPool} from '../server/db.js';
import {visibleServices} from '../server/public-data.js';
import {apiOrigin,embeddedApi} from './runtime-config.js';
export async function getPublicServices() {
  try {
    if(embeddedApi())return await visibleServices(getPool());
    const response=await fetch(new URL('/api/v1/services',apiOrigin()),{cache:'no-store',signal:AbortSignal.timeout(2500)});
    if(response.ok)return (await response.json()).data;
  }catch {
    return null;
  }
  return null;
}
