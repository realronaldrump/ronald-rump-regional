import * as THREE from 'three';
import { Kit, TAU, random, canvasTexture } from './terminal-kit.js';

const cream='#ffe0a1',dark='#38474c',aluminum='#909f9e';
export function buildArchitecture(k,signs,{shellPlan,wood,concrete}){
  const line=(a,b,d,col=aluminum)=>k.beam(a,b,d,d,col,k.metal,true),rnd=random(77434);
  // Gentle pools beneath pendant shades delineate the lounge aisle at medium viewing distances.
  const shade=new THREE.ConeGeometry(.24,.18,14,1,true);
  for(const [i,x] of [-27.4,-22.5,-14.8,-5.7,.9,7.4,13.2,19.3,25.9,30.0].entries()){
    const z=Math.max(32.03+(i%2)*.50,shellPlan.apronEdge(x)+.65),ceiling=4.68,y=4.32+(i%2)*.08;
    line([x,ceiling,z],[x,y+.09,z],.016,dark);
    k.emit(shade,k.metal,x,y,z,1,1,1,'#7e7568');
    k.cyl(x,y-.082,z,.20,.025,cream,k.lit);
  }
  // Retail shelves and booths around the edges keep the pedestrian circulation spine clear.
  for(const base of [-29.4,-7.2,18.6]){
    const z=Math.max(30.25,shellPlan.apronEdge(base-.98)+.39,shellPlan.apronEdge(base+.98)+.39);
    k.box(base,3.46,z,1.94,1.37,.38,'#423d3b',wood);
    for(let h=0;h<4;h++){
      const y=2.91+h*.295;k.box(base,y,z+.11,1.85,.045,.34,'#af9070',wood);
      for(let j=0;j<12;j++){const hei=.135+rnd()*.13;
        k.box(base-.82+j*.146,y+.022+hei/2,z+.245,.082+rnd()*.035,hei,.098,['#9b6659','#b8a677','#677c7a','#b6a68f','#647181'][Math.floor(rnd()*5)]);
      }
    }
  }
  // A realistic fully fenced transformer bay fills one side of the below-grade service section.
  k.box(-15.9,-4.51,58.92,7.97,.24,4.65,'#a5a094',concrete);
  for(const xx of [-18.1,-15.2]){
    k.box(xx,-3.89,58.73,1.50,1.06,1.42,'#617b75',k.metal);
    k.box(xx,-3.32,58.73,1.64,.11,1.52,'#83948b',k.metal);
    for(let j=0;j<12;j++)for(const zz of [-.79,.79])k.box(xx-.68+j*.125,-3.88,58.73+zz,.066,.8,.37,'#697e78',k.metal);
    for(let j=0;j<3;j++){
      const bx=xx-.42+j*.42;k.cyl(bx,-3.06,58.73,.051,.42,'#6c6960');
      for(let d=0;d<5;d++)k.cyl(bx,-3.22+d*.07,58.73,.098-d*.006,.034,'#b7b5a3',k.metal);
      line([bx,-2.86,58.73],[bx,-2.66,58.73],.032,'#ac8d64');
      line([bx,-2.66,58.73],[bx+.22,-2.69,59.31],.028,'#877660');
      line([bx+.22,-2.69,59.31],[bx+.45,-2.59,60.15],.028,'#877660');
    }
  }
  for(const xx of [-19.63,-12.28]){
    for(const zz of [56.86,60.96])k.box(xx,-3.76,zz,.072,1.46,.072,aluminum,k.metal);
    for(const h of [-4.35,-3.58,-3.08])line([xx,h,56.9],[xx,h,60.94],.041,'#8d9890');
    for(let j=0;j<14;j++)line([xx,-4.32,56.97+j*.283],[xx,-3.12,56.97+j*.283],.026,'#8b9890');
  }
  signs.add('HIGH VOLTAGE',-15.89,-3.45,59.72,1.05,.22,{bg:'#9c8c59',fg:'#322f2a'});
}
function flightDisplays(k){
  const root=k.parent,canvas=canvasTexture(1024,512,()=>{}),c=canvas.image.getContext('2d'),mat=new THREE.MeshBasicMaterial({map:canvas,toneMapped:false});
  for(const [x,y,z,w,h] of [[-.6,4.06,29.72,2.7,1.27],[-25.1,1.75,36.83,2.67,1.30],[25.4,1.8,36.84,2.3,1.1]]){
    k.box(x,y,z-.105,w+.12,h+.12,.15,'#26343b',k.metal);
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);mesh.position.set(x,y,z);root.add(mesh);
  }
  let lastKey='';
  const displayClock=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  return (t,flights,liveClock)=>{
    const key=flights.slice(0,3).map(f=>[f.callsign,f.id,f.phase,f.gate].join('/')).join('|')+(liveClock?Math.floor(Date.now()/60000):Math.floor(t/60));
    if(lastKey===key)return;lastKey=key;
    c.fillStyle='#172d35';c.fillRect(0,0,1024,512);c.fillStyle='#e3ba73';c.fillRect(0,0,12,512);
    c.textBaseline='middle';c.fillStyle='#e1e6dc';c.font='bold 46px sans-serif';c.fillText('FLIGHT INFORMATION',41,52);
    c.font='bold 29px monospace';c.fillText(flights[0]?.source==='observed'?'ADS-B':flights.length?'SIM':'ASE',864,52);
    c.font='23px monospace';c.fillStyle='#96afb4';c.fillText('FLIGHT',43,133);c.fillText('GATE',400,133);c.fillText('STATUS',563,133);
    for(let i=0;i<3;i++){
      const row=198+i*92,f=flights[i];c.fillStyle=i%2?'#203940':'#243f44';c.fillRect(25,row-33,972,69);
      c.fillStyle='#d6dfce';c.font='bold 34px monospace';c.fillText(f?.callsign||f?.id||'—',44,row);
      c.fillText(f?.gate||'—',403,row);c.font='27px sans-serif';c.fillStyle=f?.phase==='Boarding'?'#b3dfa6':'#dfc18b';c.fillText((f?.phase||(f?(f.ground?'Surface':'Airborne'):'')).toUpperCase(),564,row,402);
    }
    const minute=17*60+8+Math.floor(t/60),hr=Math.floor(minute/60)%24;c.font='24px monospace';c.fillStyle='#a9bec0';c.fillText(liveClock?displayClock.format(new Date()):(hr%12||12)+':'+String(minute%60).padStart(2,'0')+' '+(hr<12?'AM':'PM')+' MST',40,473);canvas.needsUpdate=true;
  };
}
export function terminalSystems(k,signs) {
  const displays=flightDisplays(k),fans=[];
  // Twin air-handling blowers and their removable guards in the exposed plant room.
  for(const x of [17.5,20.13]){
    const cy=-1.57,cz=36.84;
    k.box(x,cy,cz,2.28,2.18,.94,'#728179',k.metal);k.box(x,cy,cz+.48,2.0,1.93,.08,'#374144');
    k.cyl(x,cy-1.28,cz,.08,.46,'#839086');k.box(x,cy+1.14,cz,1.51,.22,.64,'#8e988c',k.metal);
    const fan=new THREE.Group();fan.position.set(x,cy,cz+.56);k.parent.add(fan);
    const fk=new Kit(fan);for(let i=0;i<7;i++){const a=i*TAU/7;
      fk.ball(.45*Math.cos(a),.45*Math.sin(a),0,.80,.225,.083,'#8c9e9a',fk.metal,[0,0,a+.41]);}
    fk.ball(0,0,.055,.28,.28,.11,'#62746e',fk.metal);fk.draw();fans.push(fan);
    for(let j=-7;j<=7;j++){const yy=j*.104,w=Math.sqrt(.83*.83-yy*yy);
      k.beam([x-w,cy+yy,cz+.65],[x+w,cy+yy,cz+.65],.027,.027,'#a0a79b',k.metal,true);}
    for(const dx of [-.82,.82])for(const dy of [-.81,.81])k.ball(x+dx,cy+dy,cz+.61,.067,.067,.041,'#a3a89a');
    signs.add('AHU '+(fans.length===1?'01':'02'),x,cy+.95,cz+.555,.66,.15,{bg:'#52665e',fg:'#d9d7bc'});
  }
  return (t,flights,distance,liveClock)=>{displays(t,flights,liveClock);if(distance<80)fans.forEach((f,i)=>{f.rotation.z=t*(3.8+i*.43);});};
}
