import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {solarPhase} from '../src/alpine-light.js';
import {apronPose,flightOffset,nextShot} from '../src/airfield-cameras.js';
import {createAspenTraffic,presentationDelay,observedPose} from '../src/aspen-traffic.js';
import {FRESH_FOR} from '../src/aspen-feed.js';
import {surveyRelief} from '../src/tower-horizon.js';
import {winterState} from '../src/winter-schedule.js';
import {descent} from '../src/ski-hill.js';
import {skiRoutes,trailAt} from '../src/valley-routes.js';
import {height} from '../src/landTerrain.js';

test('solar lighting tracks Aspen noon, midnight and a continuous dusk',()=>{
  const hour=h=>Date.UTC(2026,11,11,h)/1000;
  assert.equal(solarPhase(hour(7)),0);
  assert.equal(solarPhase(hour(19)),2);
  let last=2;
  for(let t=hour(19);t<=hour(27);t+=60){
    const light=solarPhase(t);
    assert.ok(light<=last&&last-light<.04);
    last=light;
  }
  assert.equal(last,0);
});

test('the director selects near observations and current simulated work without changing clocks',()=>{
  const near={source:'observed',id:'near',physicalRange:1200};
  const far={...near,id:'far',physicalRange:43000};
  const arrival={id:'SIM-flight',phase:'Final approach',source:'simulated',position:new Vector3(-80,2,-3)};
  const clock=winterState(58),t=clock.cycleTime;
  assert.equal(nextShot([far,arrival,near],clock,0).id,'near');
  assert.equal(nextShot([far,arrival],clock,0).id,arrival.id);
  assert.equal(nextShot([],clock,2).track,'plow');
  assert.equal(nextShot([far],null,0).id,far.id);
  assert.equal(nextShot([far],null,0,far.id).view,'apron');
  for(let i=0;i<20;i++)assert.ok(!nextShot([],null,i).track);
  assert.equal(clock.cycleTime,t);
});

test('cameras follow occupied stands, scale to the aircraft and leave more room on phones',()=>{
  const parked={ground:true,position:new Vector3(-25,.09,18),spec:{span:24,length:31}};
  assert.equal(apronPose([parked]).target.x,-25);
  assert.ok(flightOffset(parked,1.8).z<0);
  const flight={...parked,ground:false,miniYaw:-1.4,position:new Vector3(1,122,-380)};
  assert.ok(flightOffset(flight,.45).length()>2*flightOffset(flight,1.6).length());
  assert.ok(flightOffset({...flight,spec:{span:0,length:0}},1.5).length()>5);
  assert.notEqual(apronPose([]).target.x,-25);
});

test('late reports animate between real samples while expiry and coasting stay wall-clock limited',()=>{
  const a={x:0,z:100,seen:1000,ground:false,heading:10,speed:135,altFt:9800};
  const b={...a,x:200,z:0,seen:1008,altFt:9700};
  const delay=presentationDelay(12);
  assert.equal(delay,18);assert.equal(presentationDelay(80),22);
  assert.ok(presentationDelay(1,delay,1)>17.8);
  const middle=observedPose([a,b],1022,delay);
  assert.equal(middle.mode,'interpolated');assert.equal(middle.x,100);assert.equal(middle.altFt,9750);
  assert.equal(observedPose([a,b],1042,delay).x,observedPose([a,b],1050,delay).x);
  assert.equal(observedPose([a,b],b.seen+FRESH_FOR+.001,delay),null);
});

test('a discontinuity or a landing starts a new sample sequence and a lost aircraft leaves the scene',async()=>{
  let now=1000;
  const scene=new Group();
  let plane={id:'test',lat:39.221,lon:-106.87,seen:987,ground:false,altFt:9600,call:'TEST',type:'C172'};
  const traffic=createAspenTraffic(scene,()=>79,{now:()=>now,fetch:async url=>({ok:true,json:async()=>url.includes('weather')?
    {station:'KASE',observedAt:now}:{now,traffic:{at:now,aircraft:plane?[plane]:[]},flights:[]}})});
  const poll=async()=>{traffic.update(now);await new Promise(r=>setImmediate(r));traffic.update(now+=.05);};
  try{
    await poll();assert.equal(traffic.aircraft.length,1);
    now+=9;plane={...plane,seen:now-12,ground:true,altFt:null};await poll();
    assert.equal(traffic.aircraft[0].ground,true);assert.equal(traffic.aircraft[0].position.y,79);
    now+=29;plane={...plane,seen:now-12,lat:39.226};await poll();
    assert.equal(traffic.aircraft[0].lat,39.226);
    now+=10;plane=null;await poll();assert.equal(traffic.aircraft.length,0);
    assert.equal(traffic.group.children.length,0);
  }finally{traffic.dispose();}
});

test('the extended valley cannot fill the underground terminal or repeat a clamped survey edge',()=>{
  const relief=surveyRelief(()=>450),points=relief.attributes.position;
  let trench=0;const outer=new Set();
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i),y=points.getY(i);
    assert.ok(Number.isFinite(y));
    if(Math.abs(x)<35&&z>=26&&z<=66){assert.ok(y< -5);trench++;}
    if(x>700&&Math.abs(z)<1)outer.add(y);
  }
  assert.ok(trench>50&&outer.size>3);
  relief.dispose();
});

test('carved turns stay on the groomed snow over the entire descent',()=>{
  for(let i=0;i<4;i++){
    const line=descent(skiRoutes[i%2],i*1.62),path=line.getSpacedPoints(100);
    assert.ok(path[0].y-path.at(-1).y>25);
    for(const {x,y,z} of path){
      assert.ok(trailAt(x,z)[0]>.9);
      assert.ok(Math.abs(y-height(x,z))<.11);
    }
  }
});

test('tower carpet occupies its own layer above the structural deck',async()=>{
  const {cabDeckBase,cabDeckTop,cabFinishDepth,cabFloorY}=await import('../src/miniature-tower-frame.js');
  assert.ok(cabDeckTop>cabDeckBase);
  assert.ok(cabFloorY-cabDeckTop>.04);
  assert.equal(cabDeckTop+cabFinishDepth,cabFloorY);
});
