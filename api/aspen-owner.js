import {ASPEN_FEED,publicSnapshot} from '../src/aspen-feed.js';

const capability=/^[a-f0-9]{64}$/;
const cookie='__Host-aspen-view';
export default async function ownerSnapshot(req,res){
  const reply=(status,body)=>{
    res.statusCode=status;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.end(JSON.stringify(body));
  };
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Vercel-CDN-Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405,{error:'POST required'});}
  if(new URL(req.url,'https://localhost').search||req.headers['x-aspen-session']!=='1')return reply(400,{error:'Invalid request'});
  const activate=req.headers['x-aspen-view'];
  const remembered=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
  const key=activate??remembered;
  if(typeof key!=='string'||!capability.test(key))return reply(403,{error:'Private view unavailable'});
  try{
    const upstream=await fetch(new URL('airspace',ASPEN_FEED),{headers:{Accept:'application/json','X-Aspen-View':key},
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(7000)});
    if(upstream.status===403)return reply(403,{error:'Private view unavailable'});
    if(!upstream.ok||!upstream.headers.get('content-type')?.includes('application/json'))throw Error();
    const data=publicSnapshot(await upstream.json(),true);
    if(!data.source.owner)throw Error();
    if(activate)res.setHeader('Set-Cookie',cookie+'='+key+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000');
    return reply(200,data);
  }catch{return reply(503,{error:'Position feed unavailable'});}
}
