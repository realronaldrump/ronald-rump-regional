import {icon} from './interface.js';
const $=s=>document.querySelector(s);
const timeFormat=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',hour:'numeric',minute:'2-digit',hour12:true});
const zoneName=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',timeZoneName:'short'});
const reportTime=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:'short'});
const fmtTime=s=>s?timeFormat.format(s*1000):'—';
function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function link(label,href){const a=element('a','',label);a.href=href;if(href.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}return a;}
export function createAspenUI(actions){
  for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML=icon(i.dataset.icon);
  const board=$('#board'),pane=$('#flight-list'),foot=$('#live-board-foot'),nav=[...document.querySelectorAll('[data-view]')];
  const levels=[...document.querySelectorAll('[data-level]')];
  for(const b of levels)b.onclick=()=>{actions.view(b.dataset.level);open(false);};
  const modeButtons=[...document.querySelectorAll('[data-source]')];
  function open(yes){board.hidden=!yes;$('#board-toggle').setAttribute('aria-expanded',String(yes));}
  $('#board-toggle').onclick=()=>open(board.hidden);$('#board-close').onclick=()=>open(false);
  document.addEventListener('pointerdown',e=>{if(!board.hidden&&!board.contains(e.target)&&!$('#board-toggle').contains(e.target))open(false);});
  $('#traffic-switch').hidden=false;
  for(const btn of modeButtons)btn.onclick=()=>actions.mode(btn.dataset.source);
  for(const [i,btn] of nav.entries()){
    btn.onclick=()=>{actions.view(btn.dataset.view);open(false);};
    btn.setAttribute('aria-keyshortcuts',String([1,2,3,5,4][i]));
  }
  $('#fullscreen').hidden=!document.documentElement.requestFullscreen;
  $('#fullscreen').onclick=()=>{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});};
  document.addEventListener('fullscreenchange',()=>{$('#fullscreen').innerHTML=icon(document.fullscreenElement?'shrink':'expand');});
  $('#orbit').onclick=()=>$('#orbit').setAttribute('aria-pressed',String(actions.orbit()));
  $('#speed').onclick=()=>{$('#speed').textContent=actions.speed()+'×';};$('#speed').title='Simulated traffic speed';
  $('#play').onclick=()=>{const run=actions.play();$('#play').innerHTML=icon(run?'pause':'play');$('#play').title=run?'Pause simulated traffic':'Resume simulated traffic';$('#play').setAttribute('aria-label',$('#play').title);};
  const frame=element('button','live-action','Frame traffic');frame.onclick=()=>{actions.frame();open(false);};foot.append(frame);
  const schedule=element('details'),summary=element('summary','','Airport schedule'),list=element('div');schedule.append(summary,list);foot.append(schedule);
  const episodes=element('details'),which=element('summary','','Jump to an event');episodes.append(which);
  for(const [title,event] of [['Moving squall','squall'],['Runway snow removal','plow'],['Baggage belt repair','sorter'],['Electric tug changeover','tug'],['Aircraft deicing','wing'],['Apron traces','tracks']]){const choice=link(title,'?mode=mixed&event='+event);choice.onclick=e=>{e.preventDefault();open(false);actions.jump(event);};episodes.append(choice);}
  foot.append(episodes,link('Open Aspen Flight Tracker ↗','https://ase-flight-tracker.vercel.app'));
  const credit=element('div','source-credit');
  for(const [label,url] of [['ADS-B via tracker','https://ase-flight-tracker.vercel.app'],['FAA','https://www.faa.gov/flight_deck/ase'],['USGS 3DEP','https://www.usgs.gov/3d-elevation-program'],['© OpenStreetMap contributors','https://www.openstreetmap.org/copyright']])credit.append(link(label,url));
  foot.append(credit);const attribution=element('div');attribution.id='data-attribution';attribution.append(link('© OpenStreetMap','https://www.openstreetmap.org/copyright'),document.createTextNode(' · USGS 3DEP'));$('#atlas').append(attribution);
  let lastBoard='',lastSchedule='',lastWx=null,lastWxState='',cache=new Map(),mode='real';
  const tags=new Map(),nearby=$('#nearby');
  nearby.onclick=()=>{actions.follow(nearby.dataset.id);open(false);};
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea'))return;
    if(e.key==='Escape')open(false);if(/^[1-5]$/.test(e.key))nav.find(b=>b.getAttribute('aria-keyshortcuts')===e.key).click();
    if(e.code==='Space'&&mode==='mixed'&&!e.target.closest('button')){e.preventDefault();$('#play').click();}
  });
  return {
    setMode(value){
      mode=value;$('#scene-source').textContent=value==='real'?'ASE · Real only':'ASE · Mixed traffic';modeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.source===value)));
      $('#traffic-switch').title=value==='real'?'Reported aircraft only':'Reported aircraft and simulated airport operations';$('.transport').hidden=value==='real';$('.field-tools').classList.toggle('live-only',value==='real');lastBoard='';
      if(value==='real'){for(const [key,el] of tags){if(el.classList.contains('simulated')){el.remove();tags.delete(key);}}}
    },
    select(view){
      const terminal=levels.some(b=>b.dataset.level===view);
      $('#levels').hidden=!terminal;
      levels.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.level===view)));
      nav.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===(terminal?'terminal':view))));
    },
    tags(records,camera,view,tracked,vector){
      const ids=new Set(),width=innerWidth,height=innerHeight,placed=[];
      // The anchor is the aircraft's projected position. Offsetting in world
      // metres used to move the label off screen in a close-up. Reserve room
      // above each subject in screen space instead, with observed tracks first.
      for(const a of records){
        if(tracked||!$('#levels').hidden||a.ground&&(view==='apron'||view==='tower'||view==='valley'&&a.source==='simulated'))continue;
        vector.copy(a.position).project(camera);
        const x=(vector.x*.5+.5)*width,y=(-vector.y*.5+.5)*height;
        const margin=width<590?164:132;
        if(vector.z< -1||vector.z>1||x<45||x>width-45||y<margin+45||y>height-69)continue;
        const depth=camera.position.distanceTo(a.position);
        const lift=Math.min(118,24+height*camera.projectionMatrix.elements[5]*(a.spec?.height*.4||3.85)/(2*Math.max(1,depth)));
        if(y-lift<margin||depth<28||placed.some(p=>Math.abs(p.x-x)<104&&Math.abs(p.y-y+lift)<24))continue;
        placed.push({x,y:y-lift});
        ids.add(a.id);let chip=tags.get(a.id);
        const simulated=a.source==='simulated';
        if(!chip){
          chip=element('button','track-chip'+(simulated?' simulated':''));
          chip.style.pointerEvents='auto';chip.onclick=()=>actions.follow(a.id);$('#track-tags').append(chip);tags.set(a.id,chip);
        }
        const title=(simulated&&!a.callsign.startsWith('SIM')?'SIM · ':'')+a.callsign;
        if(chip.textContent!==title)chip.textContent=title;
        chip.title=(simulated?'Simulated ':'Observed ')+(a.modelName||'aircraft');
        chip.style.transform='translate('+Math.round(x)+'px,'+Math.round(y-lift)+'px) translate(-50%,-50%)';
      }
      for(const [id,el] of tags)if(!ids.has(id)){el.remove();tags.delete(id);}
    },
    update(epoch,feed,records,active,bearing,fleet,shotTitle,view){
      $('#clock').textContent=timeFormat.format(epoch*1000);$('#time-zone').textContent=' '+zoneName.formatToParts(epoch*1000).find(p=>p.type==='timeZoneName')?.value;
      const status=feed.status,wx=feed.weather,n=feed.aircraft.length;
      $('#board-toggle').title=status.message+' · '+n+' observed';$('#board-toggle span').textContent='Flights · '+n;$('#board-toggle .status-dot').style.background=status.state==='live'?'#91cfa8':'#d3af7c';
      if(wx!==lastWx||feed.weatherState!==lastWxState){
        const fresh=feed.weatherState==='live',reading=Number.isFinite(wx?.temperatureF)?wx.temperatureF+'°F':null;
        const at=wx?reportTime.format(wx.observedAt*1000):null;
        $('#temperature').textContent=(fresh||feed.weatherState==='cached')&&reading?reading:'—°F';
        const weatherLabel=wx?['KASE METAR',reading||'No temperature',at,wx.source,...(fresh?[]:['Last report'])].filter(Boolean).join(' · '):'KASE temperature unavailable';
        $('#conditions').title=weatherLabel;$('#temperature').setAttribute('aria-label',weatherLabel);
        $('#weather-reading').textContent=wx?[fresh?'KASE METAR':'Last KASE METAR',at,reading,Number.isFinite(wx.windKt)?Math.round(wx.windKt*1.15078)+' mph wind':null,wx.flightCategory].filter(Boolean).join(' · '):feed.weatherState==='loading'?'':'KASE temperature unavailable';
        lastWx=wx;lastWxState=feed.weatherState;
      }
      $('#compass svg').style.transform='rotate('+bearing+'rad)';
      const altitude=a=>a.ground?'Ground':Number.isFinite(a.altFt)?Math.round(a.altFt).toLocaleString('en-US')+' ft':null;
      const observed=active?.source==='observed';
      $('#view-note').textContent=active?[active.callsign,active.modelName||'Type unknown',observed?'ADS-B':'Simulated',
        observed?altitude(active):active.phase,observed&&Number.isFinite(active.speed)?Math.round(active.speed)+' kt':null,
        observed&&active.interpolation==='held'?'Last position':observed?Math.round(epoch-active.seen)+'s since report':null].filter(Boolean).join(' · '):shotTitle;
      const nearest=records.filter(a=>a.source==='observed').sort((a,b)=>a.physicalRange-b.physicalRange)[0];
      nearby.hidden=!!active||view!=='valley'||!nearest||status.state!=='live'||tags.has(nearest.id);
      if(!nearby.hidden){
        nearby.dataset.id=nearest.id;
        nearby.querySelector('span').textContent=nearest.callsign;
        nearby.querySelector('small').textContent='ADS-B · '+altitude(nearest);
        nearby.title='Follow '+nearest.callsign+' · '+(nearest.modelName||'Unidentified aircraft');
        nearby.setAttribute('aria-label',nearby.title);
      }
      const messages=[status.state==='live'?(n+' observed in 32 NM'):status.message];
      if(mode==='mixed')messages.push((records.length-n)+' simulated');
      if(mode==='mixed'&&fleet?.runwayClosed)messages.push('Simulated snow removal');else if(mode==='mixed'&&fleet?.weather?.snowfall>.25)messages.push('Simulated snow squall');
      $('#runway-status').textContent=messages.join(' · ');frame.hidden=!records.length;
      const key=records.map(a=>[a.id,a.callsign,a.type,a.ground,a.phase,a.source,a.leg?.id].join('/')).join('|')+'|'+feed.unlocated.map(a=>a.id).join('|')+status.state+mode;
      if(lastBoard!==key){
        cache=new Map(records.map(a=>[a.id,a]));pane.replaceChildren();
        if(!records.length)pane.append(element('div','flight-empty',status.state==='live'?'No fresh aircraft positions.':status.message));
        for(const a of records){
          const button=element('button'),ico=element('i'),text=element('span','flight-copy'),kind=a.source==='simulated'?'Sim':'ADS-B';ico.innerHTML=icon('plane');
          text.append(element('strong','',a.callsign),element('small','',[[a.type,a.modelName].filter(Boolean).join(' · ')||'Unidentified aircraft',a.phase||(a.ground?'Ground':'Airborne')].join(' · ')));
          const badge=element('span','source-badge'+(kind==='Sim'?' synthetic':''),kind);button.append(ico,text,badge);
          button.onclick=()=>{if(cache.has(a.id)){actions.follow(a.id);open(false);}};pane.append(button);
        }
        for(const a of feed.unlocated)pane.append(element('div','schedule-line',a.callsign+' · ADS-B · altitude unavailable'));
        lastBoard=key;
      }
      const skey=feed.board.map(r=>r.id+r.status+(r.estimate?.time||'')).join('/');
      if(lastSchedule!==skey){list.replaceChildren();const sorted=feed.board.slice().sort((a,b)=>(a.scheduled<epoch-2700)-(b.scheduled<epoch-2700)||a.scheduled-b.scheduled);
        summary.textContent='Airport schedule · '+sorted.length;
        for(const l of sorted){const row=element('div','schedule-line');
          const id=l.carrier+' '+l.number;row.append(element('span','',id+' '+(l.direction==='A'?'←':'→')+' '+l.other),element('small','',fmtTime(l.scheduled)+' · '+(l.status||'Scheduled')));list.append(row);}
        lastSchedule=skey;
      }
    }
  };
}
