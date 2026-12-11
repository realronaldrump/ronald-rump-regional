import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createMiniatureAspen} from './miniature-aspen.js';
import {eveningEvents} from './evening-events.js';
import {createTowerAudio} from './tower-radio.js';
import {createAspenTraffic} from './aspen-traffic.js';
import {createAspenScope} from './aspen-scope.js';
import {createAspenAmbience} from './aspen-ambience.js';
import {icon} from './interface.js';
import {createLastFixPreview,wideMarker} from './arrival-state.js';
import {createAspenUI} from './aspen-ui.js';
import {lightStudio} from './studio.js';
import {createLighting} from './alpine-light.js';
import {apronPose,flightOffset,nextShot} from './airfield-cameras.js';
import {createOptics} from './optics.js';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),$=q=>document.querySelector(q);
const clamp=T.MathUtils.clamp;
const linkedViews=new Set(['terminal','departures','tower','runway','apron','checkin','baggage','utilities']);
let inspection;
export const inspectAspen=()=>inspection;

export async function startAspen(params){
  const canvas=$('#scene'),scene=new T.Scene(),camera=new T.PerspectiveCamera(32,innerWidth/innerHeight,.07,1800);
  // MSAA is applied once on the main HDR target in optics.js.
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
  const pixelCap=Math.min(devicePixelRatio,1.65);renderer.setPixelRatio(pixelCap);renderer.setClearColor(0x111b24,0);
  renderer.setSize(innerWidth,innerHeight,false);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.81;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  lightStudio(scene,renderer);
  const lighting=createLighting(scene,renderer,params.get('light'));
  const draw=createOptics(renderer),radar=createAspenScope(),sound=createAspenAmbience();
  const geo=await createMiniatureAspen(scene,renderer,radar.texture);
  radar.setMap(geo.survey.features);const observed=createAspenTraffic(new T.Group(),geo.survey.groundHeight);
  const caption=$('#radio-caption');
  const radio=createTowerAudio(s=>{caption.hidden=!s;caption.textContent=s;});
  let listenOn=false,radioChannel='TWR',eventTrack=null;
  let mode='real',run=true,speed=1,auto=!matchMedia('(prefers-reduced-motion: reduce)').matches,held=false,lastInput=performance.now(),previous=0;
  let view='valley',focusId=null,targetId=null,tween=null,pitch=0,yaw=0,scopeOpen=false,zoom=64,frameId=0;
  let viewBeforeTower=null,all=[],scopeRecords=[],lastUI=-1,lastLabels=-1,time=0,shadowClock=0,low=0,resolution=1;
  const travelBefore=v(),direction=v(),tmp=v(),look=v(),dragOrigin=new T.Vector2(),pointers=new Map();
  $('#orbit').setAttribute('aria-pressed',String(auto));
  const tour=$('#tour');
  let directing=false,shotNumber=0,shotEnd=0,shotTitle='',lastSubject=null,orbitElapsed=0;
  let pinching=0,pickable=false,lastTap=0,tapX=0,tapY=0;
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.10;controls.rotateSpeed=.61;controls.zoomSpeed=.88;controls.zoomToCursor=true;
  controls.minDistance=2.6;controls.maxDistance=1600;controls.maxTargetRadius=1200;controls.minPolarAngle=.045;controls.maxPolarAngle=Math.PI*.489;controls.autoRotateSpeed=.095;
  controls.addEventListener('start',()=>{stopTour();held=true;tween=null;lastInput=performance.now();});
  controls.addEventListener('end',()=>{held=false;lastInput=performance.now();});controls.listenToKeyEvents(canvas);
  const track=key=>all.find(a=>a.id===key);
  const preview=createLastFixPreview(scene);
  function collectTraffic(epoch=Date.now()/1000){
    // Historical pins are selectable but never passed to scene physics, the
    // ambient engine mixer, runway occupancy, or stand assignment.
    const pins=observed.lastKnown.map(fix=>{
      const position=geo.observedProjection.project(fix,v());
      return {...fix,position};
    });
    preview.update(track(focusId),pins.find(a=>a.id===focusId),epoch);
    all=geo.observed.concat(pins,mode==='mixed'?geo.simulated:[]);
    scopeRecords=observed.aircraft.concat(observed.lastKnown,mode==='mixed'?geo.radarSynthetic:[]);
  }
  function updateUrl(eventKey=null){
    const u=new URL(location.href);if(eventKey)u.searchParams.set('event',eventKey);else u.searchParams.delete('event');u.searchParams.set('mode',mode);
    if(linkedViews.has(view))u.searchParams.set('view',view);else u.searchParams.delete('view');
    history.replaceState(null,'',u.pathname+u.search+u.hash);
  }
  function setExteriorLens(){
    // Stay in the clear spot at the curb on a phone. Backing the camera away
    // to fit the gable would put it inside the buildings across the loop.
    const fit=['departures','checkin','baggage','utilities'].includes(view)?Math.min(1,camera.aspect/.92):1;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(16))/fit));
    camera.updateProjectionMatrix();
  }
  function positionAt(target,offset,snap=false,id=null){
    setExteriorLens();
    const dest=target.clone(),startEye=camera.position.clone(),startTarget=controls.target.clone();
    if(snap){controls.target.copy(dest);camera.position.copy(dest).add(offset);camera.lookAt(dest);controls.update();tween=null;}
    else {
      const travel=camera.position.distanceTo(tmp.copy(dest).add(offset));
      tween={dest,offset:offset.clone(),startEye,startTarget,at:performance.now(),id,
        duration:directing?2350:1160,lift:Math.min(48,travel*.22)};
    }
    orbitElapsed=0;
    lastInput=performance.now();
  }
  function showDrawer(visible){scopeOpen=visible;$('#radar-drawer').hidden=!visible;$('#scope-open').setAttribute('aria-expanded',String(visible));}
  function listen(on){listenOn=on;$('#listen').setAttribute('aria-pressed',String(on));$('#listen').title=on?'Mute modeled airfield sound':'Enable modeled airfield sound';$('#listen').setAttribute('aria-label',$('#listen').title);}
  function leaveTower(){if(view!=='tower')return;sound.leave();radio.leave();pointers.clear();targetId=null;$('#tower-instruments').hidden=true;
    controls.enabled=true;camera.fov=32;camera.updateProjectionMatrix();if(viewBeforeTower){controls.target.copy(viewBeforeTower.target);camera.position.copy(viewBeforeTower.eye);controls.update();}
  }
  function enterTower(gesture){
    if(view!=='tower')viewBeforeTower={eye:camera.position.clone(),target:controls.target.clone()};
    view='tower';focusId=null;tween=null;controls.enabled=false;controls.autoRotate=false;
    const f=geo.towerDirection.clone().normalize();pitch=Math.asin(f.y);yaw=Math.atan2(f.x,-f.z);targetId=null;lastInput=performance.now();
    zoom=innerWidth<600?76:65;camera.fov=zoom;camera.near=.028;camera.far=1600;camera.updateProjectionMatrix();camera.position.copy(geo.towerEye);camera.lookAt(look.copy(geo.towerEye).add(f));$('#tower-instruments').hidden=false;
    showDrawer(false);listen(mode==='mixed'?radio.enter(gesture):sound.enter(gesture));
  }
  function setView(which,snap=false,gesture=true){
    eventTrack=null;if(which==='tower')enterTower(gesture);
    else{
      leaveTower();view=which;focusId=null;
      const p=which==='valley'?geo.valleyPose(camera.aspect,32):which==='terminal'?geo.terminalPose(camera.aspect):which==='apron'&&(all.length||mode==='real')?apronPose(all):geo.targets[which];
      const scale=which==='runway'?Math.max(1,.64/camera.aspect):which==='apron'?Math.max(1,.92/camera.aspect):1;
      positionAt(p.target,p.offset.clone().multiplyScalar(scale),snap);
    }
    ui.select(which);updateUrl();
  }
  let followingPin=false;
  function follow(id){
    const a=track(id);if(!a)return;
    if(view==='tower'){
      targetId=id;lastInput=0;return;
    }
    followingPin=wideMarker(a);
    view='flight';focusId=id;travelBefore.copy(a.position);ui.select('');
    eventTrack=null;
    positionAt(a.position,flightOffset(a,camera.aspect),false,id);updateUrl();
  }
  function frameTraffic(){
    stopTour();leaveTower();eventTrack=null;focusId=null;view='traffic';ui.select('');const bb=new T.Box3();
    const base=geo.targets.runway.target;bb.expandByPoint(base);for(const a of all)bb.expandByPoint(a.position);
    if(!all.length){setView('valley');return;}
    const target=bb.getCenter(v()),size=bb.getSize(v());
    const span=Math.max(230,size.x,size.z,size.y*1.4),dist=span*1.15/(2*Math.tan(T.MathUtils.degToRad(33*.5))*Math.min(1,camera.aspect));
    positionAt(target,v(.36,.97,.58).normalize().multiplyScalar(Math.max(250,dist)));updateUrl();
  }
  function setMode(value,gesture=true){
    stopTour();const next=value==='real'?'real':'mixed',was=mode;mode=next;geo.setMixed(mode==='mixed');
    if(mode==='real'){
      const needsOverview=track(focusId)?.source==='simulated'||view==='event'||eventTrack;
      if(track(targetId)?.source==='simulated')targetId=null;
      collectTraffic();eventTrack=null;
      if(needsOverview)setView('valley');
    }
    const tune=$('#tune');
    tune.disabled=mode==='real';
    tune.innerHTML=mode==='real'?'<span>Live</span>':'<span>'+(radioChannel==='TWR'?'118.85':'121.90')+'</span>';
    tune.title=mode==='mixed'?'Tune simulated tower / ground radio':'Aircraft reports via Aspen Flight Tracker';
    tune.setAttribute('aria-label',tune.title);
    if(view==='tower'&&was!==mode){const wanted=listenOn;sound.leave();radio.leave();const engine=mode==='mixed'?radio:sound;
      let state=engine.enter(gesture&&wanted);if(state!==wanted)state=engine.toggle();listen(state);}
    radar.setMode(mode);ui.setMode(mode);lastUI=lastLabels=-1e5;updateUrl();
  }
  function jump(key){
    stopTour();const event=eveningEvents[key];if(!event)return;
    leaveTower();if(mode!=='mixed')setMode('mixed');geo.jump(event.time);
    if(!run)$('#play').click();
    view='event';focusId=null;targetId=null;eventTrack=event.track||null;auto=false;$('#orbit').setAttribute('aria-pressed','false');ui.select('');
    const w=geo.winter[eventTrack],target=w?v(w.x,w.y+.7,w.z):v(...event.target),offset=w?v(-13,6,12):v(...event.eye).sub(v(...event.target));
    positionAt(target,offset.multiplyScalar(Math.max(1,.68/camera.aspect)),true);travelBefore.copy(target);updateUrl(key);
  }
  // Leave the exit and flight provenance visible while the tour plays.
  // Pointer movement, a touch or keyboard navigation restores every control.
  const atlas=$('#atlas');
  let fadeTimer;
  function wakeControls(){
    clearTimeout(fadeTimer);
    atlas.classList.remove('watching');
    if(directing)fadeTimer=setTimeout(()=>{
      if(directing&&$('#board').hidden)atlas.classList.add('watching');
    },5200);
  }
  for(const event of ['pointermove','pointerdown','keydown','focusin'])
    addEventListener(event,wakeControls,{passive:true});
  function stopTour(){
    if(!directing)return;
    directing=false;shotTitle='';tour.setAttribute('aria-pressed','false');wakeControls();lastUI=-1e5;
  }
  function advanceShot(){
    const shot=nextShot(all,mode==='mixed'?geo.winter:null,shotNumber++,lastSubject);
    shotTitle=shot.label||'';lastUI=-1e5;
    if(shot.id)follow(shot.id);
    else if(shot.view)setView(shot.view);
    else{
      view='detail';ui.select('');focusId=null;eventTrack=shot.track||null;
      const w=geo.winter[eventTrack];
      const target=w?v(w.x,w.y+.65,w.z):shot.target;
      const offset=w?v(-14,5,8):shot.offset;
      positionAt(target,offset.multiplyScalar(Math.max(1,.68/camera.aspect)));
      travelBefore.copy(target);updateUrl();
    }
    if(shot.id||shot.track||shotNumber%2===1)lastSubject=shot.id||shot.track||null;
    shotEnd=time+13;
  }
  tour.onclick=()=>{
    if(directing){stopTour();return;}
    leaveTower();view='detail';directing=true;shotNumber=0;lastSubject=null;
    tour.setAttribute('aria-pressed','true');wakeControls();advanceShot();
  };
  const ui=createAspenUI({view:key=>{stopTour();setView(key);},mode:setMode,
    follow:id=>{stopTour();follow(id);},jump,frame:frameTraffic,orbit:()=>{stopTour();auto=!auto;lastInput=0;return auto;},
    speed:()=>speed=speed===1?2:speed===2?4:speed===4?8:1,play:()=>{run=!run;radio.setPlaying(run);return run;}});
  const range=$('#radar-range');range.textContent='32 NM';range.onclick=()=>range.textContent=radar.range();
  $('#scope-open').onclick=()=>showDrawer(!scopeOpen);$('#radar-target').onclick=()=>radar.next(scopeRecords);radar.onSelect(a=>follow(a.id));
  $('#tune').onclick=()=>{if(mode==='mixed'){radioChannel=radio.tune();$('#tune').querySelector('span').textContent=radioChannel==='TWR'?'118.85':'121.90';}};
  $('#listen').onclick=()=>listen(mode==='mixed'?radio.toggle():sound.toggle());
  $('#radio-caption').hidden=true;$('#play').title='Pause simulated traffic';
  function resize(){
    renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    if(view!=='tower')setExteriorLens();
    if((view==='apron'||view==='runway')&&!held)setView(view,true);
    if(focusId&&track(focusId)&&!held){
      const current=track(focusId);
      positionAt(current.position,flightOffset(current,camera.aspect),true);
      travelBefore.copy(current.position);
    }
    if(view==='terminal'&&!held){const p=geo.terminalPose(camera.aspect);positionAt(p.target,p.offset,true);}
    if(view==='valley'&&!held){const p=geo.valleyPose(camera.aspect,camera.fov);positionAt(p.target,p.offset,true);}
  }
  const ray=new T.Raycaster();
  function hit(e){
    const rect=canvas.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-(e.clientY-rect.top)/rect.height*2},camera);
    if(view==='tower'){
      const panels=[];scene.traverseVisible(o=>{if(o.isMesh&&o.material?.map===radar.texture)panels.push(o);});
      const h=ray.intersectObjects(panels,false)[0];if(h&&h.distance<10){showDrawer(true);radar.hit(h.uv.x,1-h.uv.y);}return;
    }
    const hits=ray.intersectObjects(all.map(a=>a.model).filter(Boolean),true);
    if(hits.length){stopTour();let obj=hits[0].object;while(obj){const a=all.find(a=>a.model===obj);if(a){follow(a.id);return;}obj=obj.parent;}}
    const geometry=[];scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material?.transparent&&o.material?.depthWrite!==false)geometry.push(o);});
    const p=ray.intersectObjects(geometry,false)[0];if(!p)return;
    stopTour();eventTrack=null;focusId=null;view='detail';ui.select('');const offset=camera.position.clone().sub(controls.target).normalize().multiplyScalar(clamp(controls.getDistance()*.22,9,450));positionAt(p.point,offset);
  }
  canvas.addEventListener('pointerdown',e=>{dragOrigin.set(e.clientX,e.clientY);pickable=pointers.size===0;pointers.set(e.pointerId,[e.clientX,e.clientY]);pinching=0;
    if(view==='tower'){canvas.setPointerCapture(e.pointerId);targetId=null;lastInput=performance.now();}
  });
  function changeFov(value){zoom=clamp(value,16,90);camera.fov=zoom;camera.updateProjectionMatrix();}
  canvas.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(Math.hypot(e.clientX-dragOrigin.x,e.clientY-dragOrigin.y)>5)pickable=false;if(view!=='tower')return;
    if(pointers.size===2){const [a,b]=pointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d&&pinching)changeFov(zoom*pinching/d);pinching=d;pickable=false;}
    else {const sens=T.MathUtils.degToRad(zoom)/Math.max(280,innerHeight)*1.18;yaw-=(e.clientX-old[0])*sens;pitch=clamp(pitch+(e.clientY-old[1])*sens,-1.31,1.2);}
    lastInput=performance.now();
  });
  canvas.addEventListener('pointerup',e=>{pointers.delete(e.pointerId);pinching=0;
    if(pickable&&!pointers.size){const now=performance.now();if(view==='tower'||(now-lastTap<350&&Math.hypot(e.clientX-tapX,e.clientY-tapY)<25))hit(e);
      lastTap=now;tapX=e.clientX;tapY=e.clientY;}pickable=false;
  });canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);pinching=0;pickable=false;});
  canvas.addEventListener('wheel',e=>{if(view==='tower'){e.preventDefault();changeFov(zoom*Math.exp(clamp(e.deltaY,-200,200)*.0013));}lastInput=performance.now();},{passive:false});
  canvas.addEventListener('keydown',e=>{if(view!=='tower')return;if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-'].includes(e.key))return;e.preventDefault();
    targetId=null;if(e.key==='ArrowUp')pitch=Math.min(1.2,pitch+.06);if(e.key==='ArrowDown')pitch=Math.max(-1.31,pitch-.06);if(e.key==='ArrowLeft')yaw-=.072;if(e.key==='ArrowRight')yaw+=.072;if(e.key==='+'||e.key==='=')changeFov(zoom-4);if(e.key==='-')changeFov(zoom+4);});
  function move(now,dt){
    if(directing&&(time>shotEnd||focusId&&!track(focusId)))advanceShot();
    if(view==='tower'){
      const a=track(targetId);if(a){direction.copy(a.position).sub(geo.towerEye).normalize();const goal=Math.atan2(direction.x,-direction.z);
        yaw+=Math.atan2(Math.sin(goal-yaw),Math.cos(goal-yaw))*(1-Math.exp(-dt*2));pitch+=(Math.asin(direction.y)-pitch)*(1-Math.exp(-dt*2));}
      camera.position.copy(geo.towerEye);direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.lookAt(look.copy(geo.towerEye).add(direction));
      if(mode==='mixed')radio.update(geo.time,geo.flights,camera,direction,run,geo.winter);
      else sound.update(geo.observed,camera,direction,observed.weather?.windKt);
      return;
    }
    if(focusId&&!track(focusId)){setView('valley');}
    if(focusId&&!held&&followingPin!==wideMarker(track(focusId)))follow(focusId);
    if(tween){
      const u=clamp((now-tween.at)/tween.duration,0,1),smooth=u*u*(3-2*u);const dest=(tween.id&&track(tween.id)?.position)||tween.dest;
      if(eventTrack){
        const w=geo.winter[eventTrack];dest.set(w.x,w.y+.65,w.z);
      }
      controls.target.lerpVectors(tween.startTarget,dest,smooth);camera.position.lerpVectors(tween.startEye,tmp.copy(dest).add(tween.offset),smooth);
      camera.position.y+=tween.lift*4*smooth*(1-smooth);
      if(u===1){tween=null;if(focusId)travelBefore.copy(dest);if(eventTrack){
        const w=geo.winter[eventTrack];travelBefore.set(w.x,w.y+.65,w.z);
      }}
    }else if(eventTrack){
      const w=geo.winter[eventTrack];if(w){tmp.set(w.x,w.y+.65,w.z).sub(travelBefore);camera.position.add(tmp);controls.target.add(tmp);travelBefore.set(w.x,w.y+.65,w.z);}
    }else if(focusId){
      const a=track(focusId);if(a){tmp.copy(a.position).sub(travelBefore);camera.position.add(tmp);controls.target.add(tmp);travelBefore.copy(a.position);}
    }
    // The far face of the cutaway is solid rock. A slow reversing arc
    // keeps the active part of the airport in sight during hands-off viewing.
    controls.autoRotate=!held&&!tween&&(directing||auto&&now-lastInput>6200);
    if(controls.autoRotate){
      orbitElapsed+=dt;
      controls.autoRotateSpeed=directing?.21:view==='flight'?.15:
        (view==='valley'?(camera.aspect<.85?.043:.112):.077)*Math.cos(orbitElapsed*(view==='valley'?.049:.095));
    }
    controls.update(dt);
    const x=camera.position.x,z=camera.position.z;if(Math.abs(x)<108&&Math.abs(z)<59&&!((Math.abs(x)<33)&&z>25)&&view!=='valley'&&view!=='event'){
      const floor=geo.groundHeight(x,z)+.55;if(camera.position.y<floor)camera.position.y=floor;
    }
  }
  function render(now){
    frameId=requestAnimationFrame(render);if(document.hidden){previous=0;return;}
    const elapsed=previous?(now-previous)/1000:1/60,dt=Math.min(.15,Math.max(0,elapsed));previous=now;time+=dt;
    const epoch=Date.now()/1000;observed.update(epoch);
    const distance=controls.getDistance();
    const near=view==='tower'?.028:clamp(distance*.017,.065,14);
    if(Math.abs(camera.near-near)>.01){camera.near=near;camera.far=Math.max(1780,distance+1050);camera.updateProjectionMatrix();}
    scene.fog.near=view==='tower'?38:Math.max(50,distance-48);scene.fog.far=view==='tower'?645:scene.fog.near+(view==='flight'||view==='traffic'?925:340);
    geo.update(mode==='mixed'&&run?dt*speed:0,camera,observed.aircraft,time,view,observed.weatherState==='live'?observed.weather:null);
    collectTraffic(epoch);
    move(now,dt);radar.update(epoch,scopeRecords,observed.status.state,view==='tower');
    const previousLight=scene.userData.light.phase.value;
    lighting.update(dt,mode==='mixed'?geo.time:time,scene.userData.valleyWeather.cover);
    geo.horizon(camera,view,controls.getDistance(),dt);
    shadowClock+=dt;
    if(shadowClock>(controls.getDistance()<105?.22:.62)||Math.abs(previousLight-scene.userData.light.phase.value)>.0001){
      renderer.shadowMap.needsUpdate=true;shadowClock=0;
    }
    draw(scene,camera);
    if(now-lastLabels>95){ui.tags(all,camera,view,focusId,tmp);lastLabels=now;}
    if(now-lastUI>450){ui.update(epoch,observed,all,track(focusId),geo.northBearing+(view==='tower'?-yaw:controls.getAzimuthalAngle()),mode==='mixed'?{runwayClosed:geo.winter.closed,weather:geo.weather}:null,shotTitle,view);lastUI=now;}
    if(elapsed>.048&&elapsed<.5)low++;else low=Math.max(0,low-1);
    if(low>42&&resolution>.65){resolution=Math.max(.65,resolution-.12);renderer.setPixelRatio(pixelCap*resolution);low=0;}
  }
  const lightButton=$('#light');
  function displayLight(){
    const {icon:name,label,id}=lighting.mode;
    lightButton.innerHTML=icon(name)+'<span>'+label+'</span>';
    lightButton.title='Change lighting · '+label;
    lightButton.setAttribute('aria-label',lightButton.title);
    const u=new URL(location.href);
    if(id==='sunset')u.searchParams.delete('light');else u.searchParams.set('light',id);
    history.replaceState(null,'',u.pathname+u.search+u.hash);
  }
  displayLight();
  lightButton.onclick=()=>{lighting.cycle();displayLight();};
  const requested=params.get('mode')==='real'&&!params.has('event')?'real':'mixed';
  setMode(requested);setView('valley',true);
  if(params.has('event'))jump(params.get('event'));
  const initialView=params.get('view');
  if(linkedViews.has(initialView))setView(initialView,true,false);
  addEventListener('keydown',event=>{if(event.key==='Escape')stopTour();});
  addEventListener('resize',resize);addEventListener('pageshow',()=>previous=0);
  document.addEventListener('visibilitychange',()=>previous=0);
  $('#loading').hidden=true;frameId=requestAnimationFrame(render);
  inspection={scene,camera,renderer,geo,observed,controls,radar,get simTime(){return geo.time;},get mode(){return mode;},get view(){return view;},get all(){return all;}};
}
