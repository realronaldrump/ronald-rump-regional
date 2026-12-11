import assert from 'node:assert/strict';
import test from 'node:test';
import {stationMirror,createWeatherReader} from '../api/aspen-weather.js';

const mirror='2026/12/07 04:53\nKASE 070453Z AUTO 20004KT 10SM FEW110 M09/M12 A3024 RMK AO2 SLP265 T10941122\n';
const time=Date.UTC(2026,11,7,4,53)/1000;
test('NWS station mirror uses the observation date and precise signed tenths',()=>{
 const obs=stationMirror(mirror);
 assert.equal(obs.observedAt,time);assert.equal(obs.temperatureF,15);assert.equal(obs.windDirDeg,200);
 assert.equal(obs.windKt,4);assert.equal(obs.visibilitySM,'10');assert.equal(obs.cover,'FEW');
 assert.equal(obs.source,'NOAA/NWS station METAR mirror');
 const previous=stationMirror('2027/01/01 00:03\nSPECI KASE 312358Z AUTO VRB06G18KT 1 1/2SM OVC005 M01/M02 A3000');
 assert.equal(previous.observedAt,Date.UTC(2026,11,31,23,58)/1000);assert.equal(previous.temperatureF,30);
 assert.equal(previous.windVariable,true);assert.equal(previous.gustKt,18);assert.equal(previous.visibilitySM,'1 1/2');
 const next=stationMirror('2026/12/31 23:59\nKASE 010001Z 00000KT 10SM CLR 00/ A3000');
 assert.equal(next.observedAt,Date.UTC(2027,0,1,0,1)/1000);assert.equal(next.temperatureF,32);
 assert.equal(stationMirror(mirror.replace('KASE','KDEN')),null);
 assert.equal(stationMirror(mirror.replace('070453Z','310453Z')),null);
 assert.equal(stationMirror(mirror.replace('T10941122','').replace('M09/M12','')).temperatureF,null);
});
test('primary failure falls back once for concurrent callers, and dual failure retains a timestamped report',async()=>{
 let now=time*1000+120000,up=true,calls=0;
 const read=createWeatherReader(async url=>{
   calls++;if(!up||url.includes('aviationweather'))throw Error('unavailable');
   return {ok:true,text:async()=>mirror};
 },()=>now);
 const [a,b]=await Promise.all([read.read(),read.read()]);assert.deepEqual(a,b);assert.equal(calls,2);
 assert.equal(a.temperatureF,15);assert.equal(a.cached,false);assert.equal(a.observedAt,time);
 now+=10000;assert.deepEqual(await read.read(),a);assert.equal(calls,2);
 now+=61000;up=false;const kept=await read.read();assert.equal(kept.cached,true);assert.equal(kept.observedAt,time);assert.equal(kept.temperatureF,15);assert.equal(calls,4);
 const cold=createWeatherReader(async()=>{throw Error('network outage');},()=>now);
 await assert.rejects(cold.read(),/unavailable/);
});
test('a valid latest AWC report wins, and a fresher mirror can replace a stale primary',async()=>{
 let now=time*1000+60000,at=time,calls=0;
 const read=createWeatherReader(async url=>{
   calls++;return url.includes('aviationweather')?{ok:true,json:async()=>[{icaoId:'KASE',obsTime:at,temp:-9.4}]}:{ok:true,text:async()=>mirror};
 },()=>now);
 assert.equal((await read.read()).source,'NOAA Aviation Weather Center');assert.equal(calls,1);
 now+=61000;at-=3*3600;assert.equal((await read.read()).source,'NOAA/NWS station METAR mirror');assert.equal(calls,3);
});
