import test from 'node:test';
import assert from 'node:assert/strict';
import {snowfallAt,stormDeposit,weatherAt} from '../src/weather-model.js';
import {WINTER_PERIOD} from '../src/winter-schedule.js';

test('squall reaches the west ridge, threshold and apron in sequence; no fractional snow loss at the cycle seam',()=>{
  let previous=-1;
  for(const p of [[-96,-44],[-91,-3],[0,-3],[34,23],[92,-3]]){
    let time=0;while(time<112&&weatherAt(time,...p).snowfall<.75)time+=.05;
    assert.ok(time>previous&&time<67);previous=time;
    const local=weatherAt(time,...p),clear=weatherAt(200,...p);
    assert.ok(local.windMph>clear.windMph+7&&local.visibilityMiles<clear.visibilityMiles/3);
    assert.ok(Math.abs(weatherAt(WINTER_PERIOD-.001,...p).accumulation-weatherAt(0,...p).accumulation)<.0001);
  }
  for(let d=-35;d<=80;d+=.5){
    assert.ok(Math.abs((stormDeposit(d+.001)-stormDeposit(d-.001))/.002-snowfallAt(d)/78.5)<.00001);
  }
});
