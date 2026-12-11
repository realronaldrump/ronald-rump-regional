// Public, read-only subset of the owner's Aspen collector. Never relay private
// notes, account information, stored feed diagnostics or request credentials.
export const ASPEN_FEED='https://ase-flight-tracker.vercel.app/api/snapshot';
export const FRESH_FOR=45;
export const AIRPORT_GEO={lon:-106.8695,lat:39.2225,mx:86190,my:111030,base:2300};
export function projectTrack(lon,lat){return [(lon-AIRPORT_GEO.lon)*AIRPORT_GEO.mx,(AIRPORT_GEO.lat-lat)*AIRPORT_GEO.my];}
const str=(v,n=64)=>typeof v==='string'?v.slice(0,n).replace(/[\u0000-\u001f]/g,' ').trim():'';
const num=(v,min=-Infinity,max=Infinity)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
function evidence(raw,key) {
  const sources=['airport','aerodatabox','adsb.fi','timetable','swim','dot'];
  if(!raw||!sources.includes(raw.source))return null;
  const value=key==='time'?num(raw.time,0):str(raw.value,60);
  return value?{[key]:value,source:raw.source,seen:num(raw.seen,0)}:null;
}
export function publicSnapshot(raw){
  if(!raw||num(raw.now,0)===null||!raw.traffic||!Array.isArray(raw.traffic.aircraft)||!Array.isArray(raw.flights))throw Error('Invalid collector response');
  const tracks=new Map();
  for(const item of raw.traffic.aircraft.slice(0,350)){
    const id=str(item?.id,20),lon=num(item?.lon,-180,180),lat=num(item?.lat,-90,90),seen=num(item?.seen,1,raw.now+7);
    if(!id||!/^[~A-Za-z0-9_-]{1,20}$/.test(id)||lon===null||lat===null||seen===null||Math.hypot(...projectTrack(lon,lat))>33.5*1852)continue;
    if(tracks.has(id)&&tracks.get(id).seen>=seen)continue;
    const hd=num(item.heading,0,360);
    tracks.set(id,{id,lon,lat,seen,call:str(item.call,16),type:str(item.type,7).toUpperCase(),leg:str(item.leg,110)||null,
      altFt:num(item.altFt,-1300,80000),ground:typeof item.ground==='boolean'?item.ground:null,speed:num(item.speed,0,1600),heading:hd===null?null:hd%360});
  }
  const flights=[];
  for(const l of raw.flights.slice(0,400)){
    if(!l||!['A','D'].includes(l.direction)||!l.id||num(l.scheduled,0)===null)continue;
    flights.push({id:str(l.id,110),day:str(l.day,10),direction:l.direction,carrier:str(l.carrier,4),number:str(String(l.number??''),10),
      other:str(l.other,6),city:str(l.city,80),scheduled:l.scheduled,status:str(l.status,44)||'Scheduled',
      statusSeen:num(l.statusSeen,0),equipment:evidence(l.equipment,'value'),gate:evidence(l.gate,'time'),
      boardTime:evidence(l.boardTime,'time'),runway:evidence(l.runway,'time'),estimate:evidence(l.estimate,'time')});
  }
  const feed=raw.feeds?.['adsb.fi'];
  return {now:raw.now,day:str(raw.day,10),traffic:{at:num(raw.traffic.at,1),aircraft:[...tracks.values()]},flights,
    airportUpdated:num(raw.airportUpdated,1),source:{name:'adsb.fi via Aspen Flight Tracker',success:num(feed?.success,1),failed:!!feed?.failures}};
}
export function feedState(snapshot,epoch,failed=false){
  const observedAt=snapshot?.traffic?.at??null;
  const age=observedAt===null?Infinity:epoch-observedAt;
  if(failed)return {state:'offline',observedAt,message:'Traffic feed offline'};
  if(!snapshot)return {state:'loading',observedAt:null,message:'Connecting to Aspen tracker'};
  if(observedAt===null||age>FRESH_FOR||age< -8||snapshot.source?.failed)return {state:'stale',observedAt,message:'Awaiting fresh ADS-B'};
  return {state:'live',observedAt,message:snapshot.traffic.aircraft.some(a=>epoch-a.seen<=FRESH_FOR)?'Live ADS-B':'No current ADS-B reports'};
}
