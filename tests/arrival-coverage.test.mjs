import assert from 'node:assert/strict';
import test from 'node:test';
import {Group} from 'three';
import {publicSnapshot,feedState} from '../src/aspen-feed.js';
import {createAspenTraffic} from '../src/aspen-traffic.js';

const t=Date.parse('2026-12-11T21:32:00Z')/1000;
const leg={id:'2026-12-11_A_UA5771_DEN',day:'2026-12-11',direction:'A',other:'DEN',city:'Denver',
  number:'5771',carrier:'UA',scheduled:t+300,status:'Early',equipment:{value:'Embraer 175',source:'aerodatabox',seen:t-400}};
const flight={id:'a85d1b',leg:leg.id,lat:39.2845,lon:-106.9147,ground:false,call:'SKW5771',speed:155,heading:145,altFt:9300,seen:t-5,provider:'adsb.fi'};
function raw(now,planes,contacts=planes){
  return {now,day:leg.day,owner:true,traffic:{at:now,aircraft:planes,contacts},flights:[leg],
    feeds:{'adsb.fi':{success:now},swim:{success:now}},notes:'private'};
}
function harness(){
  let now=t,payload;
  const traffic=createAspenTraffic(new Group(),()=>70,{now:()=>now,fetch:async url=>({ok:true,
    json:async()=>url.endsWith('weather')?{station:'KASE',observedAt:now}:payload})});
  const poll=async data=>{
    now=data.now;payload=publicSnapshot(data,true);
    traffic.update(now);await new Promise(r=>setImmediate(r));traffic.update(now+=.05);
  };
  return {traffic,poll};
}

test('SKW5771 remains identifiable after ADS-B loss without inventing a position',async()=>{
  const {traffic,poll}=harness();
  try{
    await poll(raw(t,[flight]));
    const id=traffic.aircraft[0].id;
    const supplement={...flight,id:'tfm-SKW5771',provider:'track',seen:t+6};
    await poll(raw(t+20,[supplement]));
    assert.equal(traffic.aircraft.length,1);
    assert.equal(traffic.aircraft[0].id,id);
    assert.equal(traffic.aircraft[0].provider,'track');
    assert.equal(traffic.aircraft[0].type,'E75L');
    await poll(raw(t+60,[],[supplement]));
    assert.equal(traffic.aircraft.length,0);
    assert.equal(traffic.lastKnown.length,1);
    assert.equal(traffic.lastKnown[0].id,id);
    assert.equal(traffic.lastKnown[0].seen,t+6);
    assert.equal(traffic.lastKnown[0].callsign,'SKW5771');
    await poll(raw(t+80,[{...flight,seen:t+77}]));
    assert.equal(traffic.lastKnown.length,0);
    assert.equal(traffic.aircraft[0].id,id);
    await poll(raw(t+300,[],[supplement]));
    assert.equal(traffic.lastKnown.length,0);
    assert.equal(traffic.arrivals[0].call,'SKW5771');
    await poll({...raw(t+315,[],[supplement]),flights:[{...leg,status:'Arrived'}]});
    assert.equal(traffic.arrivals.length,0);
  }finally{traffic.dispose();}
});

test('new browser opened 25 minutes after signal loss sees the arrival and no phantom aircraft',async()=>{
  const {traffic,poll}=harness();
  try{
    await poll(raw(t,[],[{...flight,seen:t-1491}]));
    assert.equal(traffic.aircraft.length+traffic.lastKnown.length,0);
    assert.equal(traffic.arrivals[0].seen,t-1491);
    assert.equal(traffic.arrivals[0].leg.id,leg.id);
  }finally{traffic.dispose();}
});

test('supplement requires a private request and private response, and protects the public cache',()=>{
  const restricted={...flight,provider:'track',privateField:'secret'};
  const response=raw(t,[restricted]);
  for(const payload of [publicSnapshot(response),publicSnapshot({...response,owner:false},true)]){
    assert.equal(payload.traffic.aircraft.length,0);assert.equal(payload.traffic.contacts.length,0);
  }
  const data=publicSnapshot(response,true);
  assert.equal(data.traffic.aircraft[0].provider,'track');
  assert.doesNotMatch(JSON.stringify(data),/secret|notes/);
  response.feeds['adsb.fi'].failures=1;
  assert.equal(feedState(publicSnapshot(response,true),t).state,'live');
  assert.equal(feedState(publicSnapshot(response,true),t+46).state,'stale');
});

