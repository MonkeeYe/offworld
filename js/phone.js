// 手机界面、聊天进度、相册与手机内的招聘流程。
let albumScrollTop=0;

function phoneGuide(){
 const {shell,body:guide}=contextPanel('phone-guide');shell.classList.add('phone-guide');
 guide.setAttribute('aria-live','polite');
 if(view==='mom'&&s.mom<0){
  add(guide,el('span','我','guide-eyebrow'),el('p','怎么回复妈妈呢？'));
  add(guide,'可以在手机里点“回复”，想好后再告诉她。');
 }else if(s.tasksUnlocked){
  add(guide,el('p','准备好后，回宿舍整理简历。可以通过左下角的“打开任务”确认进度。'));
 }else if(s.mom>=0){
  add(guide,el('span','消息','guide-eyebrow'),el('h2',s.momReplySent?'等妈妈的回复':'正在回复妈妈'),s.momReplySent?T.phoneStory.waiting:T.phoneStory.sending);
 }else{
  add(guide,el('span','消息','guide-eyebrow'),el('h2',s.momReadCount>0?'妈妈的消息':'妈妈发来了消息'),s.momReadCount>0?'消息已经读过了。想好怎么说后，可以再打开微信回复。':T.phoneStory.checkMessage);
 }
 return shell;
}

function refreshPhoneGuide(){
 const current=$('phone-guide');
 if(current)current.closest('.context-panel').replaceWith(phoneGuide());
 mountSceneTools();syncInspectionControls();
}

function unlockTodayTasks(){
 if(!s.tasksUnlocked){s.tasksUnlocked=true;save();refreshPhoneGuide()}
 showTaskIntroduction();
}

function showTaskIntroduction(){
 if(!s.tasksUnlocked||s.taskIntroSeen||document.querySelector('.task-introduction'))return;
 const dialog=el('dialog','','task-introduction');dialog.setAttribute('aria-labelledby','task-intro-title');
 add(dialog,el('h2',T.phoneStory.taskTitle));dialog.querySelector('h2').id='task-intro-title';
 add(dialog,el('p','跟妈妈聊完，心里稍微踏实了一点。工作还没有着落，也该把上次没改完的简历整理好了。'),el('p',T.phoneStory.taskDescription),el('p','回到宿舍，先整理成绩单、补好求职意向和自我介绍。之后可以随时点“查看任务”确认进度。'));
 const controls=el('div','','task-intro-controls');
 const next=b('',()=>dialog.close(),'dialogue-next');next.title='开始整理简历';next.setAttribute('aria-label','开始整理简历');
 controls.append(next);dialog.append(controls);
 dialog.addEventListener('close',()=>{s.taskIntroSeen=true;save();dialog.remove()},{once:true});
 document.body.append(dialog);dialog.showModal();next.focus();
 dialog.addEventListener('close',()=>setTimeout(showResumeReadyNotice,0),{once:true});
}

function phonePanel(v,title,home=false,back=phone){
 const e=screen(v,null);e.classList.add('phone-screen');
 currentSceneAction=({phone,mom,album,jobs,noReplies:()=>noReplies(title)})[v]||back;
 const layout=el('div','','phone-layout');
 const stage=el('div','','phone-stage');
 const backdrop=art('room','phone-backdrop');backdrop.alt='虚化的宿舍桌面背景';stage.append(backdrop);
 const deviceWrap=el('div','','phone-device-wrap');
 const device=el('div','','phone-device');
 const glass=el('div','','phone-glass');
 const notch=el('div','','phone-notch');
 const status=el('div','','phone-status'+(home?'':' phone-status-light'));
 status.append(clockLabel(),el('span','●  Wi-Fi  ▰','phone-status-icons'));
 const content=el('div','','phone-content '+(home?'phone-home':'phone-app'));
 if(!home){
  const appHead=el('div','','phone-app-title');
  const backButton=b('‹',back,'phone-app-back');
  backButton.setAttribute('aria-label',back===phone?'返回手机主页':'返回上一页');
  appHead.append(backButton,el('span',title||'应用','phone-app-heading'),el('span','···','phone-app-menu'));
  content.append(appHead);
 }
 const indicator=el('div','','phone-home-indicator');
 let homeControl=indicator;
 if(!home){
  homeControl=b('',phone,'phone-home-button');
  homeControl.setAttribute('aria-label','返回手机主页');
  homeControl.title='返回手机主页';homeControl.append(indicator);
 }
 glass.append(notch,status,content,homeControl);device.append(glass);deviceWrap.append(device);stage.append(deviceWrap);
 layout.append(stage,phoneGuide());e.append(layout);
 return content;
}

