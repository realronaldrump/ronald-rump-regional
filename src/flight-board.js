import {icon} from './interface.js';
import {positionSource} from './aspen-feed.js';

const sections=[
  ['arrivals','Arrivals','plane'],
  ['departures','Departures','plane'],
  ['ground','On the ground','terminal'],
  ['nearby','Other nearby','scope'],
  ['simulated','Simulated','film'],
  ['diverted','Diverted','plane'],
  ['canceled','Canceled','close'],
  ['unconfirmed','Unconfirmed','clock'],
  ['arrived','Arrived today','plane'],
  ['departed','Departed today','plane']
];
const historyKeys=new Set(['arrived','departed','unconfirmed']);
const activeKeys=new Set(['arrivals','departures']);
const clock=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',hour:'numeric',minute:'2-digit',hour12:true});
const time=t=>t?clock.format(t*1000).replace(/\s/g,'\u00a0'):'';
const statusOf=l=>(l.status||'Scheduled').trim().toLowerCase();
const actual=l=>l.gate?.time??l.boardTime?.time??l.runway?.time;
function estimate(l,epoch){
  const e=l.estimate;
  return e?.time&&epoch-e.seen<=7200&&e.time!==l.scheduled?e.time:null;
}
function due(l,epoch){return actual(l)??estimate(l,epoch)??l.scheduled;}
function category({leg,track,waiting},epoch){
  if(track?.source==='simulated')return 'simulated';
  if(!leg)return track.ground?'ground':'nearby';
  const arrival=leg.direction==='A',status=statusOf(leg);
  if(status==='cancelled'||status==='canceled')return 'canceled';
  if(status==='diverted')return 'diverted';
  // Keep a detected takeoff selectable in Departures until it leaves coverage.
  if(!track&&!waiting){
    if(actual(leg)||['arrived','at gate','landed','departed'].includes(status))return arrival?'arrived':'departed';
    if(due(leg,epoch)<epoch-2700)return 'unconfirmed';
  }
  return arrival?'arrivals':'departures';
}
const priority=row=>row.track?(row.track.source==='last'||row.unlocated?1:0):row.waiting?.seen?2:3;

export function groupFlights(feed,records,epoch){
  const groups=Object.fromEntries(sections.map(([id])=>[id,[]]));
  const legs=new Map(feed.board.map(leg=>[leg.id,{leg}]));
  for(const waiting of feed.arrivals){
    const row=legs.get(waiting.leg.id);
    if(row)row.waiting=waiting;
  }
  function addTrack(track,unlocated=false){
    const row=track.source!=='simulated'&&legs.get(track.leg?.id);
    if(row){
      if(!row.track)Object.assign(row,{track,unlocated});
      return;
    }
    const single={track,unlocated};
    groups[category(single,epoch)].push(single);
  }
  records.forEach(a=>addTrack(a));
  feed.unlocated.forEach(a=>addTrack(a,true));
  for(const row of legs.values())groups[category(row,epoch)].push(row);
  for(const [id,rows] of Object.entries(groups)){
    if(['ground','nearby','simulated'].includes(id)){
      // An alphabetical list stays still as non-airport tracks cross one another.
      rows.sort((a,b)=>(a.track.callsign||a.track.id).localeCompare(b.track.callsign||b.track.id));
    }else{
      const direction=historyKeys.has(id)?-1:1;
      rows.sort((a,b)=>priority(a)-priority(b)||direction*(due(a.leg,epoch)-due(b.leg,epoch))||a.leg.id.localeCompare(b.leg.id));
    }
  }
  return groups;
}

