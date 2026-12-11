import {ASPEN_FEED,publicSnapshot} from '../src/aspen-feed.js';
export default async function aspenSnapshot(req,res){
  const json=(code,payload)=>{
    res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(payload));
  };
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return json(405,{error:'GET required'});}
  const url=new URL(req.url,'http://localhost');
  if(url.searchParams.size)return json(400,{error:'No query parameters accepted'});
  try{
    const upstream=await fetch(ASPEN_FEED,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!upstream.ok||!upstream.headers.get('Content-Type')?.includes('application/json'))throw Error('Collector unavailable');
    const snapshot=publicSnapshot(await upstream.json());
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=5, stale-while-revalidate=3');
    return json(200,snapshot);
  }catch{
    res.setHeader('Retry-After','8');return json(503,{error:'Aspen collector unavailable'});
  }
}