function appTile(name,glyph,color,action=null,badge=''){
 const tile=action?b('',action,'app-tile'):el('div','','app-tile');
 const icon=el('span',glyph,'app-glyph');icon.style.background=color;tile.append(icon);
 if(badge){const tag=el('span',badge,'app-badge');icon.append(tag)}
 tile.append(el('span',name,'app-label'));return tile;
}

function phone(){
 s.phoneOpened=true;save();
 const p=phonePanel('phone',L.phone,true);
 // 主动联系入口放在手机首页顶部，避免被应用网格推到折叠区域下方。
 if(s.tasksUnlocked&&!s.momUpdates.length)p.append(b('给妈妈发消息',sendMomUpdate,'phone-proactive-entry'));
 const time=el('div','','phone-time-block');
 time.append(clockLabel('time','div','phone-time'),clockLabel('date','div','phone-date'));p.append(time);
 const news=el('section','','phone-news');
 news.setAttribute('aria-label','腾讯新闻推送');
 add(news,el('div',T.phoneNews.source,'phone-news-source'),el('p',T.phoneNews.text,'phone-news-text'));
 p.append(news);
 const grid=el('div','','app-grid');
 const apps=[
  ['微信','聊','#20b86a',mom,s.momReadCount<1+s.momRepliesReceived?'1':''],['相册','▧','#c46cae',album,''],['BOSS直聘','B','#2878d2',jobs,''],['智联招聘','智','#478fc3',()=>noReplies('智联招聘'),''],
  ['猎聘','猎','#314f7a',()=>noReplies('猎聘'),''],['淘宝','淘','#ed8735',null,''],['相机','◉','#59636d',null,''],['音乐','♫','#d84b62',null,''],
  ['地图','⌖','#4c9bba',null,''],['英雄联盟','LOL','#4b5c91',null,''],['和平精英','战','#8a7857',null,''],['设置','⚙','#77838d',null,'']
 ];
 for(const a of apps){
  const tile=appTile(...a);
  if(a[0]==='微信'&&!s.tasksUnlocked)tile.classList.add('app-guided');
  grid.append(tile);
 }
 p.append(grid);
 const dock=el('div','','phone-dock');
 for(const a of [['电话','☎','#42b86e'],['浏览器','◎','#5a9ed4'],['音乐','♫','#d84b62'],['相机','◉','#59636d']])dock.append(appTile(a[0],a[1],a[2]));
 p.append(dock);
 nav($('phone-guide'));
}

function noReplies(appName){
 const p=phonePanel('noReplies',appName);
 add(p,el('div','暂无新的回复。','bubble'),el('p','最近投递的简历还没有反馈。','muted'));
}

function chatMessage(list,text,mine=false,extraClass='',timestamp=null){
 if(timestamp!==null)list.append(el('div',chatTimeLabel(timestamp),'chat-time'));
 const row=el('div','','chat-row'+(mine?' chat-row-mine':'')+(extraClass?' '+extraClass:''));
 const avatar=el('span',mine?'我':'妈','chat-avatar'+(mine?' chat-avatar-mine':''));
 avatar.setAttribute('role','img');avatar.setAttribute('aria-label',mine?'我的头像':'妈妈的头像');
 const bubble=el('div',text,'chat-bubble');
 row.append(avatar,bubble);list.append(row);
 return {row,bubble};
}


