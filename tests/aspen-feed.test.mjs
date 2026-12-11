import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene,Vector3,Box3} from 'three';
import {publicSnapshot,feedState} from '../src/aspen-feed.js';
import {createAspenTraffic,observedPose,createAspenAircraft} from '../src/aspen-traffic.js';
import {stationReport} from '../api/aspen-weather.js';

const observation={id:'a1274d',lat:39.22,lon:-106.869,seen:1000,type:'CRJ7',call:'SKW5555',ground:false,altFt:10200,speed:180,heading:0,leg:null};
const raw={now:1000,day:'2026-12-07',traffic:{at:1000,aircraft:[observation]},flights:[],feeds:{'adsb.fi':{success:1000}},notes:'private'};
test('Aspen proxy returns allowlisted public fields and retains a fresh empty report',()=>{
 const d=publicSnapshot({...raw,traffic:{at:1000,aircraft:[{...observation,notes:'never forward'}, {...observation,id:'far',lon:-90}, {...observation,id:'invalid',seen:null}]}});
 assert.equal(d.traffic.aircraft.length,1);assert.equal(JSON.stringify(d).includes('notes'),false);
 assert.equal(feedState(d,1002).state,'live');assert.equal(feedState(d,1049).state,'stale');assert.equal(feedState(d,1002,true).state,'offline');
 const empty=publicSnapshot({...raw,traffic:{at:1000,aircraft:[]}});assert.equal(feedState(empty,1001).message,'No current ADS-B reports');
});
test('interpolation handles north crossing, bounds forward projection and expires',()=>{
 const a={...observation,x:0,z:100,heading:359},b={...observation,x:60,z:80,heading:1,seen:1008};
 const mid=observedPose([a,b],1010);assert.equal(mid.mode,'interpolated');assert.equal(mid.x,30);assert.equal(mid.heading,0);
 const capped=observedPose([b],1032),older=observedPose([b],1040);assert.equal(capped.mode,'held');assert.equal(capped.z,older.z);
 assert.equal(observedPose([b],1054),null);
});
test('observed meshes use the mapped elevation and never invent airborne altitude',async()=>{
 let now=1000,payload=publicSnapshot({...raw,traffic:{at:1000,aircraft:[{...observation,ground:true,altFt:null},{...observation,id:'unknown-alt',ground:false,altFt:null}]}});
 const scene=new Scene();const traffic=createAspenTraffic(scene,()=>83.3,{now:()=>now,fetch:async url=>({ok:true,json:async()=>url.includes('weather')?{station:'KASE',observedAt:1000,temperatureF:18}:payload})});
 traffic.update(now);await new Promise(r=>setImmediate(r));traffic.update(now+=.05);
 assert.equal(traffic.status.state,'live');assert.equal(traffic.aircraft.length,1);assert.equal(traffic.aircraft[0].position.y,83.3);
 assert.equal(traffic.aircraft[0].type,'CRJ7');assert.equal(traffic.unlocated.length,1);assert.equal(traffic.weather.temperatureF,18);
 now=1090;traffic.update(now);assert.equal(traffic.aircraft.length,0);traffic.dispose();assert.equal(scene.children.length,0);
});
test('KASE weather preserves absent readings and US units',()=>{
 const v=stationReport([{icaoId:'KASE',obsTime:1000,temp:-8.3,wdir:'VRB',wspd:0,visib:'10+',cover:'CLR'}]);
 assert.equal(v.temperatureF,17);assert.equal(v.windVariable,true);assert.equal(v.windDirDeg,null);assert.equal(v.windKt,0);assert.equal(v.gustKt,null);
});
test('a KASE correction with the same observation time supersedes its earlier issue',()=>{
 const original={icaoId:'KASE',obsTime:1796619180,temp:-9,receiptTime:'2026-12-07T04:55:00Z'};
 const corrected={...original,temp:-9.4,receiptTime:'2026-12-07T04:56:33Z',rawOb:'KASE 070453Z ... T10941122'};
 for(const rows of [[original,corrected],[corrected,original]]){
   const wx=stationReport([...rows,{...corrected,icaoId:'KDEN',temp:20,obsTime:1796619500}]);
   assert.equal(wx.observedAt,1796619180);assert.equal(wx.temperatureF,15);
 }
 assert.equal(stationReport([{...original,temp:null}]).temperatureF,null);
 assert.equal(stationReport([{...original,temp:0}]).temperatureF,32);
});
test('KASE weather polling accepts corrections, rejects future and older reports, and expires cached conditions',async()=>{
 let now=10000,wx={station:'KASE',observedAt:9900,temperatureF:16};
 const traffic=createAspenTraffic(new Scene(),()=>0,{now:()=>now,fetch:async url=>({ok:true,json:async()=>url.endsWith('weather')?wx:publicSnapshot({...raw,now,traffic:{at:now,aircraft:[]}})})});
 async function poll(){traffic.update(now);await new Promise(resolve=>setImmediate(resolve));traffic.update(now+=.05);}
 try{
   await poll();assert.equal(traffic.weatherState,'live');assert.equal(traffic.weather.temperatureF,16);
   now+=61;wx={...wx,temperatureF:15};await poll();assert.equal(traffic.weather.temperatureF,15);
   now+=61;wx={...wx,observedAt:9700,temperatureF:18};await poll();assert.equal(traffic.weather.observedAt,9900);
   now+=61;wx={...wx,observedAt:now+7200};await poll();assert.equal(traffic.weather.observedAt,9900);assert.equal(traffic.weatherState,'cached');
   now=18000;wx={...wx,observedAt:9900,temperatureF:15};await poll();assert.equal(traffic.weatherState,'stale');
 }finally{traffic.dispose();}
});
test('aircraft classes retain different geometry, moving props and rotor assemblies',()=>{
 for(const [type,part] of [['AS50','main rotor'],['B350','propeller'],['CRJ7','undercarriage'],['E75L','undercarriage'],['PC12','propeller'],['C172','propeller']]){
   const model=createAspenAircraft(type);model.userData.animate(1,{ground:true,speed:12});assert.ok(model.getObjectByName(part));
   const b=new Box3().setFromObject(model),s=b.getSize(new Vector3());assert.ok(s.x>7&&s.z>7&&s.y>2);
 }
 assert.equal(createAspenAircraft('ZZZZ').userData.modelConfidence,'unknown');
});
