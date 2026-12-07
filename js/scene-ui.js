// 查看面板覆盖展示区，原场景与交互状态保留在原位。
let currentSceneAction=null;
let inspection=null;
let explorationPreview=null;
function contextPanel(id=''){
 const shell=el('aside','','panel context-panel');
 const body=el('div','','context-body');if(id)body.id=id;
 shell.append(body,el('div','','scene-operation'));
 if(s.tasksUnlocked){
  const operation=shell.querySelector('.scene-operation');
  const help=el('div','','context-help');
  const hint=b(hintButtonText(),()=>confirmHint(hint,output));hint.disabled=s.hintsUsed>=3;
  const output=el('p','','hint-output');output.setAttribute('role','status');
  help.append(hint);shell.replaceChildren(body,operation,help);body.append(output);
 }
 return {shell,body};
}
function syncInspectionControls(){
 document.querySelectorAll('.exploration-toggle').forEach(button=>{button.hidden=!!inspection});
 document.querySelectorAll('[data-inspection]').forEach(button=>{
  const active=inspection?.kind===button.dataset.inspection;
  button.querySelector('.tool-label').textContent=(active?'收起':'打开')+(button.dataset.inspection==='resume'?'简历':'任务');
  button.setAttribute('aria-expanded',String(active));
 });
 document.querySelectorAll('.context-body').forEach(body=>{
  body.classList.toggle('inspection-hidden',!!inspection);body.inert=!!inspection;
 });
 document.querySelectorAll('.context-help, .scene-operation').forEach(help=>{help.hidden=!!inspection});
 const body=document.querySelector('.context-body');
 if(inspection?.kind==='resume'&&body){
  body.classList.remove('inspection-hidden');body.inert=false;
  if(!inspection.summary||inspection.body!==body){
   inspection.body=body;inspection.nodes=Array.from(body.childNodes);inspection.scroll=body.scrollTop;
   inspection.summary=el('div','','resume-status');
   add(inspection.summary,el('h2','简历准备情况'),el('p',resumePreparationHint()));
   body.replaceChildren(inspection.summary);
  }
 }
}
function closeInspection(restoreFocus=true){
 if(!inspection)return;
 const {stage,overlay,focus,children,body,nodes,scroll}=inspection;
 overlay.querySelectorAll('.paper-document').forEach(paper=>paper.dispose?.());
 if(body&&nodes){body.replaceChildren(...nodes);body.scrollTop=scroll}
 overlay.remove();stage.classList.remove('inspection-host','inspection-open');
 for(const [child,inert] of children)child.inert=inert;
 inspection=null;syncInspectionControls();
 if(restoreFocus&&focus?.isConnected)focus.focus({preventScroll:true});
}
function toggleInspection(kind){
 if(explorationPreview)return;
 if(inspection?.kind===kind){closeInspection();return}
 const focus=document.activeElement;
 closeInspection(false);closeAlbumViewer(true);
 const stage=document.querySelector('#screen .scene-visual, #screen .scene, #screen .phone-stage');
 if(!stage)return;
 stage.classList.add('inspection-open');
 const overlay=el('section','','inspection-view inspection-'+kind);
 overlay.tabIndex=-1;overlay.setAttribute('role','region');overlay.setAttribute('aria-label',kind==='resume'?'个人简历':'今日任务');
 if(kind==='resume'){
  overlay.append(resumePaper());
 }else overlay.append(taskPanel(false));
 const children=Array.from(stage.children).filter(child=>!child.classList.contains('scene-tools')&&!child.classList.contains('exploration-toggle')).map(child=>[child,child.inert]);
 for(const [child] of children)child.inert=true;
 inspection={kind,stage,overlay,focus,children};
 stage.classList.add('inspection-host');stage.append(overlay);syncInspectionControls();overlay.focus({preventScroll:true});
}
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 if(explorationPreview){event.preventDefault();closeExplorationPreview()}
 else if(inspection){event.preventDefault();closeInspection()}
});
function scenePage(v,title,imageKey=null,again=null){
 const e=screen(v,title);e.classList.add('scene-screen');
 currentSceneAction=again||room;
 const stage=el('section','','scene-visual');stage.dataset.content=v;e.append(stage);
 if(imageKey)stage.append(sceneImage(imageKey,title));
 const p=panel(e);return {stage,p};
}
function sceneImage(key,title){
 const box=el('figure','','scene-figure'),image=art(key,'scene-detail-image');image.alt=title;
 image.onerror=()=>box.replaceChildren(el('div',title+' · 图片待补充','scene-placeholder'));
 box.append(image);return box;
}
function explorationHint(){
 const groups=[
  {id:'transcript',texts:['毕业材料好像都放在桌上的资料袋里，也许能找到用得上的东西。','桌上电脑旁边的资料袋里，应该放着成绩单。也许可以翻出来看看。','试试打开桌上的资料袋，再打开成绩单，把它收好，教育经历就有依据了。']},
  {id:'oldResume',texts:['电脑里那份没改完的旧简历，也许可以再打开看看。','试试电脑桌面上的“旧版简历.docx”，也许能把求职意向写得更具体。','打开电脑里的旧版简历，选一个想尝试的方向，再确认写入求职意向，也许就能迈出下一步。']},
  {id:'selfIntro',texts:['翻翻书架上的《三体》或《故事》，说不定能想起自己平时对什么感兴趣。','读读书架上的《三体》或《故事》，也许能把平时的兴趣整理成一段自我介绍。','试试打开书架，选《三体》或《故事》，再点击封面，把感想整理进自我介绍。']}
 ];
 let pool=groups.filter(group=>!s.found[group.id]).flatMap(group=>group.texts.map((text,i)=>({id:group.id+i,text})));
 if(!pool.length){
  pool=[{id:'submit',text:'简历已经准备好了，也许可以打开手机里的招聘软件，看看有没有愿意尝试的岗位。'}];
  if(!s.found.report)pool.push({id:'report',text:'电脑里那份课程报告，好像还没仔细看完。再打开看看，也许能想起原来的项目。'});
  if(s.books.length<2)pool.push({id:'books',text:'有几本书很久没翻了，再读一本，也许会想起更多以前的兴趣。'});
  if(!s.momUpdates.length)pool.push({id:'mom',text:'简历准备得怎么样了？也可以再打开手机，主动跟妈妈说说近况。'});
  if(!s.stamp)pool.push({id:'stamp',text:'以前刻的橡皮章还在，要不要再印一次？'});
  if(!s.car&&s.circuitAttempts<3)pool.push({id:'car',text:'那辆课程设计的小车好像还没调好，也许再试一次，就能把这段经历写得更完整。'});
 }
 const seen=Array.isArray(s.hintsSeen)?s.hintsSeen:[];
 const unused=pool.filter(hint=>!seen.includes(hint.id));const choices=unused.length?unused:pool;
 const hint=choices[Math.floor(Math.random()*choices.length)];s.hintsSeen=[...seen,hint.id];return hint.text;
}