function chooseMomReply(){
 if(s.mom>=0)return;
 interactionDialog('怎么回复妈妈？',dialog=>{
  for(const [i,text] of T.replies.entries())dialog.append(b(text,()=>{
   if(s.mom>=0)return;s.mom=i;s.momReplySent=false;s.momRepliesReceived=0;save();dialog.close();mom();
  },'intro-choice'));
  dialog.append(b('暂不回复',()=>{s.momDeferred=true;save();dialog.close();phone()},'intro-choice reply-defer'));
 });
}

function mom(){
 s.momReadCount=1+s.momRepliesReceived;s.momDeferred=false;save();
 const p=phonePanel('mom','妈妈');p.classList.add('wechat-app');
 const list=el('div','','chat-messages');
 list.setAttribute('role','log');list.setAttribute('aria-label','和妈妈的聊天记录');
 p.append(list);
 for(const [i,text] of T.mom.entries())chatMessage(list,text,false,'',messageTime('mom-initial-'+i));
 const scroll=()=>{list.scrollTop=list.scrollHeight};
 const complete=()=>{unlockTodayTasks();scroll()};
 const incoming=[T.answers[s.mom],T.momLast];
 function waitForMom(){
  if(s.momRepliesReceived>=incoming.length){complete();return}
  const pending=chatMessage(list,'对方正在输入…',false,'chat-typing');
  pending.bubble.setAttribute('role','status');scroll();
  chatTimeout=setTimeout(()=>{
   chatTimeout=null;
   pending.row.remove();
   chatMessage(list,incoming[s.momRepliesReceived],false,'chat-arrival',messageTime('mom-reply-'+s.momRepliesReceived));
   s.momRepliesReceived++;s.momReadCount=1+s.momRepliesReceived;save();scroll();
   if(s.momRepliesReceived<incoming.length)waitForMom();else complete();
  },s.momRepliesReceived===0?2200:1700);
 }
 if(s.mom<0){
  p.append(b('回复',chooseMomReply,'phone-reply-entry'));scroll();return;
 }
 const own=chatMessage(list,s.momReplySent?T.replies[s.mom]:'',true,'',s.momReplySent?messageTime('player-reply'):null);
 for(let i=0;i<s.momRepliesReceived;i++)chatMessage(list,incoming[i],false,'',messageTime('mom-reply-'+i));
 if(!s.momReplySent){
  let n=0;
  own.bubble.classList.add('chat-sending');
  typing=setInterval(()=>{
   own.bubble.textContent=T.replies[s.mom].slice(0,++n);scroll();
   if(n>=T.replies[s.mom].length){
    clearInterval(typing);typing=null;own.bubble.classList.remove('chat-sending');
    s.momReplySent=true;own.row.before(el('div',chatTimeLabel(messageTime('player-reply')),'chat-time'));save();refreshPhoneGuide();waitForMom();
   }
  },38);
 }else if(s.momRepliesReceived<incoming.length)waitForMom();
 else complete();
 for(const update of s.momUpdates)chatMessage(list,update.text,true,'',update.time);
 scroll();
}

function albumImage(photo){
 const image=el('span','','album-image');
 image.setAttribute('role','img');image.setAttribute('aria-label',photo.title);
 const picture=document.createElement('img');
 picture.alt='';picture.decoding='async';
 picture.onerror=()=>{
  if(photo.fallbackImage&&!picture.dataset.fallback){picture.dataset.fallback='true';picture.src=A[photo.fallbackImage];return}
  picture.remove();image.classList.add('album-image-pending');
  add(image,el('span',photo.title,'album-placeholder-title'),el('span','照片待补充','album-placeholder-note'));
 };
 picture.src=A[photo.image];image.append(picture);
 return image;
}