test('private snapshots cannot be cached or activated with a journal or arbitrary token',async t=>{
  const {default:endpoint}=await import('../api/aspen-owner.js');
  const secret='a'.repeat(64);
  let upstream=0;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(String(url),'https://ase-flight-tracker.vercel.app/api/airspace');
    assert.deepEqual(Object.keys(options.headers).sort(),['Accept','X-Aspen-View']);
    assert.equal(options.headers['X-Aspen-View'],secret);
    upstream++;
    return Response.json(raw(t0,[{...flight,provider:'track'}]));
  });
  const t0=flight.seen+5;
  const request=async(headers,method='POST')=>{
    const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(body){this.body=JSON.parse(body);}};
    await endpoint({headers,method,url:'/api/aspen-owner'},res);
    assert.match(res.headers['Cache-Control'],/no-store/);
    assert.equal(res.headers['Vercel-CDN-Cache-Control'],'no-store');
    assert.equal(JSON.stringify(res.body).includes(secret),false);
    return res;
  };
  const session={'x-aspen-session':'1'};
  assert.equal((await request(session,'GET')).statusCode,405);
  assert.equal((await request({})).statusCode,400);
  assert.equal((await request({...session,'x-edit-token':secret})).statusCode,403);
  assert.equal((await request({...session,'x-aspen-view':'bad'})).statusCode,403);
  assert.equal(upstream,0);
  const grant=await request({...session,'x-aspen-view':secret});
  assert.equal(grant.statusCode,200);
  assert.match(grant.headers['Set-Cookie'],/Secure; HttpOnly; SameSite=Strict/);
  const follow=await request({...session,cookie:grant.headers['Set-Cookie'].split(';')[0]});
  assert.equal(follow.body.traffic.aircraft[0].provider,'track');
  assert.equal(upstream,2);
});

test('elapsed wall time expires the private aircraft, then the marker even if the network stalls',async()=>{
  const {traffic,poll}=harness();
  try{
    await poll(raw(t,[{...flight,provider:'track'}]));
    traffic.update(t+45);
    assert.equal(traffic.aircraft.length,0);
    assert.equal(traffic.lastKnown.length,1);
    traffic.update(t+181);
    assert.equal(traffic.lastKnown.length,0);
    assert.equal(traffic.arrivals[0].call,flight.call);
    traffic.update(t+2700);
    assert.equal(traffic.arrivals.length,0);
  }finally{traffic.dispose();}
});

test('last-position camera shows valley context and never follows a stale model on tour',async()=>{
  const {flightOffset,nextShot}=await import('../src/airfield-cameras.js');
  const {traffic,poll}=harness();
  try{
    await poll(raw(t,[],[{...flight,seen:t-115}]));
    const pin=traffic.lastKnown[0];
    assert.ok(flightOffset(pin,.5).length()>150);
    assert.notEqual(nextShot([pin],null,0,null).id,pin.id);
  }finally{traffic.dispose();}
});

test('a selected arrival keeps its framing between slower reports, with no live marker or moving lights',async()=>{
  const {createLastFixPreview,wideMarker}=await import('../src/arrival-state.js');
  const {createMiniatureTracks}=await import('../src/miniature-map.js');
  const scene=new Group(),project=createMiniatureTracks(scene,()=>70,()=>0);
  const preview=createLastFixPreview(scene);
  const {traffic,poll}=harness();
  try{
    await poll(raw(t,[{...flight,provider:'track'}]));
    const [live]=project.update(traffic.aircraft);
    const materials=[];live.model.traverse(m=>{if(m.isMesh)materials.push(m.material);});
    await poll(raw(t+58,[],[flight]));
    project.update(traffic.aircraft);
    const pin=traffic.lastKnown[0];
    const marker={...pin,position:project.project(pin,pin.position.clone())};
    preview.update(live,marker,t+58);
    assert.equal(wideMarker(marker),false);
    assert.equal(traffic.aircraft.length,0);
    assert.equal(scene.children.length,1);
    const still=scene.children[0];
    assert.ok(still.position.distanceTo(marker.position)<.00001);
    still.traverse(m=>{if(m.isMesh){assert.equal(m.material.transparent,true);assert(!materials.includes(m.material));}if(m.isPoints)assert(!m.visible);});
    preview.update(marker,null,t+60);assert.equal(scene.children.length,0);
    const late={...marker,preview:false};preview.update(live,late,t+124);
    assert.equal(wideMarker(late),true);assert.equal(scene.children.length,0);
  }finally{traffic.dispose();}
});
