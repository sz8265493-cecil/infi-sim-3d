// Appended inside the isolated offline lesson entry by faq-build.mjs.
import {category as lessonCategory} from './lobby.js?v=122'
import {FAQ_CASES as probes,runFAQCase as runProbe} from './faq-cases.js?v=122'
function scheduleBoard(){
 if(!window.faqDraw||window.faqQueued)return
 window.faqQueued=requestAnimationFrame(()=>{window.faqQueued=0;window.faqDraw()})
}
const catalog=Object.entries(LESSONS).filter(([id,l])=>lessonCategory(id,l)==='FAQ')
const extraIds=['narrowPassage','lowwall','deployable','rangedDeploy','auditMine80','cybermine'].filter(id=>LESSONS[id])
const deck=$('lobby')
const nav=document.createElement('div')
nav.id='lessonBar'
nav.innerHTML='<button id="toCatalog">‹ 目录</button><b id="caseTitle"></b><button id="startAgain">重置本题</button><button id="switchBoard">平面图</button><button id="resetCamera">全图</button>'
document.body.prepend(nav)
const wrap=svg.parentElement
// Put the board above ancillary reference controls in the narrow practice pane.
$('lessonPanel').after(wrap)
const board3D=document.createElement('div')
board3D.id='faqScene';wrap.append(board3D)
let spatial=true,showing=false,view3D=null
const selectCases=$('lessonSelect')
selectCases.replaceChildren(...[...catalog,...extraIds.map(id=>[id,LESSONS[id]])].map(([id,l])=>new Option(l.title,id)))
function chooseMode(){
 board3D.hidden=!spatial
 svg.style.visibility=spatial?'hidden':'visible'
 $('switchBoard').textContent=spatial?'平面图':'三维图'
 $('resetCamera').hidden=!spatial
 scheduleBoard()
}
$('switchBoard').onclick=()=>{spatial=!spatial;chooseMode()}
$('resetCamera').onclick=()=>view3D?.reset()
window.faqDraw=()=>{
 if(!showing||!spatial||!state.lesson)return
 const points=state.order?.linkedMove?.path||state.order?.path||[]
 const data={lesson:state.lesson,selected:state.selected,terrain:terrain.flatMap(t=>E.terrainParts(t)),zones:state.zones,
  path:points,units:state.units.filter(S.onTable).map(v=>({id:v.id,x:v.x,y:v.y,z:v.z||0,side:v.team,
   facing:v.facing,height:K.marker(v)&&v.isDeployable?40/25.4:E.height(v),radius:E.radius(v),marker:K.marker(v),
   name:K.marker(v)?'◇ 迷彩 S'+(v.isDeployable?2:v.s)+(v.mim?' −'+Math.abs(v.mim):''):K.visibleName(v)+(v.mim?' · 拟态 −'+Math.abs(v.mim):''),device:v.isDeployable}))}
 view3D?.draw(data)
}
function sendClick(p,e){
 const event=new MouseEvent('click',{bubbles:true,altKey:e.altKey,shiftKey:e.shiftKey})
 event.faqPoint={x:E.clamp(p.x,0,48),y:E.clamp(p.y,0,48)}
 svg.dispatchEvent(event)
 scheduleBoard()
}
async function startCase(id){
 if(!LESSONS[id])return
 history=[];state=initial('encounter');state.appMode='tutorial'
 await loadLesson(id)
 if(state.lesson!==id){$('caseFail').textContent='无法打开该场景，请返回目录重试。';return}
 showing=true;lobby.enter();nav.hidden=false
 document.body.dataset.case=id;selectCases.value=id
 $('caseTitle').textContent=LESSONS[id].title
 $('caseTitle').title=LESSONS[id].instructions||LESSONS[id].question
 document.querySelector('.workspace').scrollTop=0
 view3D??=frameElement.createLessonView(board3D,sendClick)
 chooseMode();window.faqDraw()
}
function menu(){
 showing=false;nav.hidden=true;deck.hidden=false;document.body.classList.add('in-lobby')
 const card=([id,l],i)=>'<button class="lesson-card" data-lesson="'+id+'"><small>'+String(i+1).padStart(2,'0')+'　/　'+safeText(l.kind)+'</small><h3>'+safeText(l.title)+'</h3><p>'+safeText(l.question)+'</p><span>进入演练 ↗</span></button>'
 const checks=probes.map(q=>{
  const res=runProbe(q.id)
  return '<details data-check="'+res.pass+'"><summary>'+(res.pass?'✓ ':'× ')+safeText(q.title)+'</summary>'+res.rows.map(r=>'<p>'+safeText(r.label)+'　实测 '+safeText(JSON.stringify(r.actual))+'　预期 '+safeText(JSON.stringify(r.expected))+'</p>').join('')+'</details>'
 }).join('')
 deck.innerHTML='<div class="faqDeck"><small>FIELD ACADEMY　/　N5.3</small><h1>FAQ 演示 · '+catalog.length+' 题</h1><p>演练会暂停当前对局。双方均由你操作，默认随机掷骰，可在题目中切换教学骰。拖动地图旋转，滚轮缩放，Shift 拖动平移。需要精确点位或模板预览时可切换平面图。</p><input type="search" id="findCase" placeholder="搜索规则、装备或问题"><div id="caseFail" role="alert"></div><div id="faqCards" class="faqCards">'+catalog.map(card).join('')+'</div><h2>移动与部署物加练</h2><div class="faqCards">'+extraIds.map((id,i)=>card([id,LESSONS[id]],i)).join('')+'</div><h2>独立规则检查 · '+probes.length+' 项</h2>'+checks+'</div>'
 $('findCase').oninput=()=>deck.querySelectorAll('[data-lesson]').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes($('findCase').value.trim().toLowerCase()))
 for(const b of deck.querySelectorAll('[data-lesson]'))b.onclick=()=>startCase(b.dataset.lesson)
 deck.scrollTop=0
}
$('toCatalog').onclick=$('homeBtn').onclick=$('tutorialCatalogBtn').onclick=menu
$('startAgain').onclick=()=>startCase(state.lesson)
selectCases.onchange=()=>startCase(selectCases.value)
menu()