function album(){
 const p=phonePanel('album',L.album);p.classList.add('gallery-app');
 const scroll=el('div','','album-scroll');p.append(scroll);
 add(scroll,el('h2','所有照片'),el('p',T.cameraRoll.length+' 张照片','album-count'));
 let lastDate='',grid=null;
 for(const [index,photo] of T.cameraRoll.entries()){
  if(photo.date!==lastDate){
   lastDate=photo.date;
   scroll.append(el('h3',photo.date,'album-date'));
   grid=el('div','','album-grid');scroll.append(grid);
  }
  const tile=b('',()=>{albumScrollTop=scroll.scrollTop;albumDetail(index,tile)},'album-thumb');
  tile.setAttribute('aria-label',photo.title);tile.title=photo.title;
  tile.append(albumImage(photo));grid.append(tile);
 }
 scroll.scrollTop=albumScrollTop;
}

let albumViewer=null;
function closeAlbumViewer(immediate=false){if(albumViewer)albumViewer.close(immediate)}
function albumDetail(index,tile){
 closeAlbumViewer(true);
 const photo=T.cameraRoll[index],stage=document.querySelector('.phone-stage'),guide=$('phone-guide');
 if(!stage||!guide)return;
 if(photo.story!==undefined)mark('album'+photo.story);
 const oldNodes=Array.from(guide.childNodes),previousFocus=document.activeElement;
 guide.replaceChildren(el('span','照片回忆','guide-eyebrow'),el('h2',photo.title),el('p',photo.date,'muted'),el('p',photo.text));
 const overlay=el('div','','album-viewer');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','false');overlay.setAttribute('aria-label',photo.title);
 const close=b('关闭照片 ×',()=>closeAlbumViewer(),'album-viewer-close');
 const image=albumImage(photo);image.classList.add('album-expanded');
 overlay.append(image,close);stage.append(overlay);
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let animation=null,closing=false;
 const source=tile?tile.getBoundingClientRect():null;
 function frames(){
  const target=(image.querySelector('img')||image).getBoundingClientRect();
  if(!source||!target.width||!target.height)return null;
  return [{transform:`translate(${source.left+source.width/2-target.left-target.width/2}px,${source.top+source.height/2-target.top-target.height/2}px) scale(${source.width/target.width},${source.height/target.height})`,opacity:.5},{transform:'none',opacity:1}];
 }
 function animateOpen(){if(closing||reduced)return;const values=frames();if(values)animation=image.animate(values,{duration:280,easing:'cubic-bezier(.2,.7,.2,1)'})}
 const picture=image.querySelector('img');
 if(picture&&!picture.complete)picture.addEventListener('load',animateOpen,{once:true});else animateOpen();
 const onKey=event=>{if(event.key==='Escape'){event.preventDefault();closeAlbumViewer()}if(event.key==='Tab'){event.preventDefault();close.focus()}};
 document.addEventListener('keydown',onKey);
 overlay.onclick=event=>{if(event.target===overlay)closeAlbumViewer()};
 const controller={close(immediate){
  if(closing&&!immediate)return;closing=true;
  document.removeEventListener('keydown',onKey);if(animation)animation.cancel();
  const finish=()=>{overlay.remove();guide.replaceChildren(...oldNodes);if(previousFocus&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});if(albumViewer===controller)albumViewer=null};
  const values=frames();
  if(!immediate&&!reduced&&values){animation=image.animate(values.slice().reverse(),{duration:200,easing:'ease-in'});animation.onfinish=finish}else finish();
 }};
 albumViewer=controller;close.focus({preventScroll:true});
}

function jobs(){
 const p=phonePanel('jobs',L.jobs);p.classList.add('recruitment-app');
 for(const [i,j] of T.jobs.entries()){
  const z=b('',()=>job(i),'job');
  add(z,el('strong',j.role),el('div',j.salary),el('div',j.company,'muted'),el('div',j.tags,'small'));p.append(z);
 }
}

