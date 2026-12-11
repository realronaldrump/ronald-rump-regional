import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectPlan} from '../src/miniature-map.js';
import {projectAspen} from '../src/aspen-projection.js';
import {createPavementLayout} from '../src/pavement-layout.js';
import {taxiLaneZ} from '../src/flight-plan.js';

const field=JSON.parse(readFileSync(new URL('../public/aspen/field.json',import.meta.url),'utf8'));
const connectors=field.features.filter(f=>f.kind==='taxiway'&&/^A[1-9]$/.test(f.name))
  .map(f=>({name:f.name,path:f.points.map(p=>projectPlan(...projectAspen(...p)))}));

test('all mapped ASE connectors join the runway and continuous parallel taxiway independent of way direction',()=>{
  const layout=createPavementLayout(connectors);
  const reversed=createPavementLayout(connectors.map(c=>({...c,path:c.path.slice().reverse()})));
  assert.equal(layout.mapped.length,9);
  assert.deepEqual(layout.mapped,reversed.mapped);
  for(const c of layout.mapped){
    assert.equal(c.path[0][1],-3);
    const [x,z]=c.path.at(-1);
    assert.ok(Math.abs(z-taxiLaneZ(x))<1e-9,c.name);
    assert.ok(x>=layout.parallel[0][0]&&x<=layout.parallelEnd,c.name);
  }
});

test('connector and holding signs fit on the unpaved shoulder',()=>{
  const layout=createPavementLayout(connectors);
  for(const c of [...layout.mapped,...layout.turns.slice(0,2)]){
    const site=layout.signSite(c.path);
    assert.ok(site,c.name||'runway hold');
    const [x,z]=site;
    assert.ok(z-.12>.55,'sign touches runway');
    for(let offset=-.925;offset<.93;offset+=.05)for(const dz of [-.12,0,.12])
      assert.equal(layout.paved(x+offset,z+dz,.08),false,c.name);
  }
});