function materialComplete(id,body){
 if(!requiredTasks.some(task=>task.id===id))return;
 s.found[id]=true;
 const firstReady=resumeMaterialStatus().canSubmit&&!s.requiredReadyNotified;
 if(firstReady)s.requiredReadyPending=true;
 save();
 if(firstReady)setTimeout(showResumeReadyNotice,0);
}
function showResumeReadyNotice(){
 if(!s.requiredReadyPending||s.requiredReadyNotified||!resumeMaterialStatus().canSubmit)return;
 if(document.querySelector('.task-introduction'))return;
 const dialog=el('dialog','','task-introduction resume-ready-dialog');dialog.setAttribute('aria-label','简历准备完成');
 add(dialog,el('h2','简历已经准备好了'),el('p','现在可以打开招聘软件投递简历了。如果还想再完善一些，也可以继续在宿舍里探索。'));
 const controls=el('div','','task-intro-controls'),next=b('',()=>dialog.close(),'dialogue-next');
 next.title='知道了';next.setAttribute('aria-label','知道了');controls.append(next);dialog.append(controls);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();next.focus();
 s.requiredReadyPending=false;s.requiredReadyNotified=true;save();
}
function resumePaper(){return resumeDocument(false)}

let sceneUIObservers=[];
function disposeSceneUI(){for(const observer of sceneUIObservers)observer.disconnect();sceneUIObservers=[]}
function watchSceneLayout(){
 mountSceneTools();
 if(typeof ResizeObserver==='undefined')return;
 const root=$('screen'),stage=root.querySelector('.scene-visual, .scene, .phone-stage');if(!stage)return;
 stage.classList.toggle('document-stage',Array.from(stage.children).some(child=>child.classList.contains('paper-document')));
 const observer=new ResizeObserver(()=>{root.style.setProperty('--frame-height',stage.getBoundingClientRect().height+'px')});
 observer.observe(stage);sceneUIObservers.push(observer);
}
function mountSceneTools(){
 const root=$('screen');if(!s.tasksUnlocked||root.querySelector('.scene-tools'))return;
 if(!root.querySelector('.scene-visual, .scene, .phone-stage'))return;
 const tools=el('nav','','scene-tools');tools.setAttribute('aria-label','随身工具');
 for(const [kind,label] of [['resume','简历'],['tasks','任务']]){
  const button=b('',()=>toggleInspection(kind));button.dataset.inspection=kind;button.setAttribute('aria-expanded','false');
  button.append(el('span','打开'+label,'tool-label'));tools.append(button);
 }
 const stage=root.querySelector('.scene-visual, .scene, .phone-stage');stage.append(tools);
 if(['room','computer'].includes(view)&&stage.querySelector('.spot')){
  const toggle=b('显示可探索区域',()=>toggleExplorationPreview(stage,toggle),'exploration-toggle');
  toggle.setAttribute('aria-pressed','false');stage.append(toggle);
 }
 syncInspectionControls();
}
function closeExplorationPreview(){
 if(!explorationPreview)return;
 const {stage,button,children,panel,panelInert,cover}=explorationPreview;
 cover.remove();stage.classList.remove('is-exploration-preview');
 for(const [child,inert] of children)child.inert=inert;
 if(panel)panel.inert=panelInert;
 button.textContent='显示可探索区域';button.setAttribute('aria-pressed','false');explorationPreview=null;
}
function toggleExplorationPreview(stage,button){
 if(explorationPreview){closeExplorationPreview();return}
 if(inspection)return;
 const children=Array.from(stage.children).filter(child=>child!==button).map(child=>[child,child.inert]);
 const panel=document.querySelector('.context-panel'),panelInert=panel?.inert;
 for(const [child] of children)child.inert=true;
 if(panel)panel.inert=true;
 const cover=el('div','','exploration-cover');cover.setAttribute('aria-hidden','true');stage.append(cover);
 explorationPreview={stage,button,children,panel,panelInert,cover};stage.classList.add('is-exploration-preview');
 button.textContent='关闭可探索区域';button.setAttribute('aria-pressed','true');button.focus({preventScroll:true});
}
function interactionDialog(title,build){
 const existing=document.querySelector('.interaction-dialog');if(existing)return existing;
 const previous=document.activeElement,dialog=el('dialog','','task-introduction interaction-dialog');
 dialog.setAttribute('aria-label',title);dialog.append(el('h2',title));
 build(dialog);
 dialog.append(b('取消',()=>dialog.close(),'dialog-cancel'));
 dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});setTimeout(showResumeReadyNotice,0)},{once:true});
 document.body.append(dialog);dialog.showModal();dialog.querySelector('button')?.focus();return dialog;
}
function bindObjectAction(stage,label,action){
 const button=b('',action,'object-action');button.setAttribute('aria-label',label);button.title=label;stage.append(button);return button;
}
function sceneControls(body){return body.closest('.context-panel')?.querySelector('.scene-operation')||body}
function sceneAction(body,button){sceneControls(body).append(button);return button}
function hintButtonText(){return s.hintsUsed>=3?'提示已用完':'获得提示（'+(3-s.hintsUsed)+'）'}
function confirmHint(button,output){
 if(s.hintsUsed>=3||document.querySelector('.hint-dialog'))return;
 const dialog=el('dialog','','task-introduction hint-dialog');dialog.setAttribute('aria-label','使用提示');
 add(dialog,el('h2','要使用一次提示吗？'),el('p','本局一共有3次提示机会，目前剩余'+(3-s.hintsUsed)+'次。提示会根据当前进度给出线索，刷新页面不会恢复次数。'));
 const controls=el('div','','modal-actions');
 controls.append(b('取消',()=>dialog.close()),b('使用提示',()=>{
  if(s.hintsUsed>=3)return;
  const text=explorationHint();s.hintsUsed++;save();button.textContent=hintButtonText();button.disabled=s.hintsUsed>=3;output.textContent=text;
  dialog.replaceChildren(el('h2','一点线索'),el('p',text),b('知道了',()=>dialog.close(),'primary'));
 },'primary'));dialog.append(controls);
 dialog.addEventListener('close',()=>{dialog.remove();if(button.isConnected)button.focus()},{once:true});
 document.body.append(dialog);dialog.showModal();controls.querySelector('button').focus();
}
