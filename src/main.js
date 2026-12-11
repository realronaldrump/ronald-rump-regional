import './ui.css';
import './arrival.css';
import './flight-board.css';
import {startAspen} from './aspen-app.js';
startAspen(new URLSearchParams(location.search)).catch(error=>{
  console.error(error);const panel=document.getElementById('loading');panel.hidden=false;
  panel.innerHTML='<small>The diorama could not start.</small><button type="button">Reload</button>';
  panel.querySelector('button').onclick=()=>location.reload();
});
