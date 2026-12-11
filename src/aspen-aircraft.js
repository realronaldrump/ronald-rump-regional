import * as THREE from 'three';
import {Parts} from './air-mesh.js';
import {airframeSpec} from './aspen-airframes.js';
export {airframeSpec} from './aspen-airframes.js';

const paint=new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:.26,roughness:.33,clearcoat:.48,clearcoatRoughness:.24,side:THREE.DoubleSide});
const hardware=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.60,side:THREE.DoubleSide});
const bodyPalettes={UA:['#205193','#73a3c5'],DL:['#203a5a','#bc3e4b'],AA:['#7094aa','#bd4b49'],AS:['#2d667c','#739a81']};
const colors={ivory:'#e5e7df',shadow:'#b0bbc0',rivet:'#8e9ba0',window:'#344853',rim:'#b4babb',black:'#344044'};
const shapes=new Map(),TAU=Math.PI*2;
function shell(parts,rings,rowColor,segments=26){
  const pos=[],normal=[],colors=[],color=new THREE.Color();
  function vertex(i,j){
    const ring=rings[i],angle=TAU*j/segments,c=Math.cos(angle),s=Math.sin(angle);
    pos.push(ring[3]+ring[1]*c,ring[4]+ring[2]*s,ring[0]);
    const a=rings[Math.max(0,i-1)],b=rings[Math.min(rings.length-1,i+1)],dz=Math.max(.001,b[0]-a[0]);
    const nx=c/Math.max(.001,ring[1]),ny=s/Math.max(.001,ring[2]);
    const nz=-(nx*((b[1]-a[1])*c+b[3]-a[3])+ny*((b[2]-a[2])*s+b[4]-a[4]))/dz;
    const mag=Math.hypot(nx,ny,nz);normal.push(nx/mag,ny/mag,nz/mag);colors.push(color.r,color.g,color.b);
  }
  for(let k=1;k<rings.length;k++)for(let j=0;j<segments;j++){
    color.set(rowColor(k,j,segments));vertex(k-1,j);vertex(k-1,j+1);vertex(k,j+1);vertex(k-1,j);vertex(k,j+1);vertex(k,j);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));parts.geometries.push(g);
}
function wing(p,a,b,root,tip,upper,lower,cap=true,panels=false){
  const profile=[[.51,.01],[.37,.079],[.05,.073],[-.29,.044],[-.49,.009],[-.24,-.021],[.22,-.029],[.45,-.019]];
  const pt=(v,chord,j)=>[v[0],v[1]+profile[j][1]*chord,v[2]-profile[j][0]*chord];
  for(let i=0;i<profile.length;i++){
    const j=(i+1)%profile.length;p.poly(i<4?upper:i===7?'#c0c8c7':lower,[pt(a,root,i),pt(b,tip,i),pt(b,tip,j),pt(a,root,j)]);
  }
  if(cap)p.poly(upper,profile.map((_,i)=>pt(b,tip,i)));
  if(!panels)return;
  // Chordwise lines follow the actual upper airfoil. Slats, hinged sections
  // and the flap-track fairings taper with the span rather than using decals.
  function at(u,j,offset=0){
    const v=pt(a,root,j),w=pt(b,tip,j);
    return v.map((x,i)=>x+(w[i]-x)*u+(i===1?offset:0));
  }
  const gap=tip*.005;
  for(const j of [1,3]){
    const edge=(u,s)=>{const q=at(u,j,gap);q[2]+=gap*1.3*s;return q;};
    p.poly('#75868b',[edge(0,-1),edge(1,-1),edge(1,1),edge(0,1)]);
  }
  for(const u of [.13,.43,.72,.925]){
    for(const j of [2,3]){
      p.poly('#87969a',[at(u,j,gap),at(u+.003,j,gap),at(u+.003,j+1,gap),at(u,j+1,gap)]);
    }
    if(u>.9)continue;
    const [x,y,z]=at(u,5),chord=root+(tip-root)*u;
    p.ball('#a6b1b3',x,y-chord*.019,z+chord*.15,chord*.029,chord*.043,chord*.22);
  }
}
function fin(p,x,y,z,l,h,ink,accent,sweep=.62){
  const pt=(s,d,dy)=>[x+s*l*.014,y+dy*h,z+d*l];
  for(const s of [-1,1]){
    p.poly(ink,[pt(s,-.57,0),pt(s,.52,0),pt(s,.48+sweep*.22,1),pt(s,.04+sweep*.22,.975),pt(s,-.42,.22)]);
    p.poly(accent,[[x+s*l*.0148,y+h*.59,z+l*.07],[x+s*l*.0148,y+h*.89,z+l*(.05+sweep*.22)],[x+s*l*.0148,y+h*.81,z+l*(.51+sweep*.13)],[x+s*l*.0148,y+h*.69,z+l*.55]]);
  }
  p.poly('#c4c9c5',[pt(-1,-.57,0),pt(1,-.57,0),pt(1,.04+sweep*.22,.975),pt(-1,.04+sweep*.22,.975)]);
}
function gear(p,x,y,z,r,count=1,dual=false){
  p.rod('#889397',[x,y,z],[x,r,z+.04*r],r*.24,r*.18);
  p.rod('#aeb5b2',[x,r*2.1,z+.09*r],[x,r,z+.04*r],r*.24,r*.23);
  if(count>1)p.rod('#778487',[x,r,z-r*.86],[x,r,z+(count-1)*r*1.72],r*.26);
  for(let i=0;i<count;i++)for(const side of dual?[-1,1]:[1]){
    const xx=x+(dual?side*r*.42:0),zz=z+(i-(count-1)*.5)*r*1.78;
    p.shape(new THREE.CylinderGeometry(1,1,1,16),colors.black,xx,r,zz,r,r*.57,r,0,0,Math.PI/2);
    p.shape(new THREE.CylinderGeometry(1,1,1,12),'#9aa3a1',xx+(dual?side:Math.sign(x)||1)*r*.30,r,zz,r*.52,r*.065,r*.52,0,0,Math.PI/2);
  }
}
function propeller(n,r) {
  const p=new Parts();p.ball('#a6b1b1',0,0,-r*.09,r*.147,r*.147,r*.24);
  for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n;
    const q=(rad,off,z)=>[r*(Math.sin(a)*rad+Math.cos(a)*off),r*(Math.cos(a)*rad-Math.sin(a)*off),r*z];
    p.poly('#333f42',[q(.08,-.04,0),q(.72,-.075,.012),q(.98,-.045,.022),q(1,.006,.026),q(.77,.058,.016),q(.15,.061,0)]);
    p.poly('#cfc8aa',[q(.90,-.055,.025),q(.98,-.045,.027),q(1,.006,.028),q(.91,.029,.026)]);
  }
  const m=p.finish(hardware);m.name='propeller';return m;
}
function makeHeli(spec,palette){
  const p=new Parts(),root=new THREE.Group(),L=spec.length,R=spec.radius,H=R*2.02;
  const profiles=[[-.46,.05,.05,.04],[-.41,.73,.72,.00],[-.29,1,1.02,0],[-.07,1.0,1.09,.03],[.04,.85,.93,.09],[.105,.42,.55,.17],[.14,.28,.31,.22],[.44,.12,.15,.61]];
  shell(p,profiles.map(([z,w,h,y])=>[z*L,w*R,h*R,0,H+y*R]),(k,j,n)=>Math.sin(j*2*Math.PI/n)<-.32?'#aebbc0':k<=2&&Math.sin(j*2*Math.PI/n)>-.21?colors.window:colors.ivory);
  for(const s of [-1,1]){
    p.poly(colors.window,[[s*.93*R,H+R*.12,-L*.34],[s*.74*R,H+R*.74,-L*.30],[s*.72*R,H+R*.78,-L*.21],[s*R,H+R*.10,-L*.21]]);
    p.poly(colors.window,[[s*R,H+R*.08,-L*.185],[s*.74*R,H+R*.76,-L*.185],[s*.70*R,H+R*.76,-L*.076],[s*.98*R,H+R*.10,-L*.063]]);
    p.rod(palette[0],[s*R*.94,H-.2*R,-L*.32],[s*R*.97,H-.21*R,-L*.04],R*.049);
    for(const zz of [-.28,-.025])p.rod('#969e98',[s*.66*R,H-.72*R,L*zz],[s*R*1.32,R*.10,L*zz],R*.09);
    p.rod('#6f7978',[s*R*1.32,R*.10,-.365*L],[s*R*1.32,R*.10,.055*L],R*.10);
    p.rod('#6f7978',[s*R*1.32,R*.10,-.365*L],[s*R*1.32,R*.25,-.39*L],R*.092,R*.066);
    wing(p,[0,H+.45*R,L*.33],[s*1.5*R,H+.50*R,L*.34],L*.065,L*.044,palette[0],colors.shadow);
  }
  p.ball('#a7b3b7',0,H+.93*R,-L*.10,.64*R,.5*R,.15*L);p.rod('#717d80',[0,H+R,-L*.15],[0,H+1.67*R,-L*.15],.105*R);
  fin(p,0,H+.39*R,L*.424,L*.085,R*1.54,palette[0],palette[1]);
  const rotor=new Parts(),RR=spec.span*.5,n=spec.blades||3;
  rotor.ball('#7e8b89',0,0,0,.22*R,.14*R,.22*R);
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n;
    const v=(rad,off,h)=>[RR*(rad*Math.cos(a)-off*Math.sin(a)),h,RR*(rad*Math.sin(a)+off*Math.cos(a))];
    rotor.poly('#49565a',[v(.03,-.015,0),v(.18,-.03,0),v(1,-.015,-.07*R),v(1,.027,-.07*R),v(.16,.036,0),v(.04,.015,0)]);
  }
  const m=rotor.finish(hardware);m.name='main rotor';m.position.set(0,H+1.70*R,-.15*L);root.add(m);
  const tail=propeller(spec.fenestron?8:3,.79*R);tail.name='tail rotor';tail.rotation.y=Math.PI/2;tail.position.set(.18*R,H+1.10*R,.449*L);root.add(tail);
  if(spec.fenestron)p.shape(new THREE.TorusGeometry(.78*R,.082*R,8,26),palette[0],.09*R,H+1.1*R,.449*L,1,1,1,0,Math.PI/2,0);
  root.add(p.finish(paint));return root;
}
function displayTitles(root,bodyY,R,L,operator,big){
  const name={DL:'DELTA',UA:'UNITED',AA:'American',AS:'Alaska'}[operator];
  if(!name||!big||typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=512;c.height=104;
  const g=c.getContext('2d');g.font=(operator==='AA'?'500':'bold')+' 74px Arial';g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=operator==='AA'?'#536b7c':'#263850';g.fillText(name,256,53,485);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const m=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  for(const sign of [-1,1]){const title=new THREE.Mesh(new THREE.PlaneGeometry(L*.137,R*.30),m);title.rotation.y=sign*Math.PI/2;title.position.set(sign*.917*R,bodyY+.529*R,-.23*L);root.add(title);}
}
function makeFixed(spec,palette,operator){
  const root=new THREE.Group(),p=new Parts(),gearParts=new Parts(),{kind:k,length:L,span:W,radius:R}=spec;
  const piston=['lowPiston','highPiston','pistonTwin'].includes(k),high=['highTwin','highTurbo','highPiston'].includes(k);
  const single=['lowPiston','highPiston','highTurbo','singleTurbo'].includes(k),twinProp=['twinTurbo','highTwin','pistonTwin'].includes(k);
  const turboprop=['twinTurbo','highTwin','highTurbo','singleTurbo'].includes(k),prop=single||twinProp;
  const rear=['regionalRear','business','trijet'].includes(k),biz=k==='business'||k==='trijet';
  const wide=k==='widebody'||k==='jumbo',big=!piston&&!biz&&!prop;
  const cy=R*(piston?1.84:prop?2.02:big?(spec.tall?2.06:1.85):1.86);
  const glass=colors.window;
  let fus=[[-.50,.055,.07,-.17],[-.492,.32,.28,-.145],[-.466,.58,.54,-.095],[-.43,.78,.73,-.07],[-.379,.934,.92,-.035],[-.323,1,1,0],[.18,1,1,0],[.265,.94,.94,.024],[.348,.694,.707,.15],[.42,.376,.393,.3],[.481,.113,.117,.42],[.508,.012,.018,.45]];
  if(piston||k==='highTurbo'){
    // Squared piston-cowl shoulders, steep windscreen and the raised cabin
    // section keep a Skyhawk and a Caravan recognizably different from jets.
    fus=[[-.50,.26,.36,-.15],[-.475,.62,.55,-.12],[-.40,.76,.59,-.08],[-.285,.83,.64,-.07],[-.228,.92,.93,.08],[-.153,1.0,1.06,.10],[.105,.98,1.02,.09],[.19,.78,.80,.11],[.32,.36,.39,.19],[.468,.12,.15,.29],[.507,.046,.084,.32]];
  }
  if(single){fus[0][1]=.25;fus[0][2]=.33;fus[1][1]=.53;fus[1][2]=.49;}
  shell(p,fus.map(([z,r,h,y])=>[L*z,R*r,R*h,0,cy+y*R]),(i,j,n)=>{
    const angle=2*Math.PI*(j+.5)/n,side=Math.sin(angle);
    if(side<-.67)return '#b6bfc0';if(side<-.43)return '#c6cfd0';
    if(!big&&side>-.34&&side<-.18)return palette[0];
    return colors.ivory;
  });
  const wingY=cy+R*(high?.80:-.53),rootZ=L*(piston?-.074:prop?-.043:-.062);
  function skin(s,z,angle,offset=.012){
    let i=1;while(i<fus.length-1&&fus[i][0]<z)i++;
    const a=fus[i-1],b=fus[i],u=THREE.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1);
    return [s*R*(THREE.MathUtils.lerp(a[1],b[1],u)+offset)*Math.cos(angle),cy+R*(THREE.MathUtils.lerp(a[3],b[3],u)+(THREE.MathUtils.lerp(a[2],b[2],u)+offset)*Math.sin(angle)),z*L];
  }
  function windscreen(s,corners,col){
    const sample=(a,b,u)=>[THREE.MathUtils.lerp(a[0],b[0],u),THREE.MathUtils.lerp(a[1],b[1],u)];
    function at(u,v){const a=sample(corners[0],corners[1],u),b=sample(corners[3],corners[2],u),w=sample(a,b,v);return skin(s,w[0],w[1],.025);}
    for(let j=0;j<4;j++)for(let k=0;k<4;k++)p.poly(col,[at(j/4,k/4),at((j+1)/4,k/4),at((j+1)/4,(k+1)/4),at(j/4,(k+1)/4)]);
  }
  for(const s of [-1,1]){
    const transition=z=>THREE.MathUtils.smoothstep(z,-.32,.39);
    for(let j=0;j<27;j++){
      const za=-.415+j*.845/27,zb=za+.845/27;
      const stripe=z=>-.30+.16*Math.sin((z+.46)*4.7)+.27*transition(z)**4;
      for(const [hi,lo,color] of [[.032,-.042,palette[0]],[-.054,-.079,palette[1]]]){
        p.poly(color,[skin(s,za,stripe(za)+hi),skin(s,zb,stripe(zb)+hi),skin(s,zb,stripe(zb)+lo),skin(s,za,stripe(za)+lo)]);
      }
    }
    const zDoor=prop?-.164:biz?-.309:-.319,zEnd=zDoor+(prop?.076:.048);
    const corners=[[zDoor,.62],[zEnd,.60],[zEnd+.003,-.50],[zDoor+.004,-.49],[zDoor,.62]];
    for(let j=1;j<corners.length;j++)for(let r=0;r<5;r++){
      const a=corners[j-1],b=corners[j],pt=u=>skin(s,a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,.013);
      p.rod('#9da5a4',pt(r/5),pt((r+1)/5),R*.008);
    }
    p.rod('#727c7b',skin(s,zEnd-.015,-.028,.025),skin(s,zEnd-.005,-.025,.025),.017*R);
    const sweep=prop||spec.straight?.025:rear?.108:k==='boeing'||wide?.142:.13;
    const rootChord=(piston?.205:prop?.19:.243)*L;
    const outer=[s*W*.5,wingY+W*(prop?.018:.044),sweep*L];
    const elbow=[s*W*.20,wingY+W*.010,(sweep*.31-.03)*L];
    wing(p,[s*R*.63,wingY,rootZ],elbow,rootChord,rootChord*.68,'#c4ced0',colors.shadow,false,true);
    wing(p,elbow,outer,rootChord*.68,rootChord*(prop?.34:.22),'#bdc9ca',colors.shadow,true,true);
    if(!prop&&!spec.straight&&!spec.tall){
      const h=spec.raked?.010:.030;
      wing(p,outer,[s*W*(spec.raked?.526:.510),outer[1]+h*W,outer[2]+L*.019],rootChord*.22,rootChord*.092,palette[0],palette[0]);
    }
    if(s===1)root.userData.tip=outer;
    p.rod(s<0?'#b55e53':'#548a70',[s*W*.490,outer[1]+.01*R,outer[2]],[s*W*.502,outer[1]+.04*R,outer[2]+.01*R],R*.038);
    if(high&&single)p.rod('#aab4b2',[s*R*.65,cy-.78*R,-L*.065],[s*W*.34,wingY+W*.015,rootZ+.028*L],R*.060);
    const finY=cy+R*.39,finH=R*(piston?2.52:prop?3.08:rear?3.73:3.35);
    const tailY=finY+((rear||k==='highTwin'||spec.type==='PC12')?finH*.90: k==='singleTurbo'||k==='twinTurbo'?finH*.59:R*.10);
    wing(p,[0,tailY,L*.338],[s*W*(piston?.187:.208),tailY+.14*R,L*(prop?.411:.453)],.144*L,.053*L,colors.ivory,colors.shadow);
    if(piston||k==='highTurbo'){
      const pane=(front,back,low,top)=>p.poly('#3d525d',[[s*.96*R,cy+low*R,front*L],[s*.71*R,cy+top*R,(front+.026)*L],[s*.70*R,cy+top*R,back*L],[s*.96*R,cy+low*R,(back+.007)*L]]);
      pane(-.207,-.081,.18,.86);pane(-.064,.047,.17,.85);if(k==='highTurbo')pane(.055,.131,.19,.74);
      p.poly('#506773',[[s*.072*R,cy+.68*R,-.295*L],[s*.57*R,cy+.63*R,-.283*L],[s*.70*R,cy+.94*R,-.179*L],[s*.10*R,cy+1.16*R,-.159*L]]);
      p.rod('#829093',[s*.966*R,cy+.13*R,-.187*L],[s*.966*R,cy+.13*R,.035*L],.022*R);
      p.rod('#5d696c',[s*.99*R,cy-.045*R,-.052*L],[s*.99*R,cy-.045*R,-.010*L],.025*R);
    }
    const windowCount=spec.windows||(biz?6:prop?4:23);
    for(let i=0;i<windowCount&&!piston&&k!=='highTurbo';i++){
      const t=windowCount===1?.5:i/(windowCount-1);
      const z=(-.292+t*(piston?.32:biz?.46:.504))*L,rad=(piston?.31:biz?.23:prop?.18:.116)*R;
      const loc=skin(s,z/L,.248,.007),w=Math.min(rad*(biz?1.35:.9),L*.184/windowCount);
      p.ball('#b2bdbc',loc[0],loc[1],z,.052*R,rad*1.02,w*1.025);
      p.ball(i%6===3?'#52636b':glass,loc[0]+s*.022*R,loc[1],z,.049*R,rad*.88,w*.90);
    }
    if(!piston&&k!=='highTurbo'){
      windscreen(s,[[-.449,1.53],[-.409,1.53],[-.380,.80],[-.405,.56]],'#344955');
      windscreen(s,[[-.401,.53],[-.377,.765],[-.348,.54],[-.357,.282]],'#425865');
      p.rod('#a3aaad',skin(s,-.443,1.543,.036),skin(s,-.409,1.543,.036),.017*R);
    }
    if(rear||!single){
      const mounts=k==='jumbo'?[.192,.342]:[rear?1.40*R/W:prop?.199:.197];
      for(const mount of mounts){
        const ex=mount*W*s,ey=rear?cy+.37*R:prop?wingY-.18*R:wingY-.59*R;
        const ez=rear?L*.303:wingY===cy?-.08*L:-.107*L+(mount>.3?.072*L:0);
        const er=R*(prop?.58:rear?.53:spec.neo?.79:.67),el=L*(prop?.153:rear?.174:.144);
        if(!rear&&!prop){
          const y=wingY-.076*R;
          for(const side of [-1,1]){
            const x=ex+side*er*.12;
            p.poly('#a1afb3',[[x,y,ez+.08*el],[x,y,ez+.83*el],[x,ey+.39*er,ez+.42*el],[x,ey+.61*er,ez-.31*el]]);
          }
        }
        if(!rear&&!prop)p.rod('#9ca9ad',[ex,wingY,ez+el*.09],[ex,ey,ez+el*.22],er*.20);
        if(rear)p.rod('#9ca9ad',[s*R*.76,cy+.27*R,ez],[ex,ey,ez],R*.13);
        shell(p,[[-.51,.79],[-.44,.96],[-.20,1],[.25,.91],[.50,.70]].map(([a,b])=>[ez+a*el,er*b,er*b,ex,ey]),i=>i===1?'#b7c3c3':i===4?'#9da9ad':colors.ivory,18);
        if(!twinProp){
          // Separate fan cowl rings, metallic nozzle and the dark hot section.
          for(const [dz,r,tint] of [[-.44,.963,'#697981'],[-.2,1.005,'#a2afaf'],[.25,.914,'#859091']]){
            p.shape(new THREE.TorusGeometry(er*r,er*.014,5,30),tint,ex,ey,ez+dz*el,1,1,1);
          }
          shell(p,[[.42,.55],[.54,.47],[.606,.39]].map(([d,r])=>[ez+el*d,er*r,er*r,ex,ey]),i=>i===1?'#404951':'#747e81',22);
          p.shape(new THREE.CircleGeometry(er*.39,20),'#27363d',ex,ey,ez+.607*el,1,1,1);
        }
        const intake=new THREE.CircleGeometry(er*.78,20);p.shape(intake,'#2c3940',ex,ey,ez-.511*el,1,1,1,0,Math.PI,0);
        p.ball('#6a777a',ex,ey,ez-.516*el,er*.18,er*.18,er*.19);
        p.shape(new THREE.CircleGeometry(er*.687,18),'#485156',ex,ey,ez+el*.501,1,1,1);
        p.ball('#7c8282',ex,ey,ez+el*.51,er*.31,er*.31,el*.12);
        if(!twinProp){
          for(let j=0;j<16;j++){const a=TAU*j/16,b=a+.26;
            p.poly('#69777a',[[ex+er*.16*Math.cos(a),ey+er*.16*Math.sin(a),ez-el*.517],[ex+er*.73*Math.cos(b),ey+er*.73*Math.sin(b),ez-el*.515],[ex+er*.69*Math.cos(b+.15),ey+er*.69*Math.sin(b+.15),ez-el*.516]]);
          }
          p.rod('#9ea7a8',[ex,ey+er,ez-.22*el],[ex,ey+er*.992,ez+.16*el],er*.025);
        }
        if(twinProp){const m=propeller(k==='highTwin'?6:4,1.75*R);m.position.set(ex,ey,ez-el*.515);root.add(m);}
      }
    }
    const gX=s*R*(piston?1.72:wide?2.41:prop?2.13:2.05),gZ=L*(prop?.042:.065);
    gear(gearParts,gX,wingY,gZ,R*(piston?.299:big?.28:.253),wide||spec.tall?2:1,big||biz);
  }
  const finH=R*(piston?2.52:prop?3.08:rear?3.73:3.35);
  fin(p,0,cy+R*.39,L*.391,L*(prop?.148:.186),finH,palette[0],palette[1],prop?.27:.66);
  if(k==='trijet'){
    const yy=cy+R*1.28,zz=L*.365,er=R*.45;
    shell(p,[[-.048,.85],[-.028,1],[.045,.71]].map(([z,b])=>[zz+L*z,er*b,er*b,0,yy]),()=>colors.ivory,18);
    p.shape(new THREE.CircleGeometry(er*.82,18),colors.black,0,yy,zz-L*.049,1,1,1,0,Math.PI,0);
  }
  if(k==='jumbo')p.ball(colors.ivory,0,cy+.71*R,-L*.23,.79*R,.64*R,.15*L);
  if(single){
    const m=propeller(piston?2:5,(piston?1.53:1.72)*R);m.position.set(0,cy-.13*R,-L*.503);root.add(m);
  }else if(big){
    gearParts.rod('#919d9f',[0,cy-.61*R,-L*.369],[0,.72*R,-L*.365],.09*R);
  }
  gear(gearParts,0,cy-.57*R,-L*(piston?.317:.351),R*(piston?.224:.202),1,big);
  p.rod('#c9cdc2',[0,cy+R*.94,-L*.135],[0,cy+R*1.19,-L*.123],R*.032,R*.014);
  if(k==='airbus'||k==='boeing'||wide||k.startsWith('regional')){
    for(const side of [-1,1])for(const zz of [-.323,.215]){
      const x=side*.996*R,z=zz*L;
      p.rod('#939f9f',[x,cy-.15*R,z],[x*.971,cy+.16*R,z],.014*R);
      p.rod('#a1aba9',[x*.97,cy+.16*R,z],[x*.82,cy+.565*R,z],.012*R);
      p.rod('#84918f',[x*.82,cy+.565*R,z],[x*.82,cy+.565*R,z+.41*R],.014*R);
      p.rod('#a4adab',[x*.82,cy+.565*R,z+.41*R],[x*.978,cy+.115*R,z+.41*R],.011*R);
    }
    displayTitles(root,cy,R,L,operator,big);
  }
  const holdZ=L*(rear?.196:.212),hingeY=cy+.20*R,doorH=R*.61,doorW=R*1.04;
  p.box('#333c3e',R*1.002,hingeY-doorH/2,holdZ,R*.016,doorH,doorW);
  const panel=new Parts();panel.box(colors.ivory,R*.008,-doorH*.50,0,R*.029,doorH*.966,doorW*.963);
  panel.box('#839292',R*.026,-doorH*.76,doorW*.23,R*.010,doorH*.051,doorW*.14);
  const door=panel.finish(paint);door.name='cargo access';door.position.set(R*1.015,hingeY,holdZ);root.add(door);
  root.add(p.finish(paint));
  const wheels=gearParts.finish(hardware);wheels.name='undercarriage';root.add(wheels);return root;
}
function unidentified(){
  const p=new Parts();const n=12,r=1.6;
  for(let i=0;i<n;i++){const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;p.rod('#c4b891',[r*Math.sin(a),.8,r*Math.cos(a)],[r*Math.sin(b),.8,r*Math.cos(b)],.058);}
  p.rod('#c4b891',[-.63,.8,0],[.63,.8,0],.042);p.rod('#c4b891',[0,.8,-.63],[0,.8,.63],.042);
  const root=new THREE.Group();root.add(p.finish(hardware));return root;
}
export function createAspenAircraft(type='',operator=''){
  const spec=airframeSpec(type),palette=bodyPalettes[operator]||['#557174','#9b957c'];
  const key=[spec.kind,spec.length,spec.span,spec.type&&(spec.confidence==='type-based'?spec.type:''),bodyPalettes[operator]?operator:''].join('|');
  if(!shapes.has(key)){
    const shape=spec.kind==='unknown'?unidentified():spec.kind==='helicopter'?makeHeli(spec,palette):makeFixed(spec,palette,operator);
    if(spec.kind!=='unknown'&&spec.kind!=='helicopter'){
      const size=new THREE.Box3().setFromObject(shape).getSize(new THREE.Vector3());
      shape.scale.set(spec.span/size.x,spec.height?spec.height/size.y:1,spec.length/size.z);
    }
    shapes.set(key,shape);
  }
  const shell=shapes.get(key).clone(true),root=new THREE.Group();root.add(shell);
  const gear=shell.getObjectByName('undercarriage'),props=shell.children.filter(x=>x.name==='propeller');
  const rotor=shell.getObjectByName('main rotor'),tail=shell.getObjectByName('tail rotor'),cargo=shell.getObjectByName('cargo access');
  const beacons=addRecognitionLights(shell,spec);
  let last=null,angle=0;
  root.name=spec.name;root.userData.modelConfidence=spec.confidence;root.userData.type=spec.type;root.userData.modelName=spec.name;
  root.userData.animate=(time,state={})=>{
    const down=Number.isFinite(state.gear)?THREE.MathUtils.clamp(state.gear,0,1):state.ground===true?1:0;
    shell.rotation.set(Number.isFinite(state.pitch)?state.pitch:0,0,Number.isFinite(state.bank)?state.bank:0,'YXZ');
    if(gear){
      const fixed=['highPiston','lowPiston','highTurbo'].includes(spec.kind),u=fixed?1:down;
      gear.visible=u>.01;gear.position.y=spec.radius*(1-u);gear.scale.y=.47+.53*u;
    }
    if(cargo)cargo.rotation.z=1.83*THREE.MathUtils.clamp(state.cargoDoor||0,0,1);
    const running=Number.isFinite(state.power)?THREE.MathUtils.clamp(state.power,0,1):state.ground&&!(state.speed>1)?0:1;
    const dt=last===null?0:Math.max(0,Math.min(time-last,1));last=time;
    angle=(angle+dt*running*propRate(spec.kind))%(Math.PI*2);
    for(const m of props)m.rotation.z=angle;
    if(rotor)rotor.rotation.y=angle;if(tail)tail.rotation.x=angle*4.3;
    if(beacons){beacons.visible=!state.ground||running>.04;beacons.material.uniforms.clock.value=time%200;}
  };
  return root;
}
function propRate(kind){return kind==='highPiston'||kind==='lowPiston'?38:54;}