export function describeFlight(row,epoch){
  const {track:a,leg:l,waiting,unlocated}=row;
  const simulated=a?.source==='simulated',last=a?.source==='last';
  const target=a&&!unlocated?a.id:null;
  let source=simulated?'Sim':last?'Last fix':a?positionSource(a):'';
  const call=a?.callsign||waiting?.call;
  if(!l){
    const model=a.modelName&&a.modelName!=='Unidentified aircraft'?a.modelName:a.type||'Type unknown';
    const detail=unlocated?'Altitude unavailable':simulated?a.phase:[a.type,model!==a.type?model:''].filter(Boolean).join(' · ');
    const value=simulated?a.type:a.ground?'On ground':Number.isFinite(a.altFt)?Math.round(a.altFt).toLocaleString('en-US')+' ft':'';
    return {title:call||a.id,detail,time:value,source,target};
  }
  const group=category(row,epoch);
  const id=l.carrier+l.number;
  const city=l.city&&l.city!==l.other?l.city+' ('+l.other+')':l.other;
  const title=call&&call!==id?call+' · '+id:id;
  const route=(l.direction==='A'?'From ':'To ')+city;
  const changed=group==='canceled'||group==='diverted';
  const delayed=statusOf(l)==='delayed';
  const state=delayed?'Delayed':l.status||'Scheduled';
  const est=estimate(l,epoch);
  let when=est&&!changed?'Est. '+time(est):time(l.scheduled);
  if(actual(l)&&!changed)when=(l.gate?'Gate ':l.boardTime?'Reported ':'Runway ')+time(actual(l));
  let detail=route;
  if(last||waiting?.seen&&!a){
    detail=route+' · Last report '+time(last?a.seen:waiting.seen);
    if(!last)source=delayed?'Delayed · No position':'No position';
  }else if(unlocated)detail=route+' · Altitude unavailable';
  else if(a)detail=route+(delayed?' · Delayed':a.ground?' · On ground':'');
  else if(!historyKeys.has(group)&&!changed)source=state;
  if(!a&&group==='unconfirmed')source='No update';
  return {title,detail,time:when,source,target,delayed,last:last||!!waiting?.seen&&!a};
}

function node(tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  return el;
}
function disclosure(label,open,symbol){
  const group=node('details','flight-group'),summary=node('summary'),name=node('span','group-title',label),count=node('span','group-count');
  if(symbol){const glyph=node('i','group-icon');glyph.innerHTML=icon(symbol,16);summary.append(glyph);}
  summary.append(name,count);
  group.open=open;group.append(summary);
  return {group,name,count};
}
function flightRow(data,onFollow){
  const {title,detail,time,source,target,delayed,last}=data;
  const el=node(target?'button':'div','board-flight'+(target?' selectable':'')+(last?' last-fix':'')+(delayed?' is-delayed':''));
  if(target){
    el.type='button';el.dataset.track=target;
    el.onclick=()=>onFollow(target);
    el.setAttribute('aria-label',[last?'Show last position of':'Follow',title,detail,time,source].filter(Boolean).join(' '));
  }
  const info=node('span','board-route'),meta=node('span','board-meta');
  info.append(node('strong','',title),node('small','',detail));
  meta.append(node('span','board-time',time),node('small','board-source',source));
  el.append(info,meta);
  return el;
}

export function createFlightBoard(pane,onFollow){
  // Keep disclosure nodes mounted, including during a feed handoff. Only a
  // group whose displayed contents changed needs to replace any rows.
  const views=sections.map(([id,label,symbol])=>{
    const v=disclosure(label,!historyKeys.has(id),symbol);
    v.group.dataset.group=id;
    v.group.hidden=true;
    const rows=node('div','group-rows');
    v.group.append(rows);
    let more;
    if(activeKeys.has(id)){
      more=disclosure('',false);
      more.group.className='flight-more';
      more.rows=node('div','group-rows');
      more.group.append(more.rows);v.group.append(more.group);
    }
    pane.append(v.group);
    return {...v,id,rows,more};
  });
  const empty=node('div','flight-empty');
  pane.append(empty);
  return (feed,records,epoch)=>{
    const groups=groupFlights(feed,records,epoch);
    let total=0;
    const focus=pane.contains(document.activeElement)?document.activeElement.dataset.track:null;
    for(const v of views){
      const entries=groups[v.id];
      const count=entries.length;
      total+=count;
      const split=v.more?Math.min(count,Math.max(2,entries.filter(e=>priority(e)<3).length)):count;
      const data=entries.map(row=>describeFlight(row,epoch));
      const key=JSON.stringify([split,data]);
      if(key===v.key)continue;
      v.key=key;
      v.group.hidden=!count&&!v.more;
      v.count.textContent=String(count);
      const make=d=>flightRow(d,onFollow);
      v.rows.replaceChildren(...data.slice(0,split).map(make));
      if(!count&&v.more)v.rows.append(node('div','flight-empty','No upcoming '+v.id+'.'));
      if(v.more){
        v.more.group.hidden=count<=split;
        const remaining=count-split;
        v.more.name.textContent=remaining+' more '+(remaining===1?v.id.slice(0,-1):v.id);
        v.more.rows.replaceChildren(...data.slice(split).map(make));
      }
    }
    empty.hidden=total>0||feed.status.state==='live';
    if(!empty.hidden)empty.textContent=feed.status.message;
    if(focus&&!pane.contains(document.activeElement)){
      const next=[...pane.querySelectorAll('[data-track]')].find(el=>el.dataset.track===focus);
      next?.focus({preventScroll:true});
    }
  };
}
