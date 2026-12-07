// 第一幕探索与简历规则。薪资规则集中在此调整。
const requiredTasks = [
  {id:'transcript', name:'整理成绩单', place:'看看资料袋里，都放着些什么吧。', done:()=>!!s.found.transcript, open:()=>folder()},
  {id:'oldResume', name:'整理求职意向', place:'再看看电脑里的旧简历，还有哪里能改一改。', done:()=>!!s.found.oldResume, open:()=>computer()},
  {id:'selfIntro', name:'整理自我介绍', place:'翻翻书架上的书，也许能想起该怎么介绍自己。', done:()=>!!s.found.selfIntro, open:()=>books()}
];
const optionalTasks = [
  {name:'阅读课程报告', hint:'电脑里那份课程报告，好像还没仔细看完。', reward:'补充基础项目经历', done:()=>!!s.found.report, points:1},
  {name:'阅读两本书', hint:'有几本书很久没翻了，再看看吧。', reward:'梳理兴趣', done:()=>s.books.length>=2, points:1},
  {name:'主动联系妈妈', hint:'最近忙着找工作，也跟妈妈说说自己的近况吧。', reward:'表达近况', done:()=>Array.isArray(s.momUpdates)&&s.momUpdates.length>0, points:1},
  {name:'试印橡皮章', hint:'以前刻的橡皮章还在，要不要再印一次？', reward:'补充动手兴趣', done:()=>!!s.stamp, points:1},
  {name:'完成小车线路调试', hint:'那辆没调好的小车，也许还能再试试。', reward:'补充调试实践', done:()=>!!s.car, points:2}
];
const baseSalaries=[7500,18000,12000];
function resumeEvaluation(){
  const score=optionalTasks.reduce((sum,task)=>sum+(task.done()?task.points:0),0);
  const tier=score===0?0:score<=2?1:score<=4?2:score===5?3:4;
  return {score,bonus:[0,.05,.10,.15,.20][tier],label:['基础','有所充实','经历完整','实践突出','充分准备'][tier]};
}
function salaryText(job){
  const bonus=resumeEvaluation().bonus;
  return '月薪 ¥'+Math.round(baseSalaries[job]*(1+bonus)).toLocaleString()+'/月';
}
function taskPanel(interactive=true){
 const box=el('section','','task-panel');
 add(box,el('h2','今日任务'),el('p','整理和完善简历，然后挑选岗位投递。','muted'));
 function group(title,tasks,expanded){
  const details=document.createElement('details');details.className='task-group';details.open=expanded;
  const done=tasks.filter(task=>task.done()).length;
  details.append(el('summary',title+' '+done+'/'+tasks.length));
  for(const task of tasks){
   const row=interactive&&task.open?b('',task.open,'task-item'):el('div','','task-item');
   row.classList.add(task.done()?'task-done':'task-pending');
   add(row,el('span',task.done()?'✓':'○','task-check'),el('span',task.name),el('small',task.hint||task.place));
   details.append(row);
  }
  box.append(details);
 }
 group('必需材料',requiredTasks,true);group('额外探索',optionalTasks,false);
 add(box,el('p',resumeMaterialStatus().canSubmit?'简历已经可以投递，也可以再探索一会儿。':'先把三项必需材料准备好。','muted'));
 return box;
}
function selfIntro(bookIndex=s.selectedBook){
 const draft=T.bookIntros[bookIndex];if(!draft||!s.books.includes(bookIndex))return;
 interactionDialog('整理自我介绍',dialog=>{
  add(dialog,'读过《'+T.books[bookIndex][0]+'》，你想这样介绍自己：',draft);
  if(s.found.selfIntro)add(dialog,'确认后会替换原来的自我介绍。');
  dialog.append(b('确认加入简历',()=>{
   s.selfIntro=draft;s.selfIntroBook=bookIndex;
   const body=document.querySelector('.context-body');materialComplete('selfIntro',body);
   dialog.close();add(body,el('p','自我介绍已写入简历。','highlight'));
  },'primary'));
 });
}

// 额外材料范围待后续确定；仅在这里接入清单，不根据探索分判断完成。
const resumeExtraMaterialRules=null;
function resumeMaterialStatus(){
 const canSubmit=requiredTasks.every(task=>task.done());
 const allComplete=canSubmit&&Array.isArray(resumeExtraMaterialRules)&&resumeExtraMaterialRules.length>0&&resumeExtraMaterialRules.every(rule=>rule.done());
 return {canSubmit,allComplete,state:!canSubmit?'A':allComplete?'C':'B'};
}
function resumePreparationHint(){
 const status=resumeMaterialStatus();
 if(!status.canSubmit)return '简历还没整理好，先准备好了再来看看吧。';
 return status.allComplete?'材料已经比较全面，可以直接投递。':'三项必需材料已经齐全，可以投递，也可以继续完善简历。';
}
