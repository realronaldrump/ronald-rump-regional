import {Vector3} from 'three';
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
