export async function getPublicServices() {
  const origin=process.env.API_ORIGIN ?? 'http://127.0.0.1:4000';
  try {
    const response=await fetch(new URL('/api/v1/services',origin),{cache:'no-store',signal:AbortSignal.timeout(2500)});
    if(response.ok)return (await response.json()).data;
  }catch {
    return null;
  }
  return null;
}
