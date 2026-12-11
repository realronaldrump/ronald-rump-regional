// North-up traffic display. Observed trail dots are recorded only on distinct
// source timestamps. The sweep is the scope's refresh indicator, not evidence
// of a radar observation between ADS-B reports.
import * as T from 'three';
import {positionSource,reportAge} from './aspen-feed.js';
import {runwayEnds} from './aspen-projection.js';
export function createAspenScope(){
  const cv=document.createElement('canvas');cv.width=cv.height=640;const g=cv.getContext('2d',{alpha:false});
  const texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  const map=document.querySelector('#radar-scope');map.width=map.height=512;
  const ranges=[.25,.5,1,2,8,16,32];let ri=ranges.length-1,selected=null,visible=[],last=-Infinity,features=[],onPick=()=>{};
  const tails=new Map(),radius=276,C=320;
  const pt=(x,z)=>[C+x*radius/(ranges[ri]*1852),C+z*radius/(ranges[ri]*1852)];
  function line(p,color,width=1){
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();p.forEach((a,i)=>{const q=pt(a[0],a[1]);i?g.lineTo(...q):g.moveTo(...q);});g.stroke();
  }
  function select(a){selected=a.id;onPick(a);last=-Infinity;}
  function paint(now,data,feed){
    g.fillStyle='#0a1e22';g.fillRect(0,0,640,640);g.save();g.beginPath();g.arc(C,C,radius,0,2*Math.PI);g.clip();
    g.fillStyle='#112c2f';g.fillRect(0,0,640,640);
    for(let i=1;i<=4;i++){g.strokeStyle='#334f50';g.lineWidth=1.3;g.beginPath();g.arc(C,C,radius*i/4,0,Math.PI*2);g.stroke();}
    for(let k=0;k<36;k++){
      const a=k*Math.PI/18,inner=k%3===0?.945:.978;
      g.strokeStyle='#789389';g.beginPath();g.moveTo(C+Math.sin(a)*radius*inner,C-Math.cos(a)*radius*inner);g.lineTo(C+Math.sin(a)*radius,C-Math.cos(a)*radius);g.stroke();
    }
    for(const f of features)line(f.points,f.kind==='apron'?'#486461':'#415859',1);
    line(runwayEnds,'#a3b4a6',2.5);const q=pt(...runwayEnds[0]);g.fillStyle='#b0bfad';g.font='15px monospace';g.fillText('ASE',q[0]+6,q[1]+2);
    const sweep=now%4*Math.PI*.5-Math.PI*.5;
    for(let i=0;i<12;i++){
      const a=sweep-i*.032;g.fillStyle='rgba(122,215,156,'+(.080*(1-i/12))+')';g.beginPath();g.moveTo(C,C);g.arc(C,C,radius,a-.034,a);g.closePath();g.fill();
    }
    visible=[];
    for(const a of data){
      if(!a.position)continue;
      const [x,y]=pt(a.position.x,a.position.z);if(Math.hypot(x-C,y-C)>radius-2)continue;
      visible.push({x,y,a});
      const synthetic=a.source==='simulated',lastFix=a.source==='last',col=lastFix?'#a6b6c9':synthetic?'#eac17a':'#9de1bf';g.fillStyle=col;g.strokeStyle=col;
      for(const v of tails.get(a.id)?.points||[]){const t=pt(v.x,v.z);g.globalAlpha=.33;g.fillRect(t[0]-1.5,t[1]-1.5,3,3);}g.globalAlpha=1;
      if(lastFix){g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.stroke();}else if(synthetic)g.strokeRect(x-3.5,y-3.5,7,7);else {g.beginPath();g.arc(x,y,3.5,0,Math.PI*2);g.fill();}
      if(a.id===selected)g.strokeRect(x-8,y-8,16,16);
      if(Number.isFinite(a.heading)&&a.speed>3){const r=a.heading*Math.PI/180;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(r)*13,y-Math.cos(r)*13);g.stroke();}
    }
    const placed=[];
    for(const v of visible.sort((a,b)=>a.y-b.y)){
      const x=v.x>C+180?v.x-96:v.x+11;let y=v.y-7;
      for(const p of placed)if(Math.abs(p.x-x)<105&&Math.abs(y-p.y)<21)y=p.y+21;
      placed.push({x,y});g.strokeStyle='#59746b';g.beginPath();g.moveTo(v.x,v.y);g.lineTo(x,y+2);g.stroke();
      g.fillStyle=v.a.source==='simulated'?'#e5be7a':'#c4e3ce';g.font='bold 18px monospace';g.fillText(v.a.callsign+(v.a.source==='last'?' LAST':''),x,y);
    }
    g.restore();g.font='18px monospace';g.fillStyle='#bed0be';g.textAlign='center';g.fillText('N',C,28);g.fillText('S',C,625);g.textAlign='left';
    g.font='14px monospace';g.fillText(ranges[ri]+' NM',12,27);g.fillText(feed==='live'?'TRACKS':feed.toUpperCase(),16,619);
    texture.needsUpdate=true;map.getContext('2d').drawImage(cv,0,0,512,512);
  }
  function hit(u,v){let best=null,d=48;for(const s of visible){const dist=Math.hypot(s.x-u*640,s.y-v*640);if(dist<d){best=s;d=dist;}}if(best)select(best.a);}
  map.addEventListener('click',e=>{const r=map.getBoundingClientRect();hit((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);});
  return {texture,hit,setMode(mode){ri=mode==='real'?ranges.length-1:3;last=-Infinity;document.querySelector('#radar-range').textContent=ranges[ri]+' NM';},setMap(fs){features=fs.filter(x=>['taxiway','apron'].includes(x.kind));},onSelect(fn){onPick=fn;},
    range(){ri=(ri+1)%ranges.length;last=-Infinity;return ranges[ri]+' NM';},
    next(data){if(!data.length)return;const a=data[(data.findIndex(o=>o.id===selected)+1)%data.length];
      const nm=Math.hypot(a.position.x,a.position.z)/1852;if(nm>ranges[ri])ri=ranges.findIndex(n=>n>=nm);if(ri<0)ri=ranges.length-1;
      document.querySelector('#radar-range').textContent=ranges[ri]+' NM';select(a);},
    update(now,data,feed,active){if(now-last<(active?.10:.85))return;last=now;
      const present=new Set(data.map(a=>a.id));for(const id of tails.keys())if(!present.has(id))tails.delete(id);
      for(const a of data){const time=a.source==='simulated'?(a.sampleClock??Math.floor(now/4)*4):a.seen;let tail=tails.get(a.id);
        if(!tail){tail={at:-Infinity,points:[]};tails.set(a.id,tail);}
        if(time>tail.at){tail.points.push({x:a.position.x,z:a.position.z});tail.at=time;if(tail.points.length>6)tail.points.shift();}}
      paint(now,data,feed);const a=data.find(o=>o.id===selected);
      document.querySelector('#radar-selection').textContent=a?[a.callsign,a.source==='simulated'?'Simulated':a.source==='last'?'Last · '+reportAge(a.seen,now):positionSource(a),Number.isFinite(a.altFt)?Math.round(a.altFt).toLocaleString('en-US')+' ft':null,Number.isFinite(a.speed)?Math.round(a.speed)+' kt':null].filter(Boolean).join(' · '):'';
    }
  };
}
