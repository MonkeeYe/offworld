// 游戏唯一时钟：只累计本次页面处于前台的实际时长，不补算离线时间。
const GAME_START_MS=Date.UTC(2027,5,18,10,0);
let clockAnchor=null,clockRunning=false,clockInterval=null,clockSavedMinute=null;
function syncGameClock(){
 const now=performance.now();
 if(clockRunning&&clockAnchor!==null)s.gameTimeMs+=Math.max(0,now-clockAnchor)*3;
 clockAnchor=now;
 return s.gameTimeMs;
}
function gameClockParts(value=syncGameClock()){
 const d=new Date(value),pad=n=>String(n).padStart(2,'0');
 return {time:pad(d.getUTCHours())+':'+pad(d.getUTCMinutes()),date:d.getUTCFullYear()+'.'+pad(d.getUTCMonth()+1)+'.'+pad(d.getUTCDate()),phoneDate:(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日 · 星期'+['日','一','二','三','四','五','六'][d.getUTCDay()]};
}
function clockText(kind,value){const t=gameClockParts(value);return kind==='full'?t.date+'　'+t.time:kind==='date'?t.phoneDate:t.time}
function clockLabel(kind='time',tag='span',cls=''){
 const node=el(tag,clockText(kind),cls);node.dataset.gameClock=kind;return node;
}
function renderGameClock(){
 const value=syncGameClock();
 document.querySelectorAll('[data-game-clock]').forEach(node=>{
  const text=clockText(node.dataset.gameClock,value);if(node.textContent!==text)node.textContent=text;
 });
}
function resetGameClock(){clockAnchor=performance.now();clockSavedMinute=null}
function pauseGameClock(){syncGameClock();clockRunning=false;save()}
function resumeGameClock(){clockAnchor=performance.now();clockRunning=!document.hidden;renderGameClock()}
function startGameClock(){
 if(clockInterval!==null)return;
 resumeGameClock();
 clockInterval=setInterval(()=>{
  renderGameClock();
  const minute=Math.floor(s.gameTimeMs/60000);
  if(clockRunning&&minute!==clockSavedMinute){clockSavedMinute=minute;save()}
 },250);
 document.addEventListener('visibilitychange',()=>document.hidden?pauseGameClock():resumeGameClock());
 window.addEventListener('pagehide',pauseGameClock);
 window.addEventListener('pageshow',resumeGameClock);
}
function messageTime(id){
 if(!Number.isFinite(s.chatTimes[id])){s.chatTimes[id]=syncGameClock();save()}
 return s.chatTimes[id];
}
function chatTimeLabel(value){return clockText('full',value)}
