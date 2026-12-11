import * as T from 'three';
import {height} from './landTerrain.js';
import {Kit,canvasTexture} from './terminal-kit.js';
import {skiHill} from './ski-hill.js';
import {liftBase,liftTop} from './valley-routes.js';

// A compressed Buttermilk ski hill at the SE end of the field. Piste locations
// are shared by the snow shader, tree clearing and this lift/patrol model.
export function addButtermilk(scene,lights){
  const group=new T.Group();group.name='Buttermilk ski area';scene.add(group);const k=new Kit(group);
  const base=new T.Vector3(liftBase[0],0,liftBase[1]),top=new T.Vector3(liftTop[0],0,liftTop[1]);
  const axis=top.clone().sub(base).normalize(),side=new T.Vector3(-axis.z,0,axis.x),span=.74;
  const towerU=[0,.17,.355,.535,.725,.87,1],supports=towerU.map(u=>{
    const p=base.clone().lerp(top,u);p.y=height(p.x,p.z)+3.5;return p;
  });
  for(let j=0;j<2;j++)for(let i=0;i<supports.length-1;i++){
    const a=supports[i],b=supports[i+1];let lift=0;
    for(let n=0;n<=40;n++){
      const t=n/40,p=a.clone().lerp(b,t);p.y-=.24*Math.sin(Math.PI*t);
      for(const v of [-span,0,span]){
        const x=p.x+side.x*v,z=p.z+side.z*v;
        lift=Math.max(lift,height(x,z)+2.36-p.y);
      }
    }
    a.y+=lift;b.y+=lift;
  }
  const all=[],legs=[[],[]];
  function endPoint(p,off){return p.clone().addScaledVector(side,off);}
  for(let i=0;i<supports.length-1;i++)for(const [j,s] of [[0,1],[1,-1]]){
    for(let n=i?1:0;n<=18;n++){
      const t=n/18,p=supports[i].clone().lerp(supports[i+1],t);
      p.y-=.24*Math.sin(Math.PI*t);legs[j].push(endPoint(p,s*span));
    }
  }
  const terminalBow=(anchor,sgn)=>{const pts=[];
    for(let j=1;j<=18;j++){const a=j*Math.PI/18;
      pts.push(anchor.clone().addScaledVector(side,sgn*span*Math.cos(a)).addScaledVector(axis,sgn*span*Math.sin(a)));
    }return pts;
  };
  all.push(...legs[0],...terminalBow(supports.at(-1),1),...legs[1].slice().reverse().slice(1),...terminalBow(supports[0],-1));
  const cable=new T.CurvePath();for(let i=1;i<all.length;i++)cable.add(new T.LineCurve3(all[i-1],all[i]));
  const coords=all.flatMap(p=>p.toArray()),g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(coords,3));
  group.add(new T.Line(g,new T.LineBasicMaterial({color:'#545b60'})));
  const align=Math.atan2(axis.x,axis.z);
  function box(anchor,ax,ny,lat,w,h,d,color,mat=k.matte){
    const p=anchor.clone().addScaledVector(axis,ax).addScaledVector(side,lat);
    k.box(p.x,ny,p.z,w,h,d,color,mat,[0,align,0]);
  }
  const grey='#69787b';
  supports.forEach((p,i)=>{
    const low=height(p.x,p.z),terminal=i===0||i===supports.length-1;
    const r=terminal?.51:.37;
    const toe=Math.min(low,height(p.x+r,p.z),height(p.x-r,p.z),height(p.x,p.z-r),height(p.x,p.z+r))-.42;
    const cap=low+.31;
    const marker=endPoint(p,.74);
    k.box(marker.x,p.y+.18,marker.z,.26,.135,.25,'#c7b998',k.metal);
    k.ball(marker.x,p.y+.28,marker.z,.145,.154,.145,'#ffc686',k.lit);
    lights.lens(marker.x,p.y+.31,marker.z,'#ffb670',1.14,1.33);
    k.cyl(p.x,low+.83,p.z,r*.73,1.43,'#bb5836',k.matte);
    k.cyl(p.x,(toe+cap)*.5,p.z,r,cap-toe,'#89908a',k.matte);
    k.cyl(p.x,(p.y+low)*.5,p.z,terminal?.28:.15,p.y-low,grey);
    box(p,0,p.y-.17,0,2.12,.13,.21,grey,k.metal);
    if(terminal){
      k.cyl(p.x,p.y,p.z,span,.15,'#525a59');k.cyl(p.x,p.y+.105,p.z,.19,.068,'#a4ac9f');
      for(let j=0;j<9;j++){const a=j*2*Math.PI/9;
        k.beam([p.x,p.y+.095,p.z],[p.x+span*Math.cos(a),p.y+.095,p.z+span*Math.sin(a)],.054,.042,'#a3aaa0',k.metal);}
      box(p,-.22,p.y+.42,0,1.32,.53,1.64,'#557477',k.metal);box(p,-.22,p.y+.73,0,1.39,.12,1.75,'#cfdbdb');
      box(p,-.40,p.y+.44,.675,.024,.20,.71,'#52666b',k.metal);
      const out=p.clone().addScaledVector(side,1.92),floor=height(out.x,out.z);
      box(out,0,floor+.51,0,1.44,1.0,1.79,'#7f6750');
      box(out,0,floor+1.07,0,1.71,.17,2.14,'#d6dfdc');box(out,-.903,floor+.65,0,.99,.37,.025,'#dab77d',k.lit);
      const amber=p.clone().addScaledVector(side,.64);k.ball(amber.x,p.y+.27,amber.z,.087,.076,.087,'#f1ce8a',k.lit);
    }else{
      for(const s of [-1,1])for(const j of [-.23,.23]){
        const q=endPoint(p,s*span).addScaledVector(axis,j);k.ball(q.x,p.y-.085,q.z,.17,.18,.107,'#525c62',k.metal);
      }
      const ladder=p.clone().addScaledVector(side,.16);
      for(const ax of [-.074,.074]){const q=ladder.clone().addScaledVector(axis,ax);k.beam([q.x,low+.40,q.z],[q.x,p.y-.26,q.z],.025,.025,'#9a9f97',k.metal);}
      for(let yy=low+.48;yy<p.y-.2;yy+=.25){const a=ladder.clone().addScaledVector(axis,-.09),b=ladder.clone().addScaledVector(axis,.09);k.beam([a.x,yy,a.z],[b.x,yy,b.z],.021,.021,'#a1a69c',k.metal);}
    }
  });
  const signMap=canvasTexture(768,192,(c,w,h)=>{c.fillStyle='#6a5947';c.fillRect(0,0,w,h);for(let j=36;j<h;j+=38){c.fillStyle='#5e5141';c.fillRect(0,j,w,2);}
    c.strokeStyle='#dbc399';c.lineWidth=5;c.strokeRect(12,12,w-24,h-24);c.fillStyle='#f0dfb6';c.font='bold 83px Arial';c.textBaseline='middle';c.textAlign='center';c.fillText('BUTTERMILK',w/2,h*.49,w*.88);});
  const sg=new T.Mesh(new T.PlaneGeometry(4.34,1.04),new T.MeshBasicMaterial({map:signMap,side:T.DoubleSide}));
  const sx=base.x-3.25,sz=base.z-.06,sy=height(sx,sz)+1.3;sg.rotation.y=-.32;sg.position.set(sx,sy,sz);group.add(sg);
  for(const j of [-1,1]){const xx=sx+j*1.78,zz=sz+j*.57;const y=height(xx,zz);k.box(xx,(sy+y)*.5,zz,.13,sy-y+.71,.14,'#77614a');}
  // The seats are instantiated and sampled along ONE closed haul rope,
  // including both bullwheels. They never teleport at a terminal.
  const chairCount=16,chairMatrix=new T.Object3D(),frames=[];
  function stamp(geo,col,parts){
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:col,roughness:.6,metalness:.24}),parts.length*chairCount);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;group.add(mesh);
    const locals=parts.map(([x,y,z,w,h,d])=>{const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(w,h,d);o.updateMatrix();return o.matrix;});
    frames.push({mesh,locals});
  }
  const cube=new T.BoxGeometry(),metal='#6e797a';
  stamp(cube,metal,[[0,-.33,0,.043,.66,.047],[0,-.63,.10,.73,.041,.058],[-.34,-.79,.10,.034,.34,.035],[.34,-.79,.10,.034,.34,.035],[0,-.86,-.13,.76,.038,.035]]);
  stamp(cube,'#4b5b5a',[[0,-.98,-.015,.77,.065,.34],[0,-.86,-.143,.77,.23,.047]]);
  k.draw();
  const arc=cable.getLength(),p=new T.Vector3(),look=new T.Vector3(),matrix=new T.Matrix4();let previous=-100;
  const uphill=new T.CatmullRomCurve3(legs[0]).getLength();
  const skiers=skiHill(group,chairCount,arc,uphill);
  return t=>{
    if(Math.abs(t-previous)<1/24)return;previous=t;
    skiers.update(t);
    for(let j=0;j<chairCount;j++){
      const u=((t*.95/arc+j/chairCount)%1+1)%1;
      cable.getPoint(u,p);cable.getPoint((u+.0007)%1,look);look.sub(p);
      chairMatrix.position.copy(p);chairMatrix.rotation.set(.014*Math.sin(t*.53+j),Math.atan2(look.x,look.z),.016*Math.sin(t*.46+j*.83),'YXZ');chairMatrix.updateMatrix();
      skiers.seat(j,u,chairMatrix.matrix);
      for(const {mesh,locals} of frames)for(let i=0;i<locals.length;i++){matrix.multiplyMatrices(chairMatrix.matrix,locals[i]);mesh.setMatrixAt(j*locals.length+i,matrix);}
    }
    for(const {mesh} of frames)mesh.instanceMatrix.needsUpdate=true;
  };
}
