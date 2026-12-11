// Both official feeds carry KASE observations. Their timestamps are in UTC;
// source and observation time travel with the value through both cache layers.
const METAR_URL='https://aviationweather.gov/api/data/metar?ids=KASE&format=json';
const MIRROR_URL='https://tgftp.nws.noaa.gov/data/observations/metar/stations/KASE.TXT';
const CACHE_MS=60000;
const FRESH_SECONDS=7200;
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const text=(v,n)=>typeof v==='string'?v.slice(0,n).trim():null;
const fahrenheit=c=>num(c,-80,60)===null?null:Math.round(c*9/5+32);
function receiptTime(report){
  const received=Date.parse(report.receiptTime);
  return Number.isFinite(received)?received:0;
}
export function stationReport(rows){
  if(!Array.isArray(rows))return null;
  const obs=rows.filter(v=>v?.icaoId==='KASE'&&num(v.obsTime,1,4102444800)).sort((a,b)=>b.obsTime-a.obsTime||receiptTime(b)-receiptTime(a))[0];
  if(!obs)return null;
  const visibility=typeof obs.visib==='number'?String(obs.visib):text(obs.visib,9);
  return {station:'KASE',observedAt:obs.obsTime,temperatureF:fahrenheit(obs.temp),
    windDirDeg:num(obs.wdir,0,360),windVariable:obs.wdir==='VRB',windKt:num(obs.wspd,0,250),
    gustKt:num(obs.wgst,0,320),visibilitySM:visibility&&/^\d+(?:\.\d+)?\+?$/.test(visibility)?visibility:null,
    cover:text(obs.cover,8),flightCategory:text(obs.fltCat,8),raw:text(obs.rawOb,400),source:'NOAA Aviation Weather Center'};
}
function mirrorTime(header,dd,hh,mm){
  const date=/^(\d{4})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})$/.exec(header);
  if(!date||dd<1||dd>31||hh>23||mm>59)return null;
  const [,y,m,d,h,n]=date.map(Number);
  const reference=new Date(Date.UTC(y,m-1,d,h,n));
  if(reference.getUTCFullYear()!==y||reference.getUTCMonth()!==m-1||reference.getUTCDate()!==d||h>23||n>59)return null;
  const candidates=[-1,0,1].map(offset=>new Date(Date.UTC(y,m-1+offset,dd,hh,mm)))
    .filter(v=>v.getUTCDate()===dd&&Math.abs(v-reference)<48*3600000)
    .sort((a,b)=>Math.abs(a-reference)-Math.abs(b-reference));
  return candidates.length?candidates[0].getTime()/1000:null;
}
export function stationMirror(body){
  if(typeof body!=='string')return null;
  const [header,line]=body.trim().split(/\r?\n/);
  const raw=line?.trim().replace(/=$/,''),stamp=/^(?:(?:METAR|SPECI)\s+)?(?:COR\s+)?KASE\s+(\d{2})(\d{2})(\d{2})Z\b/.exec(raw||'');
  if(!stamp)return null;
  const observedAt=mirrorTime(header.trim(),+stamp[1],+stamp[2],+stamp[3]);if(!observedAt)return null;
  const [main,remarks='']=raw.split(/\sRMK\s/);
  const precise=/(?:^|\s)T([01])(\d{3})(?:[01]\d{3}|\/{4})?(?=\s|$)/.exec(remarks);
  const coarse=/(?:^|\s)(M?\d{2})\/(?:M?\d{2}|\/\/)?(?=\s|$)/.exec(main);
  const c=precise?(precise[1]==='1'?-1:1)*Number(precise[2])*.1:coarse?Number(coarse[1].replace('M','-')):null;
  const wind=/\b(VRB|\d{3})(\d{2,3})(?:G(\d{2,3}))?KT\b/.exec(main);
  const vis=/(?:^|\s)((?:\d+ )?[PM]?\d+(?:\/\d+)?)SM\b/.exec(main);
  const layers=[...main.matchAll(/\b(CLR|SKC|FEW|SCT|BKN|OVC|VV)(?:\d{3}|\/\/\/)?(?:CB|TCU)?\b/g)];
  return {station:'KASE',observedAt,temperatureF:fahrenheit(c),
    windDirDeg:wind&&wind[1]!=='VRB'?num(+wind[1],0,360):null,windVariable:wind?.[1]==='VRB',
    windKt:wind?num(+wind[2],0,250):null,gustKt:wind?.[3]?num(+wind[3],0,320):null,
    visibilitySM:vis?.[1]??null,cover:layers.at(-1)?.[1]??null,flightCategory:null,raw:raw.slice(0,400),source:'NOAA/NWS station METAR mirror'};
}
export function createWeatherReader(fetcher=fetch,now=Date.now){
  let cached=null,validUntil=0,pending=null;
  async function refresh(){
    let best=null;
    for(const source of [
      {url:METAR_URL,accept:'application/json',parse:async r=>stationReport(await r.json())},
      {url:MIRROR_URL,accept:'text/plain',parse:async r=>stationMirror(await r.text())}
    ]){
      try{
        const response=await fetcher(source.url,{redirect:'error',headers:{Accept:source.accept,'User-Agent':'Aspen airport diorama (https://ronald-rump-regional.vercel.app)'},signal:AbortSignal.timeout(3000)});
        if(!response.ok)continue;
        const candidate=await source.parse(response),epoch=now()/1000;
        if(!candidate||candidate.observedAt>epoch+300)continue;
        if(!best||candidate.observedAt>best.observedAt||(candidate.observedAt===best.observedAt&&best.temperatureF===null))best=candidate;
        if(best.temperatureF!==null&&epoch-best.observedAt<=FRESH_SECONDS&&(!cached||best.observedAt>=cached.observedAt))break;
      }catch{/* An unavailable source leaves the alternate official feed eligible. */}
    }
    if(best&&(!cached||best.observedAt>=cached.observedAt)){
      cached={...best,cached:false};
    }else if(cached){
      cached={...cached,cached:true};
    }else{
      throw Error('KASE station observations unavailable');
    }
    validUntil=now()+(cached.cached?30000:CACHE_MS);
    return cached;
  }
  return {async read(){
    if(cached&&now()<validUntil)return cached;
    if(!pending)pending=refresh().finally(()=>{pending=null;});
    return pending;
  },remaining(){return Math.max(0,Math.floor((validUntil-now())/1000));}};
}
const station=createWeatherReader();
export default async function aspenWeather(req,res){
  const send=(code,body)=>{res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(body));};
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return send(405,{error:'GET required'});}
  if(new URL(req.url,'http://localhost').searchParams.size)return send(400,{error:'No query parameters accepted'});
  try{const report=await station.read();res.setHeader('Cache-Control','public, max-age=0, must-revalidate');res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage='+station.remaining());return send(200,report);}
  catch{return send(503,{error:'KASE station observations unavailable'});}
}
