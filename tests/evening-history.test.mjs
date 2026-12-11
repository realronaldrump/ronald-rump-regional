import test from 'node:test';
import assert from 'node:assert/strict';
import {PavementJournal} from '../src/evening-traces.js';
import {tankReading} from '../src/deicing-history.js';
import {phaseOffset,wallTimeAtTraffic} from '../src/flight-plan.js';
test('a wheel crosses a finite strip, and the deposited rubber outlasts engine drying',()=>{
  const j=new PavementJournal();j.segment(-49,-2.1,-46,-2.1,.19,.78,10);
  const sample=(x,z,c)=>j.data[4*(Math.floor((z+11)*6)*1200+Math.floor((x+100)*6))+c];
  j.drying(-46,-2.1,0,1,.85,10);j.pack(10);
  const rubber=sample(-47.45,-2.1,0),dry=sample(-47.45,-2.1,1);assert.ok(rubber>55&&dry>42);
  assert.equal(sample(-47.45,2.1,0),0);assert.equal(sample(-47.45,2.1,1),0);
  j.pack(140);assert.ok(sample(-47.45,-2.1,0)>.82*rubber);assert.ok(sample(-47.45,-2.1,1)<.18*dry);
});
test('deicer expends fluid at the nozzle, returns with less, and refills gradually in its bay',()=>{
  const reading=(absolutePhase)=>tankReading(wallTimeAtTraffic(absolutePhase-phaseOffset,0),0);
  const pre=reading(217.5),mid=reading(221.25),post=reading(225),home=reading(235);
  assert.ok(pre.gallons>mid.gallons&&mid.gallons>post.gallons);assert.equal(home.gallons,post.gallons);
  assert.equal(reading(432-.001).gallons,reading(432+.001).gallons);
  assert.equal(reading(4*432+47).gallons,reading(4*432+48).gallons);
  assert.ok(reading(4*432+65).filling);assert.ok(reading(4*432+85).gallons>reading(4*432+65).gallons);
});
