// 续玩码及会话只保存在身份存储中，不混入游戏存档导出或求职卡片。
const Cloud = (() => {
 const base=String(window.OFFWORLD_CLOUD?.url||'').replace(/\/$/,'');
 const enabled=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base);
 const identityKey='offworld-cloud-v1:'+base;
 let identity={},ready=false,blocked=false,dirty=false,change=0,debounce=null,chain=Promise.resolve(),application=null,player=null,status='本机试玩',lastSemantic='';
 try{identity=JSON.parse(localStorage.getItem(identityKey)||'{}')||{}}catch{}
 dirty=!!identity.dirty;
 const copy=value=>JSON.parse(JSON.stringify(value));
 const stateText=()=>JSON.stringify(s);
 const errors={conflict:'其他页面或设备已更新存档。请先载入云端存档，再继续游戏。',unauthorized:'本机身份已过期，请输入续玩码恢复。',invalid_code:'续玩码不正确，请检查后重试。',rate_limit:'操作较频繁，请稍后再试。',not_ready:'三项必需材料还没有准备齐。',already_submitted:'本局已经投递，请重新载入云端存档。',invalid_state:'存档格式或大小不符合要求。',origin_denied:'当前网址未加入 Supabase 的允许来源，请检查配置。'};
 function persist(){try{localStorage.setItem(identityKey,JSON.stringify(identity))}catch{throw new Error('浏览器无法保存续玩身份，请开启网站存储后重试。')}}
 function display(text){status=text;const node=document.getElementById('cloud-status');if(node)node.textContent=text;}
 function exclusive(fn){const next=chain.then(fn);chain=next.catch(()=>{});return next;}
 async function request(action,payload={},session=identity.session){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const headers={'Content-Type':'application/json'};if(session)headers['x-offworld-session']=session;
   const response=await fetch(base+'/functions/v1/game-api',{method:'POST',headers,body:JSON.stringify({action,payload}),signal:controller.signal,cache:'no-store'});
   let result;try{result=await response.json()}catch{throw new Error('服务暂未就绪，请检查 Edge Function 部署。')}
   if(!response.ok||result.error){const error=new Error(errors[result.error]||'云端服务暂时不可用，请稍后重试。');error.code=result.error;throw error}return result;
  }catch(error){if(error.name==='AbortError'||error instanceof TypeError)throw new Error('网络连接失败，本机进度已保留，请稍后重试。');throw error}finally{clearTimeout(timeout)}
 }
 function receipt(result){
  player=result.player;application=result.application;
  identity.player=player;identity.application=application;identity.run_id=result.save.run_id;identity.revision=result.save.revision;
 }
 function adopt(result){
  receipt(result);const remote=result.save.state;
  s={...fresh(),...(remote&&remote.found?remote:{})};
  s.ending=application?application.company:null;
  s.job=application?application.company:s.job;
  if(!Array.isArray(s.choices))s.choices=[];
  dirty=false;identity.dirty=false;blocked=false;ready=true;
  resetGameClock();lastSemantic=semantic();localStorage.setItem(key,stateText());persist();renderGameClock();
 }
 function semantic(){
  const selected={};for(const k of ['playerName','nameConfirmed','hintsUsed','found','books','mom','momDeferred','momReplySent','momRepliesReceived','tasksUnlocked','momUpdates','careerIntent','careerDirection','selfIntro','selfIntroBook','stamp','car','circuitAttempts','circuitBest','job','ending'])selected[k]=s[k];
  return JSON.stringify(selected);
 }
 function schedule(){
  if(!enabled)return;
  const current=semantic();
  if(lastSemantic&&current!==lastSemantic){
   let before={};try{before=JSON.parse(lastSemantic)}catch{}
   const after=JSON.parse(current),changes={};for(const k of Object.keys(after))if(JSON.stringify(after[k])!==JSON.stringify(before[k]))changes[k]=after[k];
   s.choices=Array.isArray(s.choices)?s.choices:[];
   s.choices.push({at:new Date().toISOString(),changes});s.choices=s.choices.slice(-250);
   // 保持事件日志有界；最终结果字段始终完整保留。
   while(s.choices.length&&JSON.stringify(s.choices).length>45000)s.choices.shift();
   try{localStorage.setItem(key,stateText())}catch{}
  }
  lastSemantic=current;change++;dirty=true;identity.dirty=true;
  try{persist()}catch(error){display(error.message)}
  clearTimeout(debounce);if(ready&&!blocked){display('待同步');debounce=setTimeout(()=>flush().catch(fail),1000)}
 }
 function fail(error){if(error.code==='conflict'||error.code==='unauthorized')blocked=true;display(error.message);return error;}
 async function write(){
  if(!dirty)return;
  if(!ready||blocked)throw new Error(blocked?'请在“我的存档”中载入云端存档或恢复身份。':'云端尚未连接，请在“我的存档”中重试连接。');
  const snapshot=stateText(),version=change;display('正在同步…');
  const result=await request('save',{run_id:identity.run_id,revision:String(identity.revision),state:JSON.parse(snapshot)});
  receipt(result);s.ending=application?application.company:null;dirty=change!==version;identity.dirty=dirty;persist();display(dirty?'待同步':'已同步');
  if(dirty){clearTimeout(debounce);debounce=setTimeout(()=>flush().catch(fail),1000)}
 }
 function flush(){clearTimeout(debounce);return exclusive(write);}
 async function connect(){
  let result;
  if(identity.session){result=await request('load');
   // 离线修改只有在版本一致时才能继续写入；不能静默覆盖另一设备。
   if(dirty){
    if(identity.run_id!==result.save.run_id||Number(identity.revision)!==Number(result.save.revision)){
     blocked=true;ready=true;player=result.player;application=result.application;throw Object.assign(new Error(errors.conflict),{code:'conflict'});
    }
    receipt(result);ready=true;blocked=false;await write();
   }else adopt(result);
  }else{
   result=await request('create',{},null);
   identity={session:result.session,code:result.recovery_code,dirty:true};receipt(result);persist();
   // 旧的本机结局不等于真实投递；只迁移准备进度。
   if(s.ending!==null)s.job=null;s.ending=null;localStorage.setItem(key,stateText());dirty=true;ready=true;blocked=false;await write();
  }
  display('已同步');return result;
 }
 function install(){
  const meta=document.getElementById('meta');meta.append(b('我的存档',open,'save-settings-button'));
  const badge=el('span',enabled?'正在连接云端…':'本机试玩 · 未连接云端','cloud-status');badge.id='cloud-status';badge.setAttribute('role','status');document.getElementById('foot').append(badge);
  if(!enabled)return;
  window.addEventListener('online',()=>{
   if(ready&&!blocked){if(dirty)flush().catch(fail)}
   else if(!blocked)display('网络已恢复，请在“我的存档”中重试连接。');
  });
  window.addEventListener('focus',()=>refresh().catch(fail));
  window.addEventListener('storage',event=>{if(event.key===identityKey&&ready){blocked=true;display('其他页面已更新身份或存档，请载入云端存档。')}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&ready&&!blocked)flush().catch(fail)});
 }
 async function boot(){
  install();lastSemantic=semantic();
  if(!enabled){startGame();startGameClock();return}
  const loading=screen('loading','正在读取存档');add(loading,el('p','正在连接你的故事……'));
   const created=!identity.session;
  try{await exclusive(connect)}catch(error){fail(error)}
  startGame();startGameClock();
  if(created&&identity.code)setTimeout(open,0);
 }
 function retry(){return exclusive(async()=>{await connect();startGame();return true})}
 async function refresh(){
  if(!enabled||!ready||blocked||dirty)return;
  return exclusive(async()=>{
   if(dirty||blocked)return;
   const result=await request('load');
   if(identity.run_id!==result.save.run_id||Number(identity.revision)!==Number(result.save.revision))throw Object.assign(new Error(errors.conflict),{code:'conflict'});
   const changed=JSON.stringify(application)!==JSON.stringify(result.application);receipt(result);persist();display('已同步');
   if(changed&&s.ending===2)ending();
  });
 }
 async function reload(){
  if(!confirm('载入云端存档会替换本机未同步的进度。需要保留时，请先导出个人存档。继续吗？'))return;
  return exclusive(async()=>{const result=await request('load');adopt(result);display('已同步');startGame()});
 }
 async function submit(company){
  if(!enabled)throw new Error('当前是本机试玩模式。连接 Supabase 后才能正式投递。');
  return exclusive(async()=>{
   if(!ready||blocked)throw new Error('请先通过“我的存档”连接或恢复云端身份。');
   await write();
   const snapshot=copy(s);
   const result=await request('submit',{run_id:identity.run_id,revision:String(identity.revision),company,state:snapshot});
   // 投递是事务终点，使用服务端存档与回执。
   adopt(result);display('投递已确认');
  });
 }
 async function restart(){
  if(!enabled){s=fresh();resetGameClock();save();startGame();return}
  return exclusive(async()=>{
   if(!ready||blocked)throw new Error('请先连接云端并处理存档冲突，再重新开始。');
   clearTimeout(debounce);
   const result=await request('restart',{run_id:identity.run_id,revision:String(identity.revision)});
   adopt(result);display('已重新开始');startGame();
  });
 }
 async function recover(code){
  return exclusive(async()=>{
   const result=await request('recover',{code},null);
   identity={session:result.session,code:String(code).replace(/[\s-]/g,'').toLowerCase()};adopt(result);display('已恢复云端存档');startGame();
  });
 }
 function open(){
  interactionDialog('我的存档',dialog=>{
   add(dialog,el('p',enabled?status:'本机试玩模式，进度仅保存在这个浏览器中。'));
   if(player?.applicant_no)add(dialog,el('p','固定求职编号：'+formatNumber(player.applicant_no)));
   if(identity.code){
    add(dialog,el('p','续玩码相当于密码。请私下保存，换设备时使用；不要公开分享。'));
    const code=el('textarea','','recovery-code');code.value=identity.code;code.readOnly=true;code.setAttribute('aria-label','私人续玩码');dialog.append(code);
    dialog.append(b('复制续玩码',async()=>{try{await navigator.clipboard.writeText(identity.code);note.textContent='续玩码已复制。'}catch{code.focus();code.select();note.textContent='请长按或手动复制续玩码。'}}));
   }
   const note=el('p','','cloud-dialog-note');note.setAttribute('role','status');
   const action=(label,fn)=>dialog.append(b(label,async event=>{
    const button=event.currentTarget||event.target; if(button)button.disabled=true;
    try{await fn();if(dialog.isConnected)note.textContent='操作完成。'}catch(error){fail(error);note.textContent=error.message}finally{if(button)button.disabled=false}
   }));
   dialog.append(b('导出个人存档（不含续玩码）',exportSave));
   if(enabled){
    action('重试连接 / 同步',async()=>{dialog.close();try{if(blocked||!ready)await retry();else await flush()}finally{open()}});
    if(identity.session)action('载入云端存档',reload);
    const code=el('input');code.type='password';code.autocomplete='off';code.placeholder='粘贴私人续玩码';code.setAttribute('aria-label','输入续玩码');dialog.append(code);
    action('用续玩码恢复',async()=>{
     if(!/^[a-f0-9]{64}$/i.test(code.value.replace(/[\s-]/g,'')))throw new Error(errors.invalid_code);
     if(!confirm('恢复会替换本机进度。未同步的内容可先导出备份。继续吗？'))return;
     await recover(code.value);
    });
    if(identity.session)action('重新生成续玩码',async()=>{
     if(!ready||blocked)throw new Error('请先恢复连接并处理存档冲突。');
     if(!confirm('旧续玩码将失效，其他设备会退出。请保存新续玩码。继续吗？'))return;
     await exclusive(async()=>{const result=await request('rotate');identity.code=result.recovery_code;persist()});dialog.close();open();
    });
   }
   add(dialog,note,el('p','原浏览器仍可进入时，可以重新生成续玩码；若浏览器身份和续玩码都丢失，目前无法找回。','muted'));
  });
 }
 function formatNumber(n){return 'DY-'+String(n).padStart(6,'0')}
 function receiptView(parent){
  add(parent,el('p',enabled?'投递回执':'本机试玩 · 未正式投递','muted'));
  if(!application||application.company!==2){add(parent,el('h2','云端投递尚未确认'),el('p','请连接云端后，从招聘页面完成投递。'));return}
  add(parent,el('h2','地外掘金已收到你的简历'),el('p','你的求职编号：'+formatNumber(player.applicant_no),'applicant-number'),el('p','这个编号会伴随你后续的旅程。'),el('p',application.notice_text||'简历已送达。后续消息将在这里公布，请妥善保存续玩码，过段时间再回来看看。'));
  if(application.status==='interview')add(parent,el('p','有一份新的面试通知等待你查看。','highlight'));
  if(application.status==='closed')add(parent,el('p','本次申请流程已结束。'));
  if(application.status==='interview'&&application.chapter2_url){
   try{const url=new URL(application.chapter2_url,location.href);if(url.origin===location.origin&&/^https?:$/.test(url.protocol)){const link=el('a','进入下一章','button primary');link.href=url.href;parent.append(link)}}catch{}
  }
  parent.append(b('查看最新消息',async event=>{const button=event.currentTarget;button.disabled=true;try{await refresh();if(view==='ending')ending()}catch(error){fail(error);alert(error.message)}finally{button.disabled=false}}),b('保存续玩码 / 我的存档',open));
 }
 return {enabled,boot,schedule,submit,restart,open,refresh,receiptView,fail};
})();
