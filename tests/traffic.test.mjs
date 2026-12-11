import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import {period,schedule,gates,updateFlightRecord} from '../src/flight-plan.js';

test('one complete traffic cycle preserves runway separation, gate alignment and continuous movement',()=>{
  const flights=schedule.map((livery,i)=>({...livery,gateIndex:i,gateX:gates[i],position:new Vector3()}));
  const last=flights.map(()=>new Vector3()),step=1/40;
  for(let frame=0;frame<=period/step;frame++){
    const seconds=frame*step;
    flights.forEach((f,i)=>{
      updateFlightRecord(f,seconds);
      assert.ok([f.position.x,f.position.y,f.position.z,f.heading,f.pitch].every(Number.isFinite));
      if(frame)assert.ok(last[i].distanceTo(f.position)<.52,'Jump in '+f.id+' at '+seconds);
      last[i].copy(f.position);
      if(f.boarding>=0||f.deplaning>=0){
        assert.equal(f.position.x,gates[i]);assert.equal(f.position.z,18);
      }
    });
    const runway=flights.filter(({position:p})=>Math.abs(p.x)<=92&&Math.abs(p.z+3)<3.6&&p.y<2);
    assert.ok(runway.length<=1,'Runway conflict at '+seconds);
    for(let a=0;a<flights.length;a++)for(let b=a+1;b<flights.length;b++){
      assert.ok(flights[a].position.distanceTo(flights[b].position)>=13,'Clearance conflict at '+seconds);
    }
  }
});
