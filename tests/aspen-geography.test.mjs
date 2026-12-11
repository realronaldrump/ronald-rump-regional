import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {insideAspenCut,projectAspen,runwayEnds,runwayFrame,runwayLength,runwayPoint,terrainSampler} from '../src/aspen-projection.js';

test('geographic reconstruction and observed tracks share a metre frame and USGS datum',()=>{
  const local=name=>new URL('../public/aspen/'+name,import.meta.url);
  const meta=JSON.parse(readFileSync(local('terrain.json'),'utf8'));
  const layers=meta.layers.map(g=>{
    const file=readFileSync(local(g.name+'.i16'));assert.equal(file.byteLength,g.n*g.n*2);
    return {...g,data:new Int16Array(file.buffer,file.byteOffset,g.n*g.n)};
  });
  const ground=terrainSampler(layers);
  assert.deepEqual(projectAspen(meta.lon,meta.lat),[0,0]);
  assert.ok(Math.abs(runwayLength-8006*.3048)<3,'Published and mapped runway lengths differ');
  // FAA diagram elevation in feet MSL at each physical end.
  [7680,7838].forEach((feet,i)=>assert.ok(Math.abs(meta.base+ground(...runwayEnds[i])-feet*.3048)<3.2));
  assert.ok(ground(...runwayEnds[1])>ground(...runwayEnds[0])+45);
  for(let i=0;i<=100;i++){
    const s=i*runwayLength/100,r=-14+i*.28,xy=runwayPoint(s,r),local=runwayFrame(...xy);
    assert.ok(Math.abs(local[0]-s)<1e-8&&Math.abs(local[1]-r)<1e-8);
    assert.ok(insideAspenCut(...xy));
  }
  for(const g of layers.slice(0,-1)){
    assert.ok(Math.abs(ground(g.half-.02,27)-ground(g.half+.02,27))<.5,'Elevation tier seam');
  }
  const field=JSON.parse(readFileSync(local('field.json'),'utf8')),tags=JSON.parse(readFileSync(local('surface-tags.json'),'utf8'));
  assert.equal(field.features.filter(f=>f.kind==='terminal').length,1);
  assert.ok(tags.some(([i,t])=>field.features[i]?.kind==='river'&&t.tunnel==='culvert'));
  assert.ok(tags.some(([i,t])=>field.features[i]?.kind==='road'&&t.bridge==='yes'));
});
