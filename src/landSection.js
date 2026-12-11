import * as T from 'three';

// Interpolation on the existing cut surface keeps gravel inclusions, joints,
// and exposed root ends registered to the individual uplifted horizons.
export function sectionDetail(scene,boundary,samples,rows,random){
  const n=boundary.length,at=(i,j)=>new T.Vector3().fromArray(samples,3*((i%n)*rows+j));
  const clasts=[],roots=[],colors=[],rand=random(51974);
  for(let i=0;i<1940;i++){
    const k=Math.floor(rand()*n),next=(k+1)%n,near=rand()<.70;
    if(Math.abs(boundary[k][0])<33.6&&boundary[k][2]>44&&near)continue;
    const j=near?2+Math.floor(rand()*3):5+Math.floor(rand()*(rows-7));
    const t=rand(),f=rand();
    const a=at(k,j).lerp(at(next,j),t),b=at(k,j+1).lerp(at(next,j+1),t);
    const p=a.lerp(b,f),edge=at(next,j).sub(at(k,j)),length=Math.hypot(edge.x,edge.z);
    if(length<.01)continue;
    const dx=edge.x/length,dz=edge.z/length;
    const size=(near?.067:.095)+rand()**2*(near?.24:.44);
    const tint=new T.Color(near?['#827864','#a7a196','#71675f','#a49881'][i%4]:['#a99c90','#706665','#8e8580','#68646b'][i%4]);
    clasts.push({p,x:size*(1+rand()),y:size*(.28+rand()*.52),z:size*.38,angle:-Math.atan2(dz,dx),tilt:(rand()-.5)*.64,c:tint});
  }
  const geom=new T.DodecahedronGeometry(1,0),stone=new T.InstancedMesh(geom,new T.MeshStandardMaterial({color:'#e2ded7',roughness:.97}),clasts.length),dummy=new T.Object3D();
  clasts.forEach((q,i)=>{dummy.position.copy(q.p);dummy.rotation.set(q.tilt*.55,q.angle,q.tilt,'YXZ');dummy.scale.set(q.x,q.y,q.z);dummy.updateMatrix();stone.setMatrixAt(i,dummy.matrix);stone.setColorAt(i,q.c);});
  stone.name='Till, gravel lenses and quartz inclusions in the exposed cut';stone.receiveShadow=true;scene.add(stone);
  const bark=new T.Color('#63564a'),tip=new T.Color('#91806a');
  function root(a,b,col){roots.push(...a.toArray(),...b.toArray());colors.push(col.r,col.g,col.b,col.r,col.g,col.b);}
  for(let i=0;i<110;i++){
    const k=Math.floor(rand()*n),[x,y,z]=boundary[k];
    if(y<.18||y>11||Math.abs(x)<36||z<8)continue;
    const a=at(k,1),b=at(k+1,2),c=at(k+2,3),d=at(k+1,4);
    const normal=new T.Vector3(x/111,0,z/63).normalize().multiplyScalar(.031);
    [a,b,c,d].forEach(v=>v.add(normal));
    root(a,b,bark);root(b,c,bark);root(c,d,tip);
    const split=at(k+4,3).lerp(at(k+5,4),.64).add(normal);
    root(b,split,tip);
  }
  const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(roots,3));rg.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const twigs=new T.LineSegments(rg,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.43}));twigs.name='Roots exposed in the upper soil horizon';scene.add(twigs);
}
