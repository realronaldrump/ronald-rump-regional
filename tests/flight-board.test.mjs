import test from 'node:test';
import assert from 'node:assert/strict';
import {groupFlights,describeFlight} from '../src/flight-board.js';

const now=Date.parse('2026-12-11T22:00:00Z')/1000;
const arrival={id:'inbound',number:'5605',carrier:'UA',other:'LAX',city:'Los Angeles',direction:'A',
  scheduled:now-7200,estimate:{time:now+540,seen:now-120},status:'Delayed'};
const departure={id:'outbound',number:'5605',carrier:'UA',other:'IAH',city:'Houston',direction:'D',scheduled:now+1800,status:'On Time'};
const tracked={id:'a',leg:arrival,callsign:'SKW798P',source:'observed',provider:'track',altFt:12000,ground:false};
const groups=(rows,records=[],arrivals=[],unlocated=[])=>groupFlights({board:rows,arrivals,unlocated},records,now);
const rowIds=g=>g.map(r=>r.leg?.id||r.track.id);

test('match a scheduled arrival once while keeping the same-number departure separate',()=>{
  const data=groups([departure,arrival],[tracked],[{leg:arrival,call:'SKW798P'}]);
  assert.deepEqual(rowIds(data.arrivals),['inbound']);
  assert.deepEqual(rowIds(data.departures),['outbound']);
  assert.equal(data.arrivals[0].track.id,'a');
  const row=describeFlight(data.arrivals[0],now);
  assert.match(row.title,/SKW798P.*UA5605/);
  assert.match(row.detail,/LAX/);
  assert.match(row.detail,/Delayed/);
  assert.match(row.time,/3:09/);
  assert.equal(row.source,'Flight track');
  assert.equal(row.target,'a');
  assert.equal(describeFlight(data.departures[0],now).target,null);
});

test('separate additional airborne, surface and synthetic traffic without inferring a route',()=>{
  const data=groups([],[
    {source:'observed',id:'unmatched',callsign:'SKW5605',ground:false},
    {source:'observed',id:'taxi',ground:true},
    {source:'simulated',id:'test',leg:arrival,phase:'Final approach',ground:false},
  ]);
  assert.deepEqual(rowIds(data.nearby),['unmatched']);
  assert.deepEqual(rowIds(data.ground),['taxi']);
  assert.deepEqual(rowIds(data.simulated),['test']);
  assert.equal(data.arrivals.length+data.departures.length,0);
});

test('the airport schedule separates completed, canceled and diverted flights, newest completions first',()=>{
  const data=groups([
    {...arrival,id:'c',status:'Cancelled'}, {...departure,id:'v',status:'Diverted'},
    {...arrival,id:'a1',status:'Arrived',boardTime:{time:now-2000}},
    {...arrival,id:'a2',status:'Unknown',gate:{time:now-90}},
    {...departure,id:'d1',status:'Departed',runway:{time:now-100}},
    {...departure,id:'old',status:'Unknown',scheduled:now-10_000}
  ]);
  assert.deepEqual(rowIds(data.arrived),['a2','a1']);
  assert.deepEqual(rowIds(data.departed),['d1']);
  assert.deepEqual(rowIds(data.canceled),['c']);
  assert.deepEqual(rowIds(data.diverted),['v']);
  assert.deepEqual(rowIds(data.unconfirmed),['old']);
});

test('observed outbound traffic stays followable after takeoff, then joins departure history',()=>{
  const leg={...departure,status:'Departed',boardTime:{time:now-100}};
  const data=groups([leg],[{...tracked,leg}]);
  assert.deepEqual(rowIds(data.departures),[leg.id]);
  assert.equal(data.departed.length,0);
  assert.equal(groups([leg]).departed.length,1);
});

test('lost positions, selectable markers and missing altitudes keep their correct group',()=>{
  const lost={leg:arrival,call:'SKW798P',seen:now-300};
  const data=groups([departure,arrival],[],[lost],[{...tracked,leg:departure,altFt:null}]);
  assert.equal(data.arrivals.length,1);
  assert.match(describeFlight(data.arrivals[0],now).detail,/Last report/);
  assert.equal(describeFlight(data.arrivals[0],now).target,null);
  assert.equal(describeFlight(data.departures[0],now).target,null);
  assert.match(describeFlight(data.departures[0],now).detail,/altitude unavailable/i);
  const held=groups([arrival],[{...tracked,source:'last',seen:now-79}],[lost]);
  assert.equal(held.arrivals.length,1);
  assert.equal(describeFlight(held.arrivals[0],now).target,'a');
  assert.equal(describeFlight(held.arrivals[0],now).source,'Last fix');
});

test('tracks and last reports lead, followed by the next airport estimates, without mutating scheduled times',()=>{
  const later={...arrival,id:'later',status:'On Time',scheduled:now+900,estimate:null};
  const early={...later,id:'earlier',scheduled:now+180};
  const live={...later,id:'live',scheduled:now+1300};
  const waiting={leg:arrival,call:'SKW798P',seen:now-800};
  const data=groups([early,arrival,later,live],[{...tracked,leg:live}],[waiting]);
  assert.deepEqual(rowIds(data.arrivals),['live',arrival.id,'earlier','later']);
  const display=describeFlight(data.arrivals[1],now);
  assert.match(display.source,/Delayed/);
  assert.match(display.detail,/Last report/);
  assert.equal(arrival.scheduled,now-7200);
  assert.equal(describeFlight({leg:early},now).source,'On Time');
});

test('a missing status or an out-of-date estimate does not manufacture an airport event',()=>{
  const estimate={time:now+500,seen:now-7201};
  const delayed={...arrival,estimate,status:'Delayed'};
  assert.equal(groups([delayed]).unconfirmed.length,1);
  assert.equal(groups([{...departure,status:'Canceled'}]).canceled.length,1);
  assert.deepEqual(rowIds(groups([{...departure,status:''}]).departures),[departure.id]);
  assert.equal(groups([],[]).arrivals.length,0);
});
