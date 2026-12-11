import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectAspen} from '../src/aspen-projection.js';
import {terminalShellPlan} from '../src/terminal-shell.js';

const field=JSON.parse(readFileSync(new URL('../public/aspen/field.json',import.meta.url),'utf8'));
const measured=field.features.find(f=>f.kind==='terminal').points.map(p=>projectAspen(...p));
function area(points){return Math.abs(points.reduce((s,a,i)=>{const b=points[(i+1)%points.length];return s+a[0]*b[1]-a[1]*b[0];},0))*.5;}

test('the three triangulated solar pods tile the entire surveyed terminal contour',()=>{
  const plan=terminalShellPlan(measured);
  assert.equal(plan.outline.length,measured.length-1);
  assert.equal(plan.pods.length,3);
  let tiled=0;
  for(const {ring,triangles,height} of plan.pods){
    assert.ok(Number.isFinite(height));
    assert.ok(ring.every(p=>p.every(Number.isFinite)));
    assert.ok(ring.length>=3);
    const cover=triangles.reduce((sum,face)=>sum+area(face.map(i=>ring[i])),0);
    assert.ok(Math.abs(cover-area(ring))<1e-7,'no holes or overlapping triangles within a pod');
    tiled+=cover;
  }
  assert.ok(Math.abs(tiled-area(plan.outline))<1e-7,'split lines must not lose an area from the footprint');
  assert.ok(Math.min(...plan.outline.map(p=>p[0]))>=-33.001);
  assert.ok(Math.max(...plan.outline.map(p=>p[0]))<=33.001);
  for(let x=-33;x<=33;x+=.25)assert.ok(Number.isFinite(plan.apronEdge(x)));
  for(const gate of [-21,4,29])assert.ok(plan.apronEdge(gate)>25.65,'roof steps behind the protected gate approaches');
});

test('duplicate closed-ring vertices and alternate winding preserve the roof area',()=>{
  const reversed=measured.slice().reverse().flatMap((p,i)=>i%5===0?[p,p]:[p]);
  assert.ok(Math.abs(area(terminalShellPlan(reversed).outline)-area(terminalShellPlan(measured).outline))<1e-8);
  for(const input of [null,[],[[0,0],[0,0],[0,0]]]){
    const fallback=terminalShellPlan(input);
    assert.ok(fallback.pods.every(p=>p.triangles.length&&p.ring.flat().every(Number.isFinite)));
  }
});
