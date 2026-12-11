import {MeshStandardMaterial,Vector3} from 'three';
import {AIRPORT_GEO,CONTACT_FOR,FRESH_FOR,LAST_FIX_FOR,isOpenArrival,projectTrack} from './aspen-feed.js';

// A transponder address and a supplemental track ID can describe the same
// flight. The scheduled-leg key keeps camera and radar selection through handoffs.
export const trackKey=(report,legs)=>legs.has(report.leg)?'flight-'+report.leg:report.id;

export function arrivalState(snapshot,epoch,active){
  const arrivals=[],lastKnown=[];
  if(!snapshot)return {arrivals,lastKnown};
  const contacts=new Map((snapshot.traffic.contacts||[]).map(c=>[c.leg,c]));
  for(const leg of snapshot.flights){
    if(!isOpenArrival(leg)||active.has(leg.id))continue;
    const c=contacts.get(leg.id);
    const age=c?epoch-c.seen:Infinity;
    const contacted=age>=-8&&age<=CONTACT_FOR;
    const estimate=leg.estimate;
    const eta=estimate&&epoch-estimate.seen<7200&&estimate.time>=epoch-300?estimate.time:null;
    const due=(eta??leg.scheduled)-epoch;
    if(!contacted&&(due>900||due< -900))continue;
    const call=contacted&&c.call||leg.carrier+leg.number;
    const item={leg,call,eta,seen:contacted?c.seen:null,provider:contacted?c.provider:null};
    arrivals.push(item);
    if(age<=FRESH_FOR||age>LAST_FIX_FOR||![c.lat,c.lon,c.altFt].every(Number.isFinite))continue;
    const [x,z]=projectTrack(c.lon,c.lat);
    // No aircraft mesh or synthetic motion at the last fix. Its map and scope
    // markers are separate from live traffic, audio and ground operations.
    lastKnown.push({...item,id:'flight-'+leg.id,callsign:call,source:'last',altFt:c.altFt,
      position:new Vector3(x,c.altFt*.3048-AIRPORT_GEO.base,z),physicalRange:Math.hypot(x,z)});
  }
  arrivals.sort((a,b)=>(b.seen||0)-(a.seen||0)||a.leg.scheduled-b.leg.scheduled);
  return {arrivals,lastKnown};
}

// One low-rate update can be a full minute after its predecessor. Keep the
// user's chosen framing across this interval. The frozen silhouette is only
// drawn in follow view and never participates in the traffic simulation.
export const wideMarker=a=>a?.source==='last'&&!a.preview;
export function createLastFixPreview(scene){
  const tint=new MeshStandardMaterial({color:0x87c6d9,emissive:0x2b546c,transparent:true,opacity:.43,roughness:.85});
  let still=null;
  return {update(previous,pin,epoch){
    const show=pin&&previous?.id===pin.id&&previous.seen===pin.seen&&epoch-pin.seen<=100;
    if(!show||!previous.preview&&still){still?.removeFromParent();still=null;}
    if(!show)return;
    if(!still&&previous.source==='observed'&&previous.model){
      still=previous.model.clone();
      still.name='Last reported position';
      still.position.copy(pin.position);
      still.rotation.y=previous.miniYaw;
      still.scale.setScalar(previous.miniScale);
      still.traverse(obj=>{
        if(obj.isMesh){obj.material=tint;obj.castShadow=false;obj.receiveShadow=false;}
        if(obj.isPoints||obj.isLight)obj.visible=false;
      });
      scene.add(still);
    }
    if(still)pin.preview=true;
  }};
}
