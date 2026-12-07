// 续玩码及会话只保存在身份存储中，不混入游戏存档导出或求职卡片。
const Cloud = (() => {
 const base=String(window.OFFWORLD_CLOUD?.url||'').replace(/\/$/,'');
 const enabled=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base);
 const identityKey='offworld-cloud-v1:'+base;
 let identity={},ready=false,blocked=false,dirty=false,change=0,debounce=null,chain=Promise.resolve(),application=null,player=null,status='本机试玩',lastSemantic='',lastError=null;
 try{identity=JSON.parse(localStorage.getItem(identityKey)||'{}')||{}}catch{}
 dirty=!!identity.dirty;
 const copy=value=>JSON.parse(JSON.stringify(value));
 const stateText=()=>JSON.stringify(s);
 const errors={conflict:'其他页面或设备已更新存档。请先使用云端进度，再继续游戏。',unauthorized:'本机身份已过期，请输入续玩码恢复。',invalid_code:'续玩码不正确，请检查后重试。',rate_limit:'操作较频繁，请稍后再试。',not_ready:'三项必需材料还没有准备齐。',already_submitted:'本局已经投递，请重新使用云端进度。',invalid_state:'存档格式或大小不符合要求。',origin_denied:'当前网址未加入 Supabase 的允许来源，请检查配置。'};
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
 function fail(error){lastError=error.code||null;if(error.code==='conflict'||error.code==='unauthorized')blocked=true;display(error.message);return error;}
 async function write(){
  if(!dirty)return;
  if(!ready||blocked)throw new Error(blocked?'请在“续玩”中使用云端进度或恢复身份。':'云端尚未连接，请在“续玩”中重试连接。');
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
  const meta=document.getElementById('meta');meta.append(b('续玩',open,'save-settings-button'));
  const badge=el('span',enabled?'正在连接云端…':'本机试玩 · 未连接云端','cloud-status');badge.id='cloud-status';badge.setAttribute('role','status');document.getElementById('foot').append(badge);
  if(!enabled)return;
  window.addEventListener('online',()=>{
   if(ready&&!blocked){if(dirty)flush().catch(fail)}
   else if(!blocked)display('网络已恢复，请在“续玩”中重试连接。');
  });
  window.addEventListener('focus',()=>refresh().catch(fail));
  window.addEventListener('storage',event=>{if(event.key===identityKey&&ready){blocked=true;display('其他页面已更新身份或存档，请使用云端进度。')}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&ready&&!blocked)flush().catch(fail)});
 }
 async function boot(){
  install();lastSemantic=semantic();
  const returning=!!s.nameConfirmed||!!identity.session;
  if(!enabled){startGame();startGameClock();if(s.nameConfirmed)setTimeout(welcome,0);return}
  if(!identity.session){entry();return}
  const loading=screen('loading','正在读取进度');add(loading,el('p','正在连接你的故事……'));
  try{await exclusive(connect)}catch(error){fail(error);if(error.code==='unauthorized'){entry(true);return}}
  startGame();startGameClock();
  if(returning&&s.nameConfirmed&&ready&&!blocked)setTimeout(welcome,0);
 }
 function entry(expired=false){
  clearTimeout(debounce);
  display(expired?'本机身份已失效，请选择如何进入':'请选择开始或续玩');
  const e=screen('entry',''),card=el('section','','panel identity-entry');
  add(card,el('h2','欢迎来到地外掘金'),el('p',expired?'本机保存的身份已失效。如果之前保存过续玩码，可以用它恢复原来的身份。':'第一次来，可以开始新的故事；已经玩过，请输入续玩码。'),el('p','微信和手机浏览器各自保留身份。输入同一份续玩码，才能接着同一个人的进度玩。','muted'));
  const note=el('p','','continuation-note');note.setAttribute('role','status');
  const begin=b('开始新故事',async()=>{
   if(expired&&!confirm('这会创建新的玩家身份。已失效的本机身份将被替换，是否继续？'))return;
   begin.disabled=true;
   try{
    if(expired){identity={};player=null;application=null;s=fresh();dirty=false;blocked=false;ready=false;persist();localStorage.setItem(key,stateText());resetGameClock()}
    await exclusive(connect);document.querySelector('.restart-button').hidden=false;startGame();startGameClock();
   }catch(error){fail(error);note.textContent=error.message}finally{begin.disabled=false}
  },'primary');
  card.append(begin,b('输入续玩码',recovery),note);e.append(card);
  const restart=document.querySelector('.restart-button');if(restart)restart.hidden=true;
 }
 function retry(){if(!identity.session){entry();return Promise.resolve(false)}return exclusive(async()=>{await connect();startGame();return true})}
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
  if(!confirm('使用云端进度会替换本机尚未同步的内容。继续吗？'))return;
  return exclusive(async()=>{const result=await request('load');adopt(result);display('已同步');startGame()});
 }
 async function submit(company){
  if(!enabled)throw new Error('当前是本机试玩模式。连接 Supabase 后才能正式投递。');
  return exclusive(async()=>{
   if(!ready||blocked)throw new Error('请先通过“续玩”连接或恢复云端身份。');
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
   identity={session:result.session,code:String(code).replace(/[\s-]/g,'').toLowerCase()};adopt(result);display('已恢复游戏进度');startGame();
   const restart=document.querySelector('.restart-button');if(restart)restart.hidden=false;startGameClock();
  });
 }
 function toast(text){
  document.querySelector('.continuation-toast')?.remove();
  const node=el('div',text,'continuation-toast');node.setAttribute('role','status');
  const active=document.querySelector('.interaction-dialog');(active?.open?active:document.body).append(node);
  setTimeout(()=>node.remove(),4000);
 }
 function dialog(title,build){
  return interactionDialog(title,content=>{content.classList.add('continuation-dialog');build(content)});
 }
 function action(content,label,fn,cls=''){
  const note=content.querySelector('.continuation-note')||el('p','','continuation-note');note.setAttribute('role','status');
  const button=b(label,async()=>{button.disabled=true;try{await fn()}catch(error){fail(error);note.textContent=error.message}finally{button.disabled=false}},cls);
  content.append(button,note);return button;
 }
 async function copyCode(){
  if(!enabled||!identity.session)throw new Error('当前尚未连接，暂时无法获取续玩码。请稍后重试。');
  if(!identity.code){
   if(!ready||blocked)throw new Error('请先恢复连接，再获取续玩码。');
   if(!confirm('本设备将生成新的续玩码，旧码会失效。继续吗？'))return;
   await exclusive(async()=>{const result=await request('rotate');identity.code=result.recovery_code;persist()});
  }
  try{await navigator.clipboard.writeText(identity.code);toast('续玩码已复制，请私下保存。')}
  catch{
   document.querySelector('.interaction-dialog')?.close();
   dialog('手动复制续玩码',content=>{
    add(content,el('p','浏览器没有允许自动复制，请长按下方内容复制并私下保存。'));
    const code=el('textarea','','recovery-code');code.value=identity.code;code.readOnly=true;code.setAttribute('aria-label','私人续玩码');content.append(code);
    action(content,'选择续玩码',()=>{code.focus();code.select()});
   });
  }
 }
 function recovery(){
  document.querySelector('.interaction-dialog')?.close();
  dialog('输入续玩码',content=>{
   add(content,el('p','输入你之前保存的续玩码，回到原来的身份和进度。'));
   const code=el('input');code.type='password';code.autocomplete='off';code.placeholder='粘贴续玩码';code.setAttribute('aria-label','输入续玩码');content.append(code);
   action(content,'确认续玩',async()=>{
    if(!/^[a-f0-9]{64}$/i.test(code.value.replace(/[\s-]/g,'')))throw new Error(errors.invalid_code);
    if(s.nameConfirmed&&!confirm('继续后会切换到该续玩码对应的身份与进度。确定吗？'))return;
    await recover(code.value);
   },'primary');
  });
 }
 function welcome(){
  if(document.querySelector('.task-introduction')||!s.nameConfirmed)return;
  const completed=s.ending!==null;
  const d=dialog('欢迎回来，'+s.playerName,content=>{
   add(content,el('p',completed?'第一章 · 已完成':'第一章 · 进行中','muted'));
   if(s.ending===2){
    add(content,el('p',application?'地外掘金已收到你的简历。':'你的第一章记录已保存。'),el('p',application?.notice_text||(application?.chapter2_url?'后续旅程已更新，可以查看投递结果。':'第二章尚未开放，后续消息会在这里公布。')));
   }else if(completed)add(content,el('p','这段求职故事已经结束，可以再看看你的求职卡片。'));
   else add(content,el('p','你上次的进度已保留，可以接着探索宿舍。'));
   add(content,el('p','当前浏览环境会记住你。换浏览器或设备时，请使用续玩码。','muted'));
   action(content,completed?(s.ending===2?'查看投递结果':'查看求职卡片'):'继续游戏',()=>{
    content.close();if(s.ending===0||s.ending===1)showCareerCard(s.ending);
   },'primary');
   if(enabled)action(content,'复制续玩码',copyCode);
  });
  d.classList.add('return-dialog');d.querySelector('.dialog-cancel')?.remove();
 }
 function open(){
  dialog('续玩',content=>{
   add(content,el('p','游戏会自动保存进度。切换浏览器、微信或设备时，可以使用续玩码继续。'));
   if(!enabled){add(content,el('p','当前为本机试玩，暂不支持跨设备续玩。','muted'));return}
   if(!identity.session){
    action(content,'输入续玩码',recovery,'primary');
    action(content,'开始新故事',()=>{content.close();entry()});return;
   }
   if(blocked&&lastError==='conflict'){
    add(content,el('p','另一个页面或设备已更新进度，需要先选择使用云端记录。'));
    action(content,'使用云端进度',reload,'primary');action(content,'输入续玩码',recovery);return;
   }
   if(blocked||!ready){
    add(content,el('p',status,'muted'));
    action(content,'重试连接',async()=>{content.close();try{await retry()}finally{open()}},'primary');
    action(content,'输入续玩码',recovery);return;
   }
   action(content,'复制续玩码',copyCode,'primary');action(content,'输入续玩码',recovery);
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
  parent.append(b('查看最新消息',async event=>{const button=event.currentTarget;button.disabled=true;try{await refresh();if(view==='ending')ending()}catch(error){fail(error);alert(error.message)}finally{button.disabled=false}}),b('复制续玩码',()=>copyCode().catch(error=>{fail(error);toast(error.message)})));
 }
 return {enabled,boot,schedule,submit,restart,open,refresh,receiptView,fail};
})();