function addRecognitionLights(root,spec){
  if(spec.kind==='unknown')return null;
  const heli=spec.kind==='helicopter',R=spec.radius,L=spec.length,W=spec.span;
  const high=['highTwin','highPiston','highTurbo'].includes(spec.kind);
  const wingY=root.userData.tip?.[1]??(heli?R*2.9:R*(high?2.83:1.36)+W*.027);
  const wingZ=root.userData.tip?.[2]??(high||spec.kind==='lowPiston'||spec.kind==='singleTurbo'?.025:.13)*L;
  const wingX=root.userData.tip?.[0]??(heli?R*1.06:W*.495);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([-wingX,wingY,wingZ,wingX,wingY,wingZ,0,R*2.9,-L*.035,0,R*2.25,L*.46,-wingX,wingY,wingZ+.04,wingX,wingY,wingZ+.04],3));
  g.setAttribute('channel',new THREE.Float32BufferAttribute([0,1,2,3,4,4],1));
  const m=new THREE.ShaderMaterial({uniforms:{clock:{value:0},lensSize:{value:Math.max(.18,R*.23)}},depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
    vertexShader:`attribute float channel;uniform float clock,lensSize;varying vec3 tint;varying float strength;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float beat=fract(clock*.93);
        strength=channel==2.?pow(max(0.,cos(clock*5.75)),9.):channel==4.?(1.-smoothstep(.015,.052,min(abs(beat-.13),abs(beat-.29)))):.88;
        tint=channel==0.||channel==2.?vec3(1.,.075,.038):channel==1.?vec3(.055,.95,.37):vec3(.91,.95,1.);
        gl_PointSize=clamp((4.8+590.*lensSize*length(modelViewMatrix[0].xyz)/max(1.,-mv.z))*(.38+.88*strength),1.,19.);}`,
    fragmentShader:`varying vec3 tint;varying float strength;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>=1.||strength<.01)discard;float a=exp(-6.*r*r)*(1.-r);gl_FragColor=vec4(tint*3.1,a*strength);}`});
  const dots=new THREE.Points(g,m);dots.name='Navigation, strobe and anti-collision lenses';root.add(dots);return dots;
}
