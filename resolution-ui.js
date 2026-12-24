import {reactiveBurst} from './combat.js'
import {widthOf,reach,bodyHeight} from './scale.js'
import {terrain} from './manual-aro.js'
import {dodgeRoute,snapContact} from './dodge-route.js'
const id=u=>(u.side?'R':'B')+String(u.slot+1).padStart(2,'0')+' '+u.name
const dot=(p,r,c,fill=c)=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+r+'" fill="'+fill+'" stroke="'+c+'" stroke-width=".055"/>'
const line=(path,c,w=.09)=>'<polyline points="'+path.map(p=>p.x+','+p.y).join(' ')+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" stroke-linejoin="round"/>'
const fmt=n=>(n||0).toFixed(2)+'″'
const at=(svg,e)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
function map(ctx,key,path,size){
 const min=k=>Math.min(...path.map(p=>p[k])),max=k=>Math.max(...path.map(p=>p[k]))
 const span=Math.max(size,max('x')-min('x')+3,max('y')-min('y')+3)
 const start=k=>(max(k)+min(k)-span)/2
 return '<svg id="'+key+'" viewBox="'+start('x')+' '+start('y')+' '+span+' '+span+'"><defs><pattern id="choiceGrid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" stroke="#2d4855" stroke-width=".033" fill="none"/></pattern></defs><rect x="-24" y="-24" width="48" height="48" stroke="#7299a0" stroke-width=".08" fill="url(#choiceGrid)"/>'+terrain(ctx.walls)+
 dot({x:0,y:0},.64,'#e8be6c','#5e5131')+(ctx.field?.zones||[]).map(z=>dot(z,z.r||2.5,'#c3d6db','#98cad024')).join('')+
 (ctx.cyber?.snapshot?.()||[]).filter(z=>Number.isFinite(z.x)).map(z=>dot(z,.38,'#b696f2','#483360')).join('')+
 ctx.troops.filter(v=>ctx.present(v)&&!v.hidden).map(v=>dot(v,widthOf(v),v.side?v.camo?'#ffda94':'#ff9786':'#82eaf3',v.side?'#732e32':'#15586b')+
 '<text x="'+v.x+'" y="'+(v.y+.112)+'" font-size=".31" text-anchor="middle" fill="white">'+(v.side&&v.camo?'?':id(v).split(' ')[0])+'</text>').join('')+'<g class="ink"></g></svg>'
}
export function createResolutionUI(ctx,aro){
 const {$,popup}=ctx
 let pending=false
 function finish(callback,data){
  if(!pending)return
  pending=false;$('modal').close()
  return callback(data)
 }
 function intercepts(shots,done){
  pending=true
  const picked=new Map()
  let i=0
  function draw(){
   const {v,prey,points,route,boundary,sf}=shots[i]
   let k=0
   popup('<section class="late" id="interceptPanel"><header><small>结算　/　射击 '+(i+1)+' · '+shots.length+'</small><h2>选择目标经过的位置</h2></header><div class="lateGrid">'+map(ctx,'interceptMap',route,8)+
   '<article><b class="blue">'+id(v)+' · S'+(v.s??2)+'</b><p>'+v.gun+(sf?' · 压制 B3':' · B'+reactiveBurst(v))+'</p><b class="red">'+id(prey)+' · S'+(prey.s??2)+'</b><p>'+(boundary==null?'移动 '+fmt(route.at(-1).d):'首段 '+fmt(boundary)+'　第二段 '+fmt(route.at(-1).d-boundary))+'</p><output id="laneDetail"></output><input aria-label="受击位置" type="range" id="aroIntercept" min="0" max="'+(points.length-1)+'" value="0"><p>点金色路径或拖动滑块。往返经过同一位置时用滑块切换。确认后量射程并投骰。</p><button id="laneBest">交给自动选择</button></article></div><footer><small>青线首段　紫线第二段　金点可选</small><button class="hot" id="interceptCommit">'+(i+1===shots.length?'确认受击点':'确认并选择下一人')+'</button></footer></section>')
   const svg=$('interceptMap'),slider=$('aroIntercept')
   const prefix=line(route.filter(p=>boundary==null||p.d<=boundary),'#4bd6df',.16)+(boundary==null?'':line(route.filter(p=>p.d>=boundary),'#ba91fc',.16))+points.map(p=>dot(p.point,.04,'#ffce68')).join('')
   function select(n){
    k=n;slider.value=String(k)
    const p=points[k].point
    $('laneDetail').textContent=(boundary!=null&&p.d>boundary?'第二段':'首段')+' · 累计 '+fmt(p.d)+' · 高 '+fmt(p.z)+(p.prone?' · 俯卧':'')
    svg.querySelector('.ink').innerHTML=prefix+line([v,p],'#ffe3a2',.045)+dot(p,widthOf(prey),'#ffe078','#fbd57338')+dot(p,.09,'#fff')
   }
   slider.oninput=()=>select(+slider.value)
   svg.onclick=e=>{
    const p=at(svg,e),d=q=>ctx.dist(p,q.point)
    select(points.reduce((a,q,j)=>d(q)<d(points[a])?j:a,k))
   }
   function next(){
    if(++i<shots.length)draw()
    else finish(done,picked)
   }
   $('laneBest').onclick=next
   $('interceptCommit').onclick=()=>{picked.set(v,{prey,index:k});next()}
   select(0)
  }
  draw()
 }
 function dodge(p,done){
  pending=true
  const {v,roll,stationary}=p,limit=stationary?0:v.evade/(v.prone?2:1)
  let goals=[],facing=Math.round(v.facing||0),problem=''
  const norm=d=>(Math.round(d)%360+360)%360
  popup('<section class="late" id="dodgePanel"><header><small>效果　/　'+p.index+' · '+p.total+'</small><h2>'+id(v)+'　闪避成功</h2></header><div class="lateGrid">'+map(ctx,'dodgeMap',[v],Math.max(7,2*limit+2))+
   '<article><b class="blue">'+(roll?.opposed?'对抗':'普通')+'成功　['+(roll?.values||[])+'] ≤ '+roll?.sv+'</b><p>'+(stationary?'警告带来的闪避只可原地转向。':'点地图逐段移动。点敌人可尝试接敌，选好位置后调整朝向。')+'</p><output id="moveDetail"></output><div id="moveProblem" role="status"></div><div '+(stationary?'hidden':'')+'><button id="dodgeUndo">撤回</button> <button id="aroStay">原地</button> <button id="dodgeSuggest">建议路线</button></div><label id="angleRead" for="aroFacing"></label><input type="range" id="aroFacing" min="0" max="359"></article></div><footer><small>每格 1″　闪避移动不会触发新 ARO</small><button class="hot" id="dodgeCommit">确定落点和朝向</button></footer></section>')
  const svg=$('dodgeMap'),slider=$('aroFacing')
  const check=path=>dodgeRoute(ctx,v,path,stationary)
  function draw(){
   const {cost,end,route}=check(goals)
   $('moveDetail').textContent=fmt(cost)+' / '+fmt(limit)+'　高度 '+fmt(end.z)
   $('moveProblem').textContent=problem
   $('dodgeUndo').disabled=!goals.length
   $('angleRead').textContent='朝向 '+norm(facing)+'°　右 0° · 下 90°'
   slider.value=String(norm(facing))
   const ray=(f,r)=>({x:end.x+Math.cos(f*Math.PI/180)*r,y:end.y+Math.sin(f*Math.PI/180)*r})
   svg.querySelector('.ink').innerHTML=(limit?dot(v,limit,'#59d9e4','#52f6ef11'):'')+line(route,'#fbda77')+
    dot(end,widthOf(v),'#ffcf69','#fed35842')+line([end,ray(facing,1.15)],'#ffe291')+line([ray(facing-90,.8),ray(facing+90,.8)],'#ffde80',.04)
  }
  function add(path){
   const result=check(path)
   problem=result.error||''
   if(!problem)goals=path
   draw()
  }
  if(!stationary)svg.onclick=e=>{
   const {x,y}=at(svg,e)
   add([...goals,snapContact(ctx,v,check(goals).end,{x,y})])
  }
  $('dodgeUndo').onclick=()=>add(goals.slice(0,-1))
  $('aroStay').onclick=()=>add([])
  $('dodgeSuggest').onclick=()=>{const q=p.suggest();facing=q.facing;add(q.goals)}
  slider.oninput=()=>{facing=+slider.value;draw()}
  $('dodgeCommit').onclick=()=>{
    const error=finish(done,{goals,facing:norm(facing)})
    if(error){pending=true;$('modal').showModal();problem=error;draw()}
  }
  draw()
 }
 return {intercepts,dodge,get pending(){return pending}}
}
