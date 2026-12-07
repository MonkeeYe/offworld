// 父页面保存尝试次数并校验真实时间；退出和刷新不能恢复已消耗的机会。
const circuitConfig={url:'./minigames/circuit/index.html',level:4};
let activeCircuit=null;
function closeCircuit(){
 if(!activeCircuit)return;
 clearInterval(activeCircuit.timer);window.removeEventListener('resize',activeCircuit.layout);window.removeEventListener('message',activeCircuit.receive);activeCircuit=null;
}
function puzzle(){
 if(s.car||s.circuitAttempts>=3)return car();
 const {stage,p}=scenePage('puzzle','小车线路调试',null,car);
 const status=el('p','点击开始调试后，有60秒完成接线。本局最多尝试三次；开始后离开也会消耗这次机会。');p.append(status);nav(p);
 const frame=document.createElement('iframe');frame.title='小车控制板';frame.className='circuit-frame';
 const session=Date.now().toString(36)+Math.random().toString(36).slice(2);
 frame.src=circuitConfig.url+'?level='+circuitConfig.level+'&session='+encodeURIComponent(session)+'&attempts='+s.circuitAttempts+'&layout='+(window.matchMedia('(max-width:820px)').matches?'mobile':'desktop');
 const targetOrigin=location.protocol==='file:'?'*':location.origin;
 const send=(type,extra={})=>frame.contentWindow.postMessage({type,version:1,game:'circuit',session,...extra},targetOrigin);
 const attempt={receive:null,timer:null,started:false,deadline:0,finished:false,layout:()=>send('moon-worker:minigame-layout',{mobile:window.matchMedia('(max-width:820px)').matches})};
 function expire(){
  if(!attempt.started||attempt.finished)return;
  attempt.finished=true;clearInterval(attempt.timer);status.textContent=s.circuitAttempts>=3?'三次机会已用完。这次没有完成调试，其他材料仍可继续整理。':'时间到了，要不休息一下再试试？还剩'+(3-s.circuitAttempts)+'次机会。';
  send('moon-worker:minigame-result',{result:'timeout',remaining:3-s.circuitAttempts});
 }
 const receive=event=>{
  if(event.source!==frame.contentWindow||location.protocol!=='file:'&&event.origin!==location.origin)return;
  const data=event.data;if(!data||data.version!==1||data.game!=='circuit'||data.session!==session)return;
  if(data.type==='moon-worker:minigame-start'){
   if(attempt.started&&!attempt.finished||s.car||s.circuitAttempts>=3)return;
   s.circuitAttempts++;s.carAttempted=true;save();attempt.started=true;attempt.finished=false;attempt.deadline=Date.now()+60000;
   status.textContent='正在调试小车。把所有节点连通，注意端口对接，避免形成闭环。';
   send('moon-worker:minigame-started',{deadline:attempt.deadline,remaining:3-s.circuitAttempts});
   attempt.timer=setInterval(()=>{if(Date.now()>=attempt.deadline)expire()},100);return;
  }
  if(data.type==='moon-worker:minigame-timeout'){if(Date.now()>=attempt.deadline)expire();return}
  if(data.type!=='moon-worker:minigame-complete'||!attempt.started||attempt.finished||data.level!==circuitConfig.level)return;
  if(Date.now()>=attempt.deadline){expire();return}
  if(!Number.isInteger(data.moves)||data.moves<0||!Number.isInteger(data.seconds)||data.seconds<0||data.seconds>60)return;
  attempt.finished=true;clearInterval(attempt.timer);s.car=true;s.circuitBest=data.moves;save();
  status.textContent='调试完成，实践经历已写入简历。可以从左侧工具栏查看。';send('moon-worker:minigame-result',{result:'success',remaining:3-s.circuitAttempts});
 };
 attempt.receive=receive;activeCircuit=attempt;window.addEventListener('message',receive);window.addEventListener('resize',attempt.layout);stage.append(frame);
}
