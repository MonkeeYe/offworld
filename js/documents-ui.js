// 文档由可编辑文字生成；根据展示区高度分页，不缩小正文或嵌套滚动。
function paperSection(title,text,cls=''){
 const block=el('section','','paper-block '+cls);add(block,el('h3',title),el('p',text));return block;
}
function paperDocument(title,blocks,{stamp=false,cls=''}={}){
 blocks=blocks.flatMap(block=>{
  const paragraph=block.querySelector('p'),heading=block.querySelector('h3');
  if(!paragraph||paragraph.textContent.length<=70)return [block];
  const chunks=paragraph.textContent.match(/[\s\S]{1,60}/g)||[];
  return chunks.map((text,i)=>paperSection((heading?.textContent||'正文')+(i?'（续）':''),text));
 });
 const paper=el('article','','paper-document '+cls);paper.setAttribute('aria-label',title);
 const heading=el('h2',title,'paper-heading'),content=el('div','','paper-content');
 const footer=el('div','','paper-pagination'),label=el('span','','paper-page-label');
 let pages=[blocks],index=0;
 const prev=b('上一页',()=>{index--;show()}),next=b('下一页',()=>{index++;show()});
 function show(){index=Math.max(0,Math.min(index,pages.length-1));content.replaceChildren(...pages[index]);label.textContent=(index+1)+' / '+pages.length;prev.disabled=index===0;next.disabled=index===pages.length-1}
 function paginate(){
  const previous=index;pages=[];let page=[];content.replaceChildren();
  for(const block of blocks){
   content.append(block);
   if(page.length&&content.clientHeight>0&&content.scrollHeight>content.clientHeight+1){pages.push(page);page=[block];content.replaceChildren(block)}else page.push(block);
  }
  if(page.length)pages.push(page);if(!pages.length)pages=[[]];index=previous;show();
 }
 footer.append(prev,label,next);paper.append(heading,content,footer);
 if(stamp&&A.schoolSeal){const seal=art('schoolSeal','paper-seal');seal.alt='学校印章';seal.onerror=()=>seal.remove();paper.append(seal)}
 // 首次进入文档和窗口尺寸变化时重新分页；离开场景时统一断开。
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(paginate);observer.observe(content);sceneUIObservers.push(observer);
  paper.dispose=()=>{observer.disconnect();sceneUIObservers=sceneUIObservers.filter(item=>item!==observer)};
 }
 show();return paper;
}
function resumeDocument(old=false){
 const blocks=[paperSection('基本信息',s.playerName+' · 江南大学 · 自动化专业'),paperSection('学习经历','2023年9月入学 · 本科 · 预计2027年6月毕业')];
 blocks.push(paperSection('成绩与学习情况',!old&&s.found.transcript?'已整理成绩单 · GPA 3.08 / 4.0 · 已修学分138':'待补充',!old&&s.found.transcript?'':'resume-pending'));
 blocks.push(paperSection('求职意向',s.found.oldResume?s.careerIntent||T.resume.intent:old?'希望找到一份合适的工作。':'待补充'));
 blocks.push(paperSection('自我介绍',!old&&s.found.selfIntro?s.selfIntro:'待补充',!old&&s.found.selfIntro?'':'resume-pending'));
 blocks.push(paperSection('项目经历',old?'小型电动移动平台课程设计，具体经历待完善。':s.car?T.resume.projectFull:s.found.report?T.resume.projectBase:'待补充'));
 return paperDocument(s.playerName+(old?' · 旧版简历':' · 个人简历'),blocks,{cls:old?'old-resume':'resume-paper'});
}
function studentDocument(kind){
 if(kind==='personal')return paperDocument('学生基本信息表',[
  paperSection('姓名',s.playerName),paperSection('学校与学院','江南大学 · 机械与自动化学院'),paperSection('专业与学号','自动化 · 20230504107'),paperSection('学制与学历','四年 · 本科'),paperSection('在校时间','2023年9月入学 · 预计2027年6月毕业')
 ],{stamp:true});
 if(kind==='graduation'){
  const list=['毕业设计与答辩','归还图书及借用物品','确认毕业材料领取安排','确认档案转递去向','整理宿舍个人物品','办理退宿与钥匙交还'];
  return paperDocument('2027届 · 毕业离校事项清单',list.map((text,i)=>el('p',(i<2?'☑ ':'☐ ')+text,'paper-block departure-item')).concat(el('p','具体安排以学院通知为准。','paper-block')));
 }
 const terms=[
  ['大一上',['高等数学Ⅰ','大学物理Ⅰ','工程制图Ⅰ','程序设计基础','思想道德修养与法律基础'],[72,68,62,75,82]],
  ['大一下',['高等数学Ⅱ','大学物理Ⅱ','电路基础','大学英语Ⅰ','中国近现代史纲要'],[78,71,63,83,84]],
  ['大二上',['大学物理实验','马克思主义基本原理','复变函数与积分变换','模拟电子技术','天文学与宇宙探索','数学物理方法'],[74,81,70,66,76,95]],
  ['大二下',['数字电子技术','信号与系统','电子设计实践','毛泽东思想概论','电影赏析'],[72,67,75,83,96]],
  ['大三上',['自动控制原理','微机原理与接口技术','电机与拖动','工程力学'],[60,73,65,62]],
  ['大三下',['现代控制理论','工业控制网络','传感器与检测技术','专业综合实验'],[68,71,66,79]],
  ['大四上',['智能控制导论','嵌入式系统设计','生产实习'],[70,74,85]],
  ['大四下',['毕业设计（论文）'],[81]]
 ];
 const blocks=[paperSection('学生信息',s.playerName+' · 20230504107 · 自动化'),paperSection('学习时间','2023年9月 — 2027年6月')];
 for(const [term,courses,scores] of terms)for(let i=0;i<courses.length;i++){
  const row=el('div','','paper-block transcript-row');add(row,el('span',term),el('span',courses[i]),el('span',String(scores[i])));blocks.push(row);
 }
 blocks.push(paperSection('学习汇总','平均学分绩点：3.08 / 4.0 · 已修学分：138'));
 return paperDocument('江南大学 · 本科学生成绩单',blocks,{stamp:true});
}
function reportDocument(){
 const blocks=[paperSection('项目名称','小型电动移动平台课程设计'),paperSection('设计目标','搭建能够完成基本移动的小车，了解供电、电机驱动与控制线路之间的关系。'),paperSection('设计思路','由车架承载电源和驱动电机，通过控制线路连接各节点，再逐步检查供电与运动状态。'),paperSection('已完成工作','完成车架与电机装配，整理主要线路，进行了基础控制方案设计。'),paperSection('待完成：线路检查','部分节点连接方向尚未核对，通电前需要逐一检查，避免连接不完整或形成闭环。'),paperSection('待完成：通电调试','线路确认后进行通电测试，记录各节点工作情况，并验证小车的基础移动功能。')];
 if(A.reportDiagram){const figure=el('figure','','paper-block report-figure');const img=art('reportDiagram','report-diagram');img.alt='小车设计示意图';img.onerror=()=>figure.remove();figure.append(img);blocks.push(figure)}
 return paperDocument('小车课程设计报告',blocks);
}
