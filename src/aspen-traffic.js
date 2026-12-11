import * as T from 'three';
import {arrivalState,trackKey} from './arrival-state.js';
import {privateRequest,sessionResult} from './aspen-session.js';
import {createAspenAircraft} from './aspen-aircraft.js';
import {airframeSpec,typeFromEquipment,verifiedPaint} from './aspen-airframes.js';
import {feedState,projectTrack,FRESH_FOR,AIRPORT_GEO} from './aspen-feed.js';
export {createAspenAircraft,airframeSpec} from './aspen-aircraft.js';

const MAX_BRIDGE=23,LOOKBACK=6,MAX_COAST=4;
const circularDelta=(a,b)=>((b-a+540)%360)-180;
const lerp=(a,b,t)=>a+(b-a)*t;
const saneObs=a=>a&&typeof a.id==='string'&&Number.isFinite(a.seen)&&Number.isFinite(a.lat)&&Number.isFinite(a.lon);
function sample(a){const [x,z]=projectTrack(a.lon,a.lat);return {...a,x,z};}

// The collector and the browser poll on separate clocks. Allow for transport
// delay plus most of one poll so that motion can be interpolated from reports.
// Change the delay gradually. Repeated copies of a report never extend it.
export function presentationDelay(age,previous,elapsed){
  const goal=T.MathUtils.clamp(age+6,LOOKBACK,22);
  if(!Number.isFinite(previous))return goal;
  const step=Math.max(0,elapsed)*.18;
  return T.MathUtils.clamp(goal,previous-step,previous+step);
}
// Expiry is evaluated against the wall clock, independent of presentation time.
export function observedPose(samples,epoch,delay=LOOKBACK){
  if(!samples.length)return null;
  const newest=samples.at(-1);
  if(epoch-newest.seen>FRESH_FOR||newest.seen-epoch>8)return null;
  const when=epoch-delay;
  let first=samples[0],next=null;
  for(const item of samples){if(item.seen<=when){first=item;continue;}next=item;break;}
  if(when<samples[0].seen)first=next=samples[0];
  if(next&&next!==first&&first.ground===next.ground&&next.seen-first.seen<=MAX_BRIDGE){
    const dt=next.seen-first.seen,dist=Math.hypot(next.x-first.x,next.z-first.z);
    if(dt>0&&dist<(first.ground?25:390)*dt+40){
      const u=T.MathUtils.clamp((when-first.seen)/dt,0,1);
      const blend=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?lerp(a,b,u):a;
      return {...first,x:lerp(first.x,next.x,u),z:lerp(first.z,next.z,u),altFt:blend(first.altFt,next.altFt),
        speed:blend(first.speed,next.speed),heading:Number.isFinite(first.heading)&&Number.isFinite(next.heading)?
        (first.heading+circularDelta(first.heading,next.heading)*u+360)%360:first.heading,
        mode:'interpolated'};
    }
  }
  const out={...first,mode:next&&first!==next?'held':'observed'};
  if(!next&&when>first.seen&&first.provider!=='track'){
    const lag=when-first.seen;out.mode='held';
    if(Number.isFinite(first.speed)&&first.speed>0&&Number.isFinite(first.heading)){
      const distance=Math.min(first.ground?55:1000,Math.min(lag,MAX_COAST)*first.speed*.514444);
      const rad=T.MathUtils.degToRad(first.heading);out.x+=Math.sin(rad)*distance;out.z-=Math.cos(rad)*distance;
      out.mode=lag<=MAX_COAST?'projected':'held';
    }
  }
  return out;
}
export function createAspenTraffic(scene,groundHeight,options={}){
  const group=new T.Group();group.name='Observed Aspen aircraft';scene.add(group);
  const items=new Map(),fetcher=options.fetch||globalThis.fetch.bind(globalThis);
  let ended=false,lastCheck=-1e12,nextRequest=0,nextWeather=0,loading=false,checkingWx=false,failed=false,wxFailure=false;
  let snapshot=null,metar=null,lastSuccess=null,generation=0;
  const controllers=new Set();
  let supplementalError=false,arrivalCheck=-Infinity,contactKey='';
  const api={aircraft:[],board:[],unlocated:[],arrivals:[],lastKnown:[],status:{state:'loading',observedAt:null,fetchedAt:null,message:'Connecting to Aspen tracker'},
    weather:null,weatherState:'loading',airportUpdated:null,group,update,dispose};
  function ingest(data,epoch){
    if(!data||!Number.isFinite(data.now)||!Array.isArray(data.traffic?.aircraft)||!Array.isArray(data.flights))throw Error('Invalid Aspen snapshot');
    if(snapshot&&data.now<snapshot.now)return;
    snapshot=data;arrivalCheck=-Infinity;lastSuccess=epoch;api.board=data.flights;api.airportUpdated=data.airportUpdated;const legs=new Map(data.flights.map(l=>[l.id,l]));
    const keyFor=a=>trackKey(a,legs);
    if(feedState(data,epoch).state==='live'){
      const returned=new Set(data.traffic.aircraft.filter(saneObs).map(keyFor));
      for(const [id,track] of items)if(!returned.has(id)){if(track.model)group.remove(track.model);items.delete(id);}
    }
    for(const a of data.traffic.aircraft){
      if(!saneObs(a)||epoch-a.seen>FRESH_FOR||a.seen-epoch>8)continue;
      const id=keyFor(a);let track=items.get(id);if(!track){track={samples:[],model:null,key:''};items.set(id,track);}
      const last=track.samples.at(-1);if(last&&last.seen>a.seen)continue;
      const observation=sample(a);
      if(last&&last.seen===a.seen)track.samples[track.samples.length-1]=observation;
      else {
        // A new leg, a gap or a surface/air transition is a hard cut. Do
        // not replay an old position in place of the first usable new one.
        if(last&&(a.provider!==last.provider||a.seen-last.seen>MAX_BRIDGE||a.ground!==last.ground||
          (!a.ground&&Number.isFinite(a.altFt)!==Number.isFinite(last.altFt))))track.samples.length=0;
        track.latency=epoch-a.seen;
        track.samples.push(observation);if(track.samples.length>8)track.samples.shift();
      }
      track.leg=legs.get(a.leg)||null;
    }
  }
  async function request(path,init={}){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),9500);controllers.add(ctrl);
    try{const r=await fetcher(path,{signal:ctrl.signal,credentials:'omit',cache:'no-store',redirect:'error',...init});
      if(!r.ok)throw Object.assign(Error('Source unavailable'),{status:r.status});return await r.json();}
    finally{clearTimeout(timer);controllers.delete(ctrl);}
  }
  async function poll(epoch){
    loading=true;const ticket=generation;
    try{
      let payload;
      const session=privateRequest();
      if(session){
        try{
          payload=await request('/api/aspen-owner',session);
          if(!payload?.source?.owner)throw Error('Missing private response');
          sessionResult(true);supplementalError=false;
        }catch(error){
          if(ended)return;
          if(error.status===403)sessionResult(false);
          supplementalError=true;payload=null;
        }
      }
      if(!payload)payload=await request('/api/aspen-snapshot');
      if(ended||ticket!==generation)return;
      ingest(payload,options.now?options.now():Date.now()/1000);failed=false;
    }catch{if(!ended)failed=true;}
    finally{loading=false;nextRequest=Math.max(epoch+8,options.now?options.now()+1:Date.now()/1000+1);}
  }
  async function weather(epoch){
    checkingWx=true;
    try{const data=await request('/api/aspen-weather');if(ended)return;
      const received=options.now?options.now():Date.now()/1000;
      if(data?.station!=='KASE'||!Number.isFinite(data.observedAt)||data.observedAt<=0||data.observedAt>received+300)throw Error('No valid KASE report');
      if(!metar||data.observedAt>=metar.observedAt)metar=data;
      wxFailure=false;
    }catch{if(!ended)wxFailure=true;}
    finally{checkingWx=false;nextWeather=epoch+60;}
  }
  function update(epoch=Date.now()/1000){
    if(ended||!Number.isFinite(epoch))return;
    const visible=typeof document==='undefined'||!document.hidden;
    if(!loading&&visible&&epoch>=nextRequest)poll(epoch);
    if(!checkingWx&&visible&&epoch>=nextWeather)weather(epoch);
    if(Math.abs(epoch-lastCheck)<1/40)return;
    lastCheck=epoch;api.aircraft.length=0;api.unlocated.length=0;
    api.status={...feedState(snapshot,epoch,failed),fetchedAt:lastSuccess,day:snapshot?.day||null,coverageNm:32,
      owner:!!snapshot?.source?.owner,supplementalError,backupFailed:snapshot?.source?.backupFailed,
      trackDelayed:snapshot?.source?.owner&&(!snapshot.source.trackSuccess||epoch-snapshot.source.trackSuccess>100)};
    api.weather=metar;
    if(!metar)api.weatherState=wxFailure?'offline':'loading';
    else if(epoch-metar.observedAt>7200||metar.observedAt-epoch>300)api.weatherState='stale';
    else api.weatherState=wxFailure||metar.cached?'cached':'live';
    for(const [id,track] of items){
      track.delay=presentationDelay(track.latency,track.delay,epoch-(track.previousTime??epoch));
      track.previousTime=epoch;
      const pose=observedPose(track.samples,epoch,track.delay),latest=track.samples.at(-1);
      if(!pose){if(track.model)group.remove(track.model);items.delete(id);continue;}
      const type=latest.type||typeFromEquipment(track.leg?.equipment?.value),operator=verifiedPaint(latest,track.leg),spec=airframeSpec(type);
      const key=spec.type+'|'+operator;
      // An airborne report without an altitude remains a board/radar observation.
      // A fabricated height would put unmeasured traffic against these real ridges.
      if((latest.ground!==true&&!Number.isFinite(latest.altFt))||(pose.ground!==true&&!Number.isFinite(pose.altFt))){
        if(track.model)track.model.visible=false;
        api.unlocated.push({id,callsign:latest.call||id.toUpperCase(),lat:latest.lat,lon:latest.lon,seen:latest.seen,type,source:'observed',leg:track.leg,provider:latest.provider});continue;
      }
      if(!track.model||track.key!==key){
        if(track.model)group.remove(track.model);
        track.model=createAspenAircraft(type,operator);track.key=key;group.add(track.model);
      }
      const model=track.model;model.visible=true;
      const terrain=groundHeight(pose.x,pose.z);
      const y=pose.ground===true?terrain:pose.altFt*.3048-AIRPORT_GEO.base;
      model.position.set(pose.x,y,pose.z);if(Number.isFinite(pose.heading))model.rotation.y=-T.MathUtils.degToRad(pose.heading);
      let pitch=0,bank=0;
      const prior=track.samples.at(-2);
      if(!pose.ground&&prior&&latest.seen>prior.seen&&latest.seen-prior.seen<MAX_BRIDGE){
        const dt=latest.seen-prior.seen,dist=Math.hypot(latest.x-prior.x,latest.z-prior.z);
        if(Number.isFinite(prior.altFt)&&Number.isFinite(latest.altFt)&&dist>35)pitch=T.MathUtils.clamp(Math.atan2((latest.altFt-prior.altFt)*.3048,dist),-.16,.19);
        if(Number.isFinite(prior.heading)&&Number.isFinite(latest.heading)&&Number.isFinite(latest.speed))
          bank=-T.MathUtils.clamp(Math.atan(T.MathUtils.degToRad(circularDelta(prior.heading,latest.heading))*latest.speed*.514444/(dt*9.81)),-.48,.48);
      }
      const gear=pose.ground===true?1:T.MathUtils.clamp((145-(y-terrain))/90,0,1);
      model.userData.animate(epoch,{ground:pose.ground,speed:pose.speed,gear,pitch,bank});
      const f=track.record??={};Object.assign(f,{id,callsign:latest.call||id.toUpperCase(),type,modelName:spec.name,
        spec,modelConfidence:spec.confidence,typeSource:latest.type?'ADS-B':type?'scheduled equipment':'unknown',operator,
        source:'observed',provider:latest.provider||'adsb.fi',position:model.position,heading:pose.heading,speed:pose.speed,altFt:pose.altFt,
        ground:pose.ground,seen:latest.seen,leg:track.leg,model,interpolation:pose.mode,presentationDelay:track.delay,lat:latest.lat,lon:latest.lon});
      api.aircraft.push(f);
    }
    const active=new Set();
    for(const list of [api.aircraft,api.unlocated])for(const a of list)if(a.leg)active.add(a.leg.id);
    const key=[...active].join('/');
    if(key!==contactKey||epoch-arrivalCheck>=.5){
      Object.assign(api,arrivalState(snapshot,epoch,active));
      contactKey=key;arrivalCheck=epoch;
    }
  }
  function dispose(){ended=true;generation++;for(const ctrl of controllers)ctrl.abort();group.removeFromParent();items.clear();api.aircraft.length=0;api.board=[];api.arrivals=[];api.lastKnown=[];}
  return api;
}
