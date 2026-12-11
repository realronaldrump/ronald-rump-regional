import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {flightTimeAt,wallTimeAtTraffic,winterCycle,winterState} from '../src/winter-schedule.js';
import {updateFlightRecord} from '../src/flight-plan.js';

function footprint(position,forward,length,width){
  const {heading}=position,u=[Math.cos(heading),-Math.sin(heading)],v=[-u[1],u[0]];
  return {x:position.x+u[0]*forward,z:position.z+u[1]*forward,u,v,l:length*.5,w:width*.5};
}
function dot(a,b){return a[0]*b[0]+a[1]*b[1];}
function intersects(a,b){
  for(const axis of [a.u,a.v,b.u,b.v]){
    const size=r=>Math.abs(dot(axis,r.u))*r.l+Math.abs(dot(axis,r.v))*r.w;
    if(Math.abs(dot(axis,[b.x-a.x,b.z-a.z]))>=size(a)+size(b))return false;
  }
  return true;
}
test('snow convoy stays separated, clears both full runway strips, vacates and releases the held departure',()=>{
  const aircraft=[0,1,2].map(gateIndex=>({gateIndex,position:new Vector3()}));
  const runway=footprint({x:0,z:-3,heading:0},0,184,7.1),vehicleNames=['plow','broom','inspection'];
  let held=0,openAfter=false,minAirborne=Infinity;
  for(let tick=0;tick<winterCycle*25;tick++){
    const t=tick/25,s=winterState(t);
    for(const f of aircraft)updateFlightRecord(f,t);
    for(let i=0;i<aircraft.length;i++)for(let j=i+1;j<aircraft.length;j++){
      if(aircraft[i].airborne&&aircraft[j].airborne)minAirborne=Math.min(minAirborne,aircraft[i].position.distanceTo(aircraft[j].position));
    }
    for(const a of aircraft){
      if(a.t<35||a.t>36&&a.t<57)assert.ok(Math.cos(a.heading)>.99,'Arrivals must land 15');
      if(a.t>295&&a.t<312)assert.ok(Math.cos(a.heading)<-.99,'Departures must use reciprocal 33');
    }
    const equipment=[
      [footprint(s.plow,-.12,3.48,1.23),footprint(s.plow,1.78,.58,1.56*(1+1.31*s.plow.load))],
      [footprint(s.broom,-.19,2.6,1.17),footprint(s.broom,1.34,.56,3.32)],
      [footprint(s.inspection,.07,2.10,.87)]
    ];
    for(let i=0;i<equipment.length;i++){
      assert.ok(s.closed||!equipment[i].some(p=>intersects(p,runway)),vehicleNames[i]+' on open runway at '+t);
      for(let j=0;j<i;j++)assert.ok(!equipment[i].some(p=>equipment[j].some(q=>intersects(p,q))),'Convoy collision at '+t);
    }
    for(const f of aircraft){
      if(f.position.y>2.7)continue;
      const center={x:f.position.x,z:f.position.z,heading:f.heading};
      const jet=[footprint(center,.02,13.25,1.55),footprint(center,-.8,3.85,11.9),footprint(center,-5.14,2.7,4.4)];
      for(const vehicle of equipment)
        assert.ok(!vehicle.some(p=>jet.some(q=>intersects(p,q))),'Aircraft and equipment conflict at '+t);
      if(s.closed)assert.ok(Math.abs(center.x)>92||Math.abs(center.z+3)>3.55);
    }
    if(aircraft[1].snowHold){
      assert.equal(aircraft[1].position.x,67);assert.equal(aircraft[1].position.z,7);
      held+=1/25;
    }
    if(t>140&&t<149&&aircraft[1].phase==='Line up'&&!s.closed)openAfter=true;
  }
  assert.ok(minAirborne>24,'Northwestern climb must be offset from the incoming final');
  assert.ok(held>23.9&&held<24.1);assert.ok(openAfter);
  const final=winterState(136);
  for(const passes of [final.plowPasses,final.broomPasses]){
    assert.equal(passes.length,2);assert.equal(passes[0].fromX,92);assert.equal(passes[0].toX,-92);
    assert.equal(passes[1].fromX,-92);assert.equal(passes[1].toX,92);
  }
});
test('weather slots stay continuous across repeats and historical flight-clock inversion is stable',()=>{
  for(let t=-16;t<940;t+=.19)for(let gate=0;gate<3;gate++){
    const traffic=flightTimeAt(t,gate),before=flightTimeAt(t-.001,gate);
    assert.ok(traffic>=before-1e-10&&traffic-before<.002);
    assert.ok(Math.abs(flightTimeAt(t+winterCycle,gate)-traffic-432)<1e-7);
    assert.ok(Math.abs(flightTimeAt(wallTimeAtTraffic(traffic,gate),gate)-traffic)<1e-6);
  }
});
