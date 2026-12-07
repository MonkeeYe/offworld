// 第一幕主程序。探索与薪资规则见 progress.js，独立小游戏连接见 minigame-bridge.js。
const L=T.labels,$=id=>document.getElementById(id),key='offworld110';
const fresh=()=>({schemaVersion:1,build:'1.1.0',playerName:'林沐',nameConfirmed:false,hintsUsed:0,circuitAttempts:0,gameTimeMs:GAME_START_MS,chatTimes:{},requiredReadyNotified:false,requiredReadyPending:false,momUpdates:[],intro:false,found:{},books:[],mom:-1,momReadCount:0,momDeferred:false,taskIntroSeen:false,momReplySent:false,momRepliesReceived:0,tasksUnlocked:false,phoneOpened:false,car:false,carAttempted:false,carBest:null,job:null,archive:false,stamp:false,ending:null});
let s=fresh(),storageOK=true;
try{
 const v=JSON.parse(localStorage.getItem(key)||localStorage.getItem('offworld103'));
 if(v&&v.found){
  s={...fresh(),...v};s.build='1.1.0';
  if(v.intro||v.phoneOpened||Object.values(v.found).some(Boolean)||v.mom>=0||v.ending!==undefined&&v.ending!==null)s.nameConfirmed=true;
  // 旧存档已完成的聊天与求职进度继续保留。
  if(typeof v.tasksUnlocked!=='boolean')s.tasksUnlocked=s.mom>=0||['transcript','oldResume','selfIntro'].some(k=>s.found[k])||s.job!==null||s.ending!==null;
  if(typeof v.momReplySent!=='boolean')s.momReplySent=s.mom>=0;
  if(!Number.isInteger(v.momRepliesReceived))s.momRepliesReceived=s.mom>=0?2:0;
  if(!Number.isInteger(v.momReadCount))s.momReadCount=s.mom>=0?1+s.momRepliesReceived:0;
  if(typeof v.taskIntroSeen!=='boolean')s.taskIntroSeen=s.tasksUnlocked;
  if(typeof v.requiredReadyNotified!=='boolean')s.requiredReadyNotified=['transcript','oldResume','selfIntro'].every(k=>!!s.found[k]);
 }
}catch(e){storageOK=false}
if(!Number.isFinite(s.gameTimeMs)||s.gameTimeMs<GAME_START_MS)s.gameTimeMs=GAME_START_MS;
if(!s.chatTimes||typeof s.chatTimes!=='object')s.chatTimes={};
if(!Object.prototype.hasOwnProperty.call(s,'requiredReadyNotified'))s.requiredReadyNotified=false;
s.playerName=typeof s.playerName==='string'&&s.playerName.trim()?s.playerName.trim().slice(0,12):'林沐';
s.hintsUsed=Number.isInteger(s.hintsUsed)?Math.max(0,Math.min(3,s.hintsUsed)):0;
s.circuitAttempts=Number.isInteger(s.circuitAttempts)?Math.max(0,Math.min(3,s.circuitAttempts)):0;
if(!Array.isArray(s.momUpdates))s.momUpdates=[];
let timer=null,typing=null,chatTimeout=null,view='room',introIndex=0;
function save(){syncGameClock();try{localStorage.setItem(key,JSON.stringify(s))}catch(e){storageOK=false}if(typeof Cloud!=='undefined')Cloud.schedule()}function mark(k){s.found[k]=true;save()}function esc(x){return String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function b(t,f,cls=''){let e=document.createElement('button');e.textContent=t;e.className=cls;e.onclick=f;return e}function el(tag,txt,cls=''){let e=document.createElement(tag);e.textContent=txt;e.className=cls;return e}function add(parent,...items){for(let x of items)parent.append(typeof x==='string'?el('p',x):x);return parent}function stop(){clearInterval(timer);clearInterval(typing);clearTimeout(chatTimeout);timer=null;typing=null;chatTimeout=null}function screen(v,title){closeExplorationPreview();document.querySelectorAll('.interaction-dialog').forEach(dialog=>dialog.close());disposeSceneUI();closeInspection(false);if(typeof requestAnimationFrame==='function')requestAnimationFrame(watchSceneLayout);if(typeof closeAlbumViewer==='function')closeAlbumViewer(true);if(typeof closeCircuit==='function')closeCircuit();stop();view=v;let e=$('screen');e.replaceChildren();e.className='screen screen-'+v;e.dataset.view=v;if(title&&title!==L.chapter)e.append(el('h1',title));return e}function panel(e){if(view==='intro'){const p=el('section','','panel');e.append(p);return p}const {shell,body}=contextPanel();e.append(shell);return body}function art(k,cls='modalArt'){let i=document.createElement('img');i.src=A[k];i.className=cls;i.alt=L[k]||'';return i}function nav(p,fn=room){
 const controls=sceneControls(p);controls.classList.add('scene-navigation');
 for(const child of Array.from(p.children))if(child.tagName.toLowerCase()==='button'&&child.classList.contains('primary'))sceneAction(p,child);
 const back=b(fn===room?L.room:L.back,fn,'scene-back');const shell=p.closest('.context-panel');let footer=shell?.querySelector('.context-help');if(!footer&&shell){footer=el('div','','context-help');shell.append(footer)}(footer||controls).append(back);
}function type(p,lines,done){
 const meta=el('div','','dialogue-meta');
 const kind=el('span','','dialogue-kind');
 meta.append(kind,clockLabel('full','span','muted'));
 const text=el('p','','intro');
 const controls=el('div','','dialogue-controls');
 let i=0,n=0,current='',finished=false;
 const nextButton=b('',event=>{event.stopPropagation();next()},'dialogue-next');
 nextButton.title=L.next;
 const skipButton=b(L.skip,event=>{event.stopPropagation();finish()},'dialogue-skip');
 controls.append(skipButton,nextButton);
 p.append(meta,text,controls);
 p.classList.add('dialogue-panel');
 p.tabIndex=0;
 p.setAttribute('role','group');
 p.setAttribute('aria-label','开场剧情，点击或按回车、空格继续');
 function completeLine(){
  clearInterval(typing);typing=null;n=current.length;text.textContent=current;
  p.classList.remove('is-typing');
  nextButton.setAttribute('aria-label','继续剧情');
 }
 function line(){
  clearInterval(typing);
  const entry=lines[i];
  const thought=entry.kind==='thought';
  current=thought?'“'+entry.text+'”':entry.text;
  n=0;text.textContent='';
  text.className='intro intro-'+entry.kind;
  kind.textContent=thought?'我':'';kind.hidden=!thought;
  p.dataset.kind=entry.kind;
  p.classList.add('is-typing');
  nextButton.setAttribute('aria-label','显示完整文字');
  typing=setInterval(()=>{
   text.textContent=current.slice(0,++n);
   if(n>=current.length)completeLine();
  },22);
 }
 function finish(){
  if(finished)return;
  finished=true;clearInterval(typing);typing=null;
  p.onclick=null;p.onkeydown=null;
  done();
 }
 function next(){
  if(finished)return;
  if(n<current.length){completeLine();return}
  if(++i<lines.length)line();else finish();
 }
 p.onclick=next;
 p.onkeydown=event=>{
  if(event.target===p&&(event.key==='Enter'||event.key===' ')){
   event.preventDefault();next();
  }
 };
 line();
}
function intro(){
 let e=screen('intro',L.chapter);
 let scene=el('div','','scene'),board=el('div','','room-artboard');board.append(art('room','scene-image'));scene.append(board);e.append(scene);
 type(panel(e),T.opening,()=>{s.intro=true;save();room()});
}
const spots=[
 ['bed',43,1,49,16],
 ['window',10,10,21,32],
 ['neighbor',28,43,15,29],
 ['books',51,18,29,18],
 ['computer',56,43,16,22],
 ['phone',44.5,59,7.5,7],
 ['folder',52,66,17,12],
 ['car',72,52,14,14],
 ['stamp',69,68,27,25],
 ['photo',62,36,15,7]
];
function room(){
 currentSceneAction=room;
 let e=screen('room',L.chapter);
 let scene=el('div','','scene'),board=el('div','','room-artboard');
 board.append(art('room','scene-image'));scene.append(board);
 e.append(scene);
 for(let [k,x,y,w,h] of spots){
  if(!s.tasksUnlocked&&k!=='phone')continue;
  let z=b('',()=>explore(k),'spot');
  z.style.cssText=`left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
  z.title=L[k];z.setAttribute('aria-label',L[k]);
  if(k==='phone'&&!s.phoneOpened){
   let pulse=el('div','','phone-pulse');
   pulse.style.cssText=`left:${x+w/2}%;top:${y+h/2}%;width:${w}%`;
   pulse.setAttribute('aria-hidden','true');board.append(pulse);
  }
  board.append(z);
 }
 let p=panel(e);p.classList.add('room-panel');
 if(!s.tasksUnlocked){
  add(p,el('p',s.phoneOpened?'先打开微信，回复妈妈的消息吧。':'手机屏幕亮了。先看看是谁发来的消息。','room-cue'));
  return;
 }
 add(p,el('p','先随便逛逛吧……','room-cue'));
}
function explore(k){
 if(k==='phone')return phone();if(k==='computer')return computer();if(k==='folder')return folder();if(k==='books')return books();if(k==='stamp')return stamp();if(k==='car')return car();
 if(['bed','neighbor','photo'].includes(k)){mark(k);if(view!=='room')room();const body=document.querySelector('.context-body');body.replaceChildren(el('p',T[k]||T.photo,'room-cue'));return}
 mark(k);const image={window:'windowView'}[k]||'room';
 const {p}=scenePage(k,L[k],image,()=>explore(k));add(p,T[k]||T.photo);nav(p);
}
function books(){
 const {stage,p}=scenePage('books',L.books,'books',books);add(p,T.booksIntro,'点点书架，看看想翻哪一本。');
 bindObjectAction(stage,'选择一本书',()=>interactionDialog('想翻哪一本？',dialog=>{
  for(const [i,[name]] of T.books.entries())dialog.append(b('《'+name+'》',()=>{dialog.close();readBook(i)},'intro-choice'));
 }));nav(p);
}
function readBook(i){
 if(!T.books[i])return books();
 if(!s.books.includes(i))s.books.push(i);s.selectedBook=i;save();
 const [name,text]=T.books[i],{stage,p}=scenePage('book','《'+name+'》','bookCover'+i,()=>readBook(i));
 add(p,text);
 if(T.bookIntros[i]){add(p,'再看看封面，似乎也想起了一些能用来介绍自己的话。');bindObjectAction(stage,'整理《'+name+'》带来的自我介绍',()=>selfIntro(i))}
 nav(p,books);
}
function stamp(){
 mark('stampSeen');const {stage,p}=scenePage('stamp',L.stamp,'stamp',stamp);add(p,...T.stampIntro);
 bindObjectAction(stage,'印一下橡皮章',()=>interactionDialog('印一下试试？',dialog=>{
  add(dialog,'把这枚橡皮章印在纸上，也想起以前动手做东西的兴趣。');
  dialog.append(b('印一下',()=>{s.stamp=true;save();dialog.close();stamp()},'primary'));
 }));if(s.stamp)add(p,L.stampPrinted,T.stampDone);nav(p);
}
function folder(){
 const {stage,p}=scenePage('folder',L.folder,'folder',folder);add(p,T.folderIntro,'点开资料袋，看看里面的文件。');
 bindObjectAction(stage,'打开资料袋',()=>interactionDialog('资料袋里的文件',dialog=>{
  for(const k of ['personal','transcript','graduation'])dialog.append(b(L[k]+(s.found[k]?' · 已收集':''),()=>{dialog.close();folderDocument(k)},'intro-choice'));
 }));nav(p);
}
function folderDocument(k){
 if(!['personal','transcript','graduation'].includes(k))return folder();
 const {stage,p}=scenePage(k,L[k],null,()=>folderDocument(k));stage.append(studentDocument(k));
 add(p,T[k],s.found[k]?'这份材料已经收好了。':'看完后，点击文档就可以把它收好。');
 bindObjectAction(stage,'收集'+L[k],()=>interactionDialog(s.found[k]?'已收集':'收集'+L[k],dialog=>{
  if(s.found[k]){add(dialog,'这份材料已经收好了，可以继续查看。');return}
  add(dialog,'要把这份材料收进资料袋吗？');dialog.append(b('确认收集',()=>{
   if(s.found[k])return;
   if(k==='transcript')materialComplete(k,p);else mark(k);
   dialog.close();p.replaceChildren(el('p',T[k]),el('p','已收集'+L[k]+'。','highlight'));
  },'primary'));
 }));nav(p,folder);
}
function computer(){
 const {stage,p}=scenePage('computer',L.computer,null,computer);
 const desktop=el('div','','computer-image-map');desktop.append(sceneImage('computer',L.computer));
 const hotspot=(label,x,y,w,h,action)=>{
  const icon=b('',action,'spot computer-hotspot');icon.title=label;icon.setAttribute('aria-label',label);
  icon.style.cssText=`left:${x}%;top:${y}%;width:${w}%;height:${h}%`;desktop.append(icon);
 };
 hotspot('旧版简历.docx',35.5,25.5,7.6,9.3,oldResume);
 hotspot('课程报告.docx',35.2,36.5,7.5,9,()=>computerDocument('report'));
 hotspot('Internet Explorer · 网页收藏',29.8,47.2,5.8,10.3,()=>computerDocument('favorites'));
 stage.append(desktop);add(p,T.computerIntro);nav(p);
}
function computerDocument(k){
 mark(k);const {stage,p}=scenePage(k,L[k],null,()=>computerDocument(k));
 if(k==='report')stage.append(reportDocument());
 else {const doc=el('article','','computer-document');add(doc,el('h2',L[k]),...T.favorites);stage.append(doc)}
 add(p,k==='report'?'原来上回做到接线调试这里了。小车还在桌上，要不要再试一次？':T.favoriteThought);nav(p,computer);
}
function oldResume(){
 const {stage,p}=scenePage('oldResume','旧版简历',null,oldResume);stage.append(resumeDocument(true));
 if(s.found.oldResume){add(p,'求职方向已经确定：'+(s.careerDirection||s.careerIntent||T.resume.intent),'已经写入简历，本次不再修改。');nav(p,computer);return}
 add(p,'“合适的工作”写得太模糊了。点击旧简历，想想自己更愿意从哪里开始。');
 bindObjectAction(stage,'选择求职方向',()=>interactionDialog('从哪个方向开始？',dialog=>{
  for(const [i,item] of T.careerIntents.entries())dialog.append(b(item.title,()=>{dialog.close();careerIntent(i)},'intro-choice'));
 }));nav(p,computer);
}
function careerIntent(i){
 if(s.found.oldResume)return oldResume();const item=T.careerIntents[i];if(!item)return oldResume();
 const {stage,p}=scenePage('careerIntent','整理求职意向',null,()=>careerIntent(i));stage.append(paperDocument('求职意向草稿',[paperSection(item.title,item.text)]));
 add(p,'这样写，比一句“找份工作”具体多了。看完草稿后，点击纸张确认。');
 bindObjectAction(stage,'确认求职意向',()=>interactionDialog('确定这个求职方向？',dialog=>{
  add(dialog,item.title,'确认后写入简历，本次不再修改，但不会限制你可以投递的岗位。');
  dialog.append(b('确认并写入简历',()=>{if(s.found.oldResume)return;s.careerIntent=item.text;s.careerDirection=item.title;materialComplete('oldResume',p);dialog.close();oldResume()},'primary'));
 }));nav(p,oldResume);
}
function missing(){return requiredTasks.filter(task=>!task.done()).map(task=>task.id)}
function quality(){return resumeEvaluation().label}
function resume(back=computer,job=null){
 if(job!==null&&!resumeMaterialStatus().canSubmit)return jobs();
 const {stage,p}=scenePage('resume',L.resume,null,()=>resume(back,job));stage.classList.add('resume-stage');stage.append(resumePaper());
 add(p,el('h2','我的简历'),resumePreparationHint());
 for(const task of requiredTasks)add(p,el('p',task.done()?({transcript:'成绩单已经收好，教育经历有了依据。',oldResume:'求职意向已经写清楚了，知道自己想从哪里开始。',selfIntro:'自我介绍已经整理好，能更具体地介绍自己的兴趣和特点。'}[task.id]):task.name+'：待补充。'));
 if(job!==null&&resumeMaterialStatus().canSubmit)p.append(b(L.submit,()=>confirmJob(job),'primary'));
 nav(p,back);if(back!==room)p.append(b(L.room,room));
}
function ending(){
 if(s.ending===0||s.ending===1)return careerEnding(s.ending);
 const e=screen('ending',''),p=el('section','','end career-ending');e.append(p);
 add(p,el('p','Chapter 01｜毕业之前','muted'));
 if(typeof Cloud!=='undefined')Cloud.receiptView(p);
 else add(p,el('h2','地外掘金已收到你的简历'),el('p','当前是本机试玩，尚未连接云端。'));
 p.append(b(L.export,exportSave));
}
function careerEnding(i){
 const j=T.jobs[i],e=screen('ending',''),p=el('section','','end career-ending');e.append(p);
 add(p,el('p','Chapter 01｜毕业之前','muted'),el('h2','投递成功'),el('h3',j.company),el('p',j.role),el('p',j.ending),el('p','这条路往前走十年，也许会过上这样的生活。','muted'));
 p.append(b('生成求职卡片',()=>showCareerCard(i),'primary generate-career-card'));
 const backup=document.createElement('details');backup.className='ending-backup';
 backup.append(el('summary','个人存档备份'),el('p',L.saveNote,'muted'),b(L.export,exportSave));p.append(backup);
}
function showCareerCard(i){
 if(i!==0&&i!==1)return;
 const path=i===0?A.endingHengxu:A.endingXuntuo;
 const dialog=interactionDialog('十年后的一种生活',content=>{
  content.classList.add('career-card-dialog');
  const image=document.createElement('img');image.className='career-card-image';image.alt=T.jobs[i].company+'求职纪念卡';
  const status=el('p','正在准备卡片……','muted');status.setAttribute('role','status');
  const download=b('保存卡片',()=>{
   if(download.disabled)return;
   const link=document.createElement('a');link.href=path;link.download=i===0?'ending-hengxu.png':'ending-xuntuo.png';document.body.append(link);link.click();link.remove();
  },'primary save-career-card');download.disabled=true;
  image.onload=()=>{status.textContent='可以保存卡片留念，手机上也可以长按图片保存。';download.disabled=false};
  image.onerror=()=>{image.remove();status.textContent='求职卡片暂未准备好，你的选择已经保存。';download.disabled=true};
  image.src=path;content.append(image,status,download);
 });
 dialog.querySelector('.dialog-cancel').textContent='关闭';
}
function exportSave(){syncGameClock();let blob=new Blob([JSON.stringify({version:'1.1.0',...s},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='U261130-S01-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}async function reset(){
 if(!confirm('重新开始会清除本轮所有进度、简历、投递申请及对应面试通知，需要重新投递。你的续玩身份和已分配的固定求职编号会保留。确定重新开始吗？'))return;
 try{
  if(typeof Cloud!=='undefined')await Cloud.restart();
  else{s=fresh();resetGameClock();save();renderGameClock();startGame()}
 }catch(error){if(typeof Cloud!=='undefined')Cloud.fail(error);alert(error.message)}
}
function car(){
 if(!s.car&&s.circuitAttempts<3)return puzzle();
 const {p}=scenePage('car',L.car,'car',car);
 add(p,s.car?'小车已经调试完成。实践经历已写入简历。':'已经尝试过三次了。先把小车放下，继续整理其他材料吧。');nav(p);
}
$('brand').replaceChildren(el('span',L.gameTitle,'brand-title'),el('span',L.disclaimer,'brand-disclaimer'));$('meta').replaceChildren(el('span','Chapter 01｜毕业之前','chapter-label'),clockLabel('full'));$('foot').replaceChildren();$('meta').append(b('重新开始',reset,'restart-button'));if(!storageOK)$('foot').append(el('p',L.storageError));if(typeof Cloud!=='undefined')Cloud.boot();else{startGame();startGameClock()}



function startGame(){
 if(!s.nameConfirmed)return choosePlayerName();
 if(s.ending!==null)ending();else if(s.intro)room();else intro();
 showTaskIntroduction();showResumeReadyNotice();
}
function choosePlayerName(){
 const e=screen('setup','开始你的故事'),form=el('form','','name-entry panel');
 const label=el('label','你想叫什么名字？');label.setAttribute('for','player-name');
 const input=document.createElement('input');input.id='player-name';input.name='playerName';input.type='text';input.value=s.playerName;input.maxLength=12;input.required=true;input.autocomplete='off';
 const start=el('button','开始故事','primary');start.type='submit';
 add(form,label,input,el('p','这个名字会出现在你的简历和学生资料中。','muted'),start);
 form.onsubmit=event=>{event.preventDefault();const name=input.value.trim();if(!name){input.focus();return}s.playerName=name.slice(0,12);s.nameConfirmed=true;save();startGame()};
 const story=el('div','','identity-story');
 for(const text of ['2027年6月18日。','你是一名即将毕业的大学生。','室友们陆续开始实习，你的求职还没有着落。','离开校园之前，还有一些事情等着你决定。'])story.append(el('p',text));
 form.classList.add('identity-form');e.append(story,form);
 const skip=b('跳过引导',()=>{e.classList.add('identity-skipped');input.focus()},'identity-skip');e.append(skip);
}
