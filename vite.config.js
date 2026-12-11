import {defineConfig} from 'vite';
import aspenSnapshot from './api/aspen-snapshot.js';
import aspenOwner from './api/aspen-owner.js';
import aspenWeather from './api/aspen-weather.js';

function serveSnapshot(server){
  server.middlewares.use((req,res,next)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    const endpoint=path==='/api/aspen-owner'?aspenOwner:path==='/api/aspen-snapshot'?aspenSnapshot:path==='/api/aspen-weather'?aspenWeather:null;
    if(!endpoint)return next();endpoint(req,res).catch(next);
  });
}
export default defineConfig({plugins:[{name:'aspen-public-snapshot',configureServer:serveSnapshot,configurePreviewServer:serveSnapshot}]});