function showJobGuide(i){
 currentSceneAction=()=>job(i);
 const guide=$('phone-guide');if(!guide)return;
 guide.replaceChildren(el('span','岗位与简历','guide-eyebrow'),el('h2',T.jobs[i].company),el('p',T.jobs[i].thought),el('p',jobExperienceFeedback(i),'highlight'),el('p',resumePreparationHint(),'muted'));
}
function job(i){
 if(!T.jobs[i])return jobs();
 const j=T.jobs[i],p=phonePanel('job',j.role,false,jobs);p.classList.add('recruitment-app');
 add(p,el('p',salaryText(i),'highlight'));mark('job'+i);
 add(p,el('h2',j.salary),j.company,j.tags,el('h3','岗位介绍'),j.desc,el('h3','企业介绍'));
 const data=T.companyArchives[i];add(p,data.text);
 for(const key of data.images)if(A[key]){const image=art(key);image.alt=j.company+'宣传图';image.onerror=()=>image.remove();p.append(image)}
 if(i===2){s.archive=true;save()}
 showJobGuide(i);
 if(resumeMaterialStatus().canSubmit)p.append(b(L.submit,()=>confirmJob(i),'primary'));
}
function archive(i=2){return job(i)}
function confirmJob(i){
 if(!Number.isInteger(i)||!T.jobs[i])return jobs();
 if(!resumeMaterialStatus().canSubmit)return job(i);
 const p=phonePanel('confirm',L.submitTo+' '+T.jobs[i].company,false,()=>job(i));
 p.classList.add('recruitment-app');showJobGuide(i);
 add(p,T.confirm,salaryText(i),'实际录用与面试安排，以后续通知为准。');
 const message=el('p','','submission-status');message.setAttribute('role','status');
 const submit=b(L.confirm,async()=>{
  if(!resumeMaterialStatus().canSubmit)return job(i);
  submit.disabled=true;message.textContent='正在提交，请稍候……';
  try{
   if(typeof Cloud!=='undefined'&&Cloud.enabled){await Cloud.submit(i);ending()}
   else{s.job=i;s.ending=i;save();ending()}
  }catch(error){if(typeof Cloud!=='undefined')Cloud.fail(error);message.textContent=error.message+' 本次未显示投递成功，可稍后重试或在“续玩”中查看云端进度。'}
  finally{submit.disabled=false}
 },'primary');
 p.append(b(L.prepare,()=>job(i)),submit,message);
 if(typeof Cloud!=='undefined'&&!Cloud.enabled)add(p,el('p','当前为本机试玩，不会产生云端投递记录或求职编号。','muted'));
}

function jobExperienceFeedback(i){
 if(i===0)return s.found.report?'课程项目里的装配与记录，可以用来说明自己的基础经验。':'这份工作从基础做起，认真检查和记录也很重要。';
 if(i===1)return s.car?'小车调试已经完成。虽然项目规模不同，至少可以把那次接线和排查的经历讲清楚。':'这份岗位涉及设备调试，自己还有不少现场经验需要积累。';
 return s.car?'已经尝试过小车调试，也许可以从设备测试与记录开始，了解工程机器人。':s.found.selfIntro?'把对新事物的兴趣说清楚了，接下来还需要学习真正的操作与测试。':'月球工程听起来很远，但眼下的工作似乎还是从地面测试开始。';
}

function momUpdateChoices(){
 const choices=[];
 if(resumeMaterialStatus().canSubmit)choices.push('简历已经整理得差不多了，准备再投几份试试。');
 else choices.push('今天准备好好改改简历，再看看招聘信息。');
 if(s.job!==null)choices.push('今天又投了一份简历，有消息了再告诉你。');
 else choices.push('工作还在慢慢找，你们也照顾好自己，别太担心。');
 if(s.car)choices.push('之前课程设计的小车终于调好了，原来再试试还是能做成的。');
 return choices;
}
function sendMomUpdate(){
 if(!s.tasksUnlocked||s.momUpdates.length)return;
 interactionDialog('给妈妈说说近况',dialog=>{
  for(const text of momUpdateChoices())dialog.append(b(text,()=>{
   if(s.momUpdates.length){dialog.close();return}
   s.momUpdates.push({text,time:syncGameClock()});save();dialog.close();mom();
   const guide=$('phone-guide');if(guide)add(guide,el('p','近况已经告诉妈妈了。','highlight'));
  },'intro-choice'));
 });
}
