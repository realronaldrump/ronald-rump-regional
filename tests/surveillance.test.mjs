import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {flightPhaseAt,schedule,samplePosition,updateFlightRecord} from '../src/flight-plan.js';
import {createSurveillance,SCAN_TIME,sweepAngle,RADAR_SITE,FIELD_ELEVATION,FEET_PER_UNIT} from '../src/surveillance.js';

import {winterCycle} from '../src/winter-schedule.js';

test('radar plots measure real beam crossings and store actual aircraft positions',()=>{
  const radar=createSurveillance();
  const aircraft=schedule.map((f,i)=>({...f,gateIndex:i,position:new Vector3()}));
  const distinct=new Set();
  for(let n=0;n<winterCycle*8;n++){
    const now=n/8;
    for(const f of aircraft)updateFlightRecord(f,now);
    radar.update(now,aircraft);
    for(const f of aircraft){
      const history=radar.tracks.get(f.id);
      assert.ok(history?.length>=4);
      const hit=history[0],phase=flightPhaseAt(hit.time,f.gateIndex),truth=samplePosition(phase,f.gateIndex,new Vector3());
      assert.ok(Math.hypot(truth.x-hit.x,truth.z-hit.z)<1e-6);
      assert.equal(hit.altitude,Math.round(FIELD_ELEVATION+Math.max(0,truth.y-.088)*FEET_PER_UNIT));
      const az=Math.atan2(truth.x-RADAR_SITE.x,RADAR_SITE.z-truth.z),diff=sweepAngle(hit.time)-az;
      assert.ok(Math.abs(Math.atan2(Math.sin(diff),Math.cos(diff)))<.002,'Antenna must point toward a reported plot');
      // A jet crossing close to the antenna can travel in the sweep direction.
      // Its next intercept therefore occurs later than a stationary target's.
      assert.ok(now-hit.time>=-.00001&&now-hit.time<SCAN_TIME*1.5);
      if(f.boarding>0&&now-hit.time<2)assert.equal(hit.speed,0);
      distinct.add(hit.id+' '+hit.time);
    }
  }
  assert.ok(distinct.size>=310);
});
