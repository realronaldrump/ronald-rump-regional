// Remove the read-only capability before the first scene URL update. Only the
// activation request sends it from script. Subsequent requests use an HttpOnly cookie.
const flag='aspen.extraTracks';
let activation='',enabled=false;
if(typeof window!=='undefined'){
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.has('positions')){
    const key=hash.get('positions');
    history.replaceState(null,'',location.pathname+location.search);
    if(/^[a-f0-9]{64}$/.test(key))activation=key;
  }
  try{enabled=localStorage.getItem(flag)==='on';}catch{}
}
export function privateRequest(){
  if(!activation&&!enabled)return null;
  const headers={'X-Aspen-Session':'1'};
  if(activation)headers['X-Aspen-View']=activation;
  return {method:'POST',credentials:'same-origin',headers};
}
export function sessionResult(granted){
  activation='';enabled=granted;
  try{if(granted)localStorage.setItem(flag,'on');else localStorage.removeItem(flag);}catch{}
}
