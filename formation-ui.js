// Map coordinates stay in inches. Only this view applies the SVG projection.
import {routeCamera} from './route-view.js'
import {present} from './life.js'
import {wallContact} from './formation-vertical.js'
const palette=['#5de5ff','#ffce70','#8ce6a6','#c3a6ff','#fa95ae']
const round=p=>Math.round(p*100)/100
const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI
const fmt=x=>x.toFixed(2)+'″'
const norm=t=>((Math.round(t)+180)%360+360)%360-180
const compass=t=>(norm(t)+450)%360
const num=u=>(u.side?'R':'B')+String(u.slot+1).padStart(2,'0')
const clamp=n=>Math.min(24,Math.max(-24,n))

export function routeEditor(ctx,units,plan,submit,suggest,second=false,{live=false}={}){
 const {$,popup,R=12.5/25.4,walls=[],troops}=ctx
 const leader=units[0],modal=$('modal')
 let selected=0,result,skill=!second&&leader.wall?'climb':'move',zoom=false,manual=false,drag=null,tick=100,frame=0,view
 let camera,overview=false,committing=false,walkTime=0,stride=0,runKey='',held={}
 if(skill!=='move')live=false
 const drafts={}
 let orders={skill}
 const index=()=>units[selected].id
 const draft=()=>orders[index()]??={points:[]}
 const row=()=>result.rows[selected]
 const color=i=>palette[i%palette.length]
 popup('<section id="ftRoute">'+
   '<header><div><small>火力组　/　'+(second?'第二段移动　·　首段已锁定':'第一段移动')+'</small><h2>'+leader.name+' 领队　·　逐人规划</h2></div><button id="ftView"></button><button id="ftCancel">取消 Esc</button></header>'+
   '<div class="ftLayout"><section class="ftDiagram"><div class="ftMap">'+
   '<svg id="ftBoard" role="img" aria-label="移动路线图，点击添加路点，右键设定朝向" viewBox="0 0 560 560"></svg>'+
   '<button id="ftZoom">＋ 聚焦</button><small id="ftScale"></small></div>'+
   '<div class="ftScrub"><button id="ftRun">▶ 预览</button><input type="range" id="ftTime" min="0" max="100" value="100" aria-label="预览进度"><output id="ftClock">100%</output></div>'+
   '<div id="ftHeight"></div></section><aside>'+
   '<nav id="ftSkills" '+(second?'hidden':'')+'><button data-skill="move">步行 / 翻越</button><button data-skill="jump">跳跃</button><button data-skill="climb">攀爬</button></nav>'+
   '<div id="ftCurrent"></div><div id="ftMembers"></div><div id="ftChoices"></div>'+
   '<div class="ftTools"><button id="ftUndo">撤销路点</button><button id="ftStay">本员待命</button><button id="ftSuggest">建议本员路线</button></div>'+
   '<div class="ftHeading"><div><b>落点朝向</b><output id="ftDegrees"></output><button id="ftAim">地图定向</button></div>'+
   '<div><button id="ftLess">−5°</button><input type="range" min="0" max="359" step="1" id="ftYaw" aria-label="落点朝向"><button id="ftMore">＋5°</button></div>'+
   '<small>北 0°　·　东 90°　·　南 180°　·　西 270°</small></div>'+
   '<p id="ftHint"></p><div id="ftLiveTools"><button id="ftWide">全组视角</button><button id="ftPreview">同步预览</button></div>'+
   '<div id="ftMessage" role="status"></div>'+
   '<button id="ftHold">全组原地行动</button><button id="ftCommit" class="hot">'+(second?'完成双移　·　结算本令':'全组一起走　↵　·　1 道命令')+'</button></aside></div></section>')
 const board=$('ftBoard'),time=$('ftTime'),yaw=$('ftYaw')
 function stop(){
   if(frame)cancelAnimationFrame(frame)
   frame=0
   $('ftRun').textContent='▶ 预览'
   $('ftPreview').textContent='同步预览'
 }
 const coords=e=>{
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse())
   return {x:round(clamp(view.x+(p.x-280)/view.k)),y:round(clamp(view.y+(p.y-280)/view.k))}
 }
 function draw(){
   const rows=result.rows,active=row()
   const left=Math.min(...rows.map(r=>r.u.x-r.budget)),top=Math.min(...rows.map(r=>r.u.y-r.budget))
   const right=Math.max(...rows.map(r=>r.u.x+r.budget)),bottom=Math.max(...rows.map(r=>r.u.y+r.budget))
   const k=zoom?252/(Math.max(2,active.budget)+.72):510/Math.max(right-left,bottom-top,11)
   const x=zoom?active.u.x:(left+right)/2,y=zoom?active.u.y:(top+bottom)/2
   view={x,y,k}
   const sx=v=>round(280+(v-x)*k),sy=v=>round(280+(v-y)*k),xy=p=>sx(p.x)+','+sy(p.y)
   const r=round(R*k)
   const circle=(p,r,fill,stroke,extra='')=>'<circle cx="'+sx(p.x)+'" cy="'+sy(p.y)+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" '+extra+'/>'
   const label=(p,s,c,dy=4)=>'<text x="'+sx(p.x)+'" y="'+(sy(p.y)+dy)+'" fill="'+c+'">'+s+'</text>'
   let svg='<defs><pattern id="ftGrid" patternUnits="userSpaceOnUse" x="'+sx(0)+'" y="'+sy(0)+'" width="'+k+'" height="'+k+'"><path d="M '+k+' 0H0V'+k+'" stroke="#3a5a66" fill="none" stroke-width=".85"/></pattern></defs>'
   const world=' x="'+sx(-24)+'" y="'+sy(-24)+'" width="'+(48*k)+'" height="'+(48*k)+'"'
   svg+='<rect'+world+' fill="#142b38"/><rect'+world+' fill="url(#ftGrid)" stroke="#76909e" stroke-width="2"/>'
   svg+=circle({x:0,y:0},2.8*k,'#eec75f0a','#877950','stroke-dasharray="4 4"')+circle({x:0,y:0},.64*k,'#766545','#edd28d')
   for(const t of walls){
     const w=t.w*k,h=t.h*k,cx=sx(t.cx),cy=sy(t.cy)
     svg+='<g transform="translate('+cx+' '+cy+') rotate('+(-t.rot*180/Math.PI)+')"><rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" fill="'+(t.tall?'#314e5e':'#574c3c')+'" stroke="'+(t.tall?'#5c7a8a':'#92815e')+'" stroke-width="1.5"/>'
     const flip=Math.cos(t.rot)<0?' transform="rotate(180)"':''
     if(w>35&&h>20)svg+='<text y="4"'+flip+' fill="#b1c0cb">'+(t.height||0).toFixed(1)+'″</text>'
     svg+='</g>'
   }
   for(const s of walls.stairs||[]){
     const w=s.w*k,h=s.h*k
     svg+='<g transform="translate('+sx(s.cx)+' '+sy(s.cy)+') rotate('+(-s.rot*180/Math.PI)+')"><rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" fill="#43565f" stroke="#9faeb6"/>'
     for(let j=1;j<10;j++)svg+='<path stroke="#a2b6be" d="M'+(-w/2)+' '+(h*(.1*j-.5))+' h'+w+'"/>'
     svg+='</g>'
   }
   for(const p of ctx.cyber?.nodes||[]){
     const c=p.side===leader.side?'#61a9c4':'#ec756a'
     svg+=circle(p,r,'#0d2437',c)+label(p,'R',c)
   }
   for(const u of troops){
     if(u.hidden||!present(u)||units.includes(u))continue
     const c=u.side===leader.side?'#61a9c4':'#ec756a'
     svg+=circle(u,r,'#192836',c,'stroke-width="1.5"')+label(u,u.camo?'?':String(u.slot+1),c)
   }
   if(skill!=='climb')svg+=circle(active.origin,k*active.budget,color(selected)+'08',color(selected)+'65','stroke-dasharray="3 5"')
   svg+=circle(rows[0].end,k*(8+2*R),'none','#f3b96665','stroke-dasharray="11 6"')
   for(const [i,a] of rows.entries()){
     const c=color(i)
     svg+=circle(a.origin,r,'#07182399',c,'stroke-dasharray="3 4"')
     if(a.points.length){
       svg+='<polyline points="'+(a.error?[a.origin,...a.points]:a.route).map(xy).join(' ')+'" stroke="'+(a.error?'#fc8273':c)+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="'+(i===selected?3:2)+'" fill="none"/>'
       for(const [j,p] of a.points.entries()){
         svg+=circle(p,5,c,'#142437','stroke-width="1.5"')
         if(i===selected)svg+=label(p,String(j+1),c,-9)
       }
     }
     if(a.invalid)svg+=circle(a.invalid,11,'none','#ff685c','stroke-width="2"')
   }
   for(const i of [...rows.keys()].sort((a,b)=>Number(a===selected)-Number(b===selected))){
     const a=rows[i],c=color(i),active=i===selected
     const p=tick?a.path[Math.ceil(a.path.length*tick/100)-1]:a.origin
     const rot=p.facing??a.u.facing??-90,span=r+25
     svg+='<g transform="translate('+xy(p)+') rotate('+rot+')"><path d="M0 '+(-span)+' A'+span+' '+span+' 0 0 1 0 '+span+' Z" fill="'+c+'19" stroke="'+c+'55"/>'+
       '<path d="M'+(r+1)+' -4 L'+(r+14)+' 0 L'+(r+1)+' 4 Z" fill="'+c+'"/></g>'
     svg+=circle(p,r,active?c:'#132433',c,'stroke-width="2"')+label(p,(i?'':'★')+String(a.u.slot+1),active?'#092234':c)
     if(p.z>.01)svg+=label(p,(p.wall?'挂墙 ':'↑ ')+p.z.toFixed(1)+'″',c,-r-6)
   }
   svg+='<g fill="#d0e6f2"><path d="M24 14 l-6 17 6 -4 6 4Z"/><text x="24" y="46">北</text></g>'
   board.innerHTML=svg
   $('ftScale').textContent='每格 1″　·　'+(skill==='climb'?'':'彩圈为 MOV，')+'金圈为控制区'
   $('ftZoom').textContent=zoom?'− 全组':'＋ 聚焦'
   $('ftClock').textContent=tick+'%';time.value=tick
   const high=Math.max(...active.route.map(p=>p.z))
   if(high>.01){
     const path=[active.origin,...active.path]
     const h=p=>round(39-p.z*31/high)
     const q=path[Math.ceil(tick*active.path.length/100)]
     $('ftHeight').innerHTML='<svg viewBox="0 0 475 46" role="img" aria-label="垂直路线剖面"><path d="M4 40H355" stroke="#415666"/><polyline fill="none" stroke-width="2" stroke="'+color(selected)+'" points="'+path.map((p,i)=>round(5+i*345/active.path.length)+','+h(p)).join(' ')+'"/><circle cx="'+(5+tick*3.45)+'" cy="'+h(q)+'" r="4" fill="#fff"/><text x="367" y="18">高度 '+fmt(q.z)+'</text><text x="367" y="37">最高 '+fmt(high)+'</text></svg>'
   }else $('ftHeight').replaceChildren()
 }
 function refresh(reuse=null){
   $('ftRoute').classList.toggle('live',live)
   $('ftView').textContent=live?'路线图 M':skill==='move'?'3D 操控 M':'3D 预览 M'
   $('ftWide').textContent=overview?'跟随视角':'全组视角'
   stop();tick=100
   result=reuse||plan(orders)
   const a=row(),fixed=!!a.fixed
   for(const b of $('ftSkills').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.skill===skill))
   $('ftCurrent').textContent=(skill==='move'?'正在操控　':'路线预览　')+num(a.u)+' '+a.u.name+'　·　剩余 '+fmt(Math.max(0,a.budget-a.distance))
   $('ftHint').textContent=skill==='move'&&live?'WASD 移动，Q / E 转向，Shift + WASD 翻越。Tab 换人，M 看路线图。未安排的成员原地待命。':skill==='move'?'点击加路点，拖动调整，右键定向。翻越矮障碍请点其后方。贴墙落点可下令攀爬。':
     skill==='jump'?'全组声明跳跃。点各人落点，未指定者待机。普通跳跃用整令，待机者仍可行动。':
     '全组声明攀爬。每人可选择墙面或待机。必须从墙边开始，挂墙后只能继续攀爬。'
   $('ftMembers').innerHTML=result.rows.map((v,i)=>
      '<button data-route="'+i+'" style="--ink:'+color(i)+'" aria-pressed="'+(i===selected)+'"><strong>'+num(v.u)+'　'+v.u.name+(i?'':' ★')+'</strong><b>'+
      fmt(v.distance)+' / '+v.budget+'″</b><small>'+
      (v.fixed?v.fixed+' · 待机':v.error?'路线无效':v.kind==='idle'?'待机':v.end.wall?'挂墙':skill==='jump'?'跳跃':skill==='climb'?'攀爬':v.route.some(p=>p.vault)?'翻越 · '+v.points.length+' 路点':v.points.length?v.points.length+' 路点':orders[v.u.id]?.facing!=null?'原地转向':'原地待命')+
      (v.out?'　·　超出控制区':'')+'</small><small>高 '+fmt(v.end.z)+'　'+compass(v.facing)+'°</small></button>').join('')
   const choices=a.choices?.jobs||[]
   const buttons=choices.map((j,i)=>'<button data-climb="'+i+'" aria-pressed="'+(orders[index()]?.choice===i&&orders[index()]?.hang==null)+'">'+j.reason+'　'+fmt(j.cost)+'</button>').join('')
   const hang=choices.length?'<div class="ftHang"><label>挂墙高度 <input id="ftHang" type="number" min="0.5" max="12" step=".1" value="'+(orders[index()]?.hang??1.5)+'"></label>″<button id="ftGrip">停在墙上</button></div>':''
   $('ftChoices').innerHTML=fixed?'':skill==='climb'?(buttons+hang||'<small>'+(a.choices?.issue||'请先移动到底座贴墙的位置')+'</small>'):
      skill==='jump'?'<button id="ftUp">原地垂直跳</button><small>点击地图改为跳向另一落点</small>':''
   $('ftUndo').disabled=!a.points.length&&!orders[index()]?.points?.length
   $('ftStay').disabled=fixed||!orders[index()]
   $('ftSuggest').disabled=!!fixed
   for(const node of [yaw,$('ftLess'),$('ftMore'),$('ftAim')])node.disabled=fixed||a.kind==='idle'||!!a.end.wall
   $('ftAim').textContent=manual?'请点地图':'地图定向'
   $('ftAim').setAttribute('aria-pressed',String(manual))
   yaw.value=compass(a.facing);$('ftDegrees').textContent=compass(a.facing)+'°'
   const warn=result.warnings?.join('　')
   $('ftMessage').textContent=result.error||warn||(skill!=='move'?result.job.short?'待机成员可用 J 继续移动':'全员整令 · 确认后直接结算':'路线有效　·　确认后全组同时移动')
   $('ftMessage').className=result.error||warn?'warn':''
   $('ftHold').hidden=second||skill!=='move'||result.rows.some(r=>r.points.length||orders[r.u.id]?.facing!=null)
   $('ftCommit').disabled=!result.job
   if(!result.job&&!result.rows.some(r=>r.error)&&skill==='move')$('ftMessage').textContent=live?'仅编辑当前成员，确认前不扣命令。':'点选成员并添加路点，或按 M 进入 3D 操控。'
   if(!live)draw()
   else if(!root.contains(document.activeElement))root.focus({preventScroll:true})
 }
 $('ftSkills').onclick=e=>{
   const next=e.target.dataset.skill
   if(second||!next||next===skill)return
   release();if(next!=='move')live=false
   drafts[skill]=orders;skill=next;orders=drafts[skill]||{skill}
   manual=false;refresh()
 }
 $('ftChoices').onclick=e=>{
   const a=row(),choice=e.target.dataset.climb
   if(e.target.id==='ftUp')draft().points=[a.origin]
   else if(e.target.id==='ftGrip'){
     draft().choice=0;draft().hang=Number($('ftHang').value);draft().points=[a.origin]
   }else if(choice!=null){
     delete draft().hang;draft().choice=Number(choice);draft().points=[a.choices.jobs[choice].path.at(-1)]
   }else return
   manual=false;refresh()
 }
 const setFacing=t=>{if(row().fixed||row().kind==='idle'||row().end.wall)return;draft().facing=norm(t);manual=false;refresh()}
 $('ftMembers').onclick=e=>{
   const b=e.target.closest('button[data-route]')
   if(!b)return
   chooseMember(Number(b.dataset.route))
 }
 $('ftAim').onclick=()=>{manual=!manual;refresh()}
 yaw.oninput=()=>setFacing(Number(yaw.value)-90)
 $('ftLess').onclick=()=>setFacing(row().facing-5)
 $('ftMore').onclick=()=>setFacing(row().facing+5)
 $('ftZoom').onclick=()=>{zoom=!zoom;draw()}
 $('ftUndo').onclick=()=>{release();draft().points.pop();delete draft().choice;delete draft().hang;manual=false;refresh()}
 $('ftStay').onclick=()=>{release();delete orders[index()];manual=false;refresh()}
 $('ftSuggest').onclick=()=>{
   const advice=suggest(skill)
   if(row().fixed)return
   if(!advice){$('ftMessage').textContent='暂时没有可用路线，请手动指定。';return}
   release()
   if(!advice[index()]){$('ftMessage').textContent='此成员暂时没有可用的推荐路线。';return}
   orders[index()]=advice[index()]
   manual=false;refresh()
 }
 board.oncontextmenu=e=>{e.preventDefault();setFacing(angle(row().end,coords(e)))}
 board.onpointerdown=e=>{
   if(e.button!==0||row().fixed)return
   e.preventDefault()
   const p=coords(e)
   if(manual){setFacing(angle(row().end,p));return}
   if(skill==='climb')return
   const points=draft().points
   if(skill==='jump')points.length=0
   let j=points.findLastIndex(q=>Math.hypot(q.x-p.x,q.y-p.y)*view.k<=8)
   if(j<0){j=points.length;points.push(skill==='move'?wallContact(ctx,row().u,p):p)}
   drag={id:e.pointerId,j}
   board.setPointerCapture(e.pointerId);refresh()
 }
 board.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return
   const p=coords(e)
   draft().points[drag.j]=skill==='move'?wallContact(ctx,row().u,p):p;refresh()
 }
 board.onpointerup=board.onpointercancel=()=>{drag=null}
 time.oninput=()=>{stop();tick=Number(time.value);draw()}
 $('ftRun').onclick=()=>{
   if(frame){stop();return}
   if(tick===100)tick=0
   const start=performance.now()-tick*24
   const play=t=>{
     if(!modal.open||!board.isConnected)return
     tick=Math.min(100,Math.max(0,Math.round((t-start)/24)))
     draw()
     if(tick<100)frame=requestAnimationFrame(play)
     else stop()
   }
   $('ftPreview').textContent='停止预览';$('ftRun').textContent='Ⅱ 暂停';frame=requestAnimationFrame(play)
 }
 function release(){
   held={};runKey='';stride=0
 }
 function chooseMember(i){
   if(i<0)return
   release();selected=i;manual=false;refresh()
 }
 function drive(dt){
   if(!live||frame||committing||skill!=='move'||row().fixed)return
   const turn=Number(!!held.KeyE)-Number(!!held.KeyQ)
   const x=Number(!!held.KeyD)-Number(!!held.KeyA),y=Number(!!held.KeyW)-Number(!!held.KeyS)
   if(!x&&!y&&!turn){stride=0;return}
   const a=row(),dir=norm(a.facing+turn*Math.max(1,Math.round(112*dt)))
   const r=dir*Math.PI/180,remaining=a.budget-a.distance
   const v={x:Math.cos(r)*y-Math.sin(r)*x,y:Math.sin(r)*y+Math.cos(r)*x}
   const length=Math.hypot(x,y)
   let next={points:[...a.points],facing:dir}
   if(length&&remaining>.0001){
     v.x/=length;v.y/=length
     const key=[selected,dir,x,y].join('/')
     const advance=Math.min(remaining,3.2*dt)
     const jump=ctx.vertical?.autoCross?.({...a.u,...a.end},v,remaining,advance,held.ShiftLeft||held.ShiftRight)
     if(runKey===key&&!jump)next.points.pop()
     const end=jump?.end||{x:a.end.x+v.x*advance,y:a.end.y+v.y*advance}
     next.points.push(end)
     const trial=plan({...orders,[index()]:next})
     const err=trial.rows[selected].error
     if(err&&!err.startsWith('终点与')){
       $('ftMessage').textContent=err+'　·　可侧移绕开，或按 Shift + WASD 翻越矮墙'
       $('ftMessage').className='warn';stride=0
       return
     }
     runKey=jump?'':key
     walkTime+=dt
     stride=.41*Math.sin(walkTime*14)
     orders[index()]=next
     refresh(trial)
   }else if(turn){runKey='';setFacing(dir)}
   else stride=0
 }
 const root=$('ftRoute')
 const render=(dt,renderer)=>{
   if(!live||!root.isConnected)return false
   camera??=routeCamera(ctx,units,palette)
   drive(dt)
   camera.render(renderer,result.rows,selected,tick,overview||!!frame||committing,stride)
   return true
 }
 ctx.routeView=render
 function cleanup(){
   stop();release();camera?.dispose()
   if(ctx.routeView===render)delete ctx.routeView
   window.removeEventListener('keyup',up)
   window.removeEventListener('blur',release)
   modal.removeEventListener('keydown',otherKey)
   modal.removeEventListener('cancel',cancel)
   modal.removeEventListener('close',closed)
 }
 function closed(){if(!modal.open||!root.isConnected)cleanup()}
 function cancel(e){if(committing)e.preventDefault()}
 function up(e){delete held[e.code];if(/^Key[WASD]$/.test(e.code))runKey=''}
 window.addEventListener('keyup',up)
 window.addEventListener('blur',release)
 modal.addEventListener('cancel',cancel)
 modal.addEventListener('close',closed)
 root.onkeydown=e=>{
   if(e.metaKey||e.altKey||e.ctrlKey||e.target.type==='number')return
   const k=e.code
   if(committing){e.preventDefault();return}
   if(k==='KeyM'||k==='Tab'&&live||k==='Enter'&&e.target===root||/^(Digit|Numpad)\d$/.test(k)||live&&['Enter','Backspace','Space'].includes(k)){
     e.preventDefault();e.stopPropagation()
     if(e.repeat)return
     if(k==='KeyM')$('ftView').click()
     else if(k==='Tab'||k==='Space')chooseMember((selected+(e.shiftKey?-1:1)+units.length)%units.length)
     else if(k==='Enter')$('ftCommit').click()
     else if(k==='Backspace')$('ftUndo').click()
     else chooseMember(units.findIndex(u=>(u.slot+1)%10===+k.at(-1)))
   }else if(live&&/^Key[WASDQE]$|^Shift(Left|Right)$/.test(k)){
     e.preventDefault()
     if(e.repeat)return
     if(frame){stop();tick=100}
     held[k]=true
     if(!k.startsWith('Shift'))drive(.045)
   }
 }
 // A button inside the member list can be recreated on any keystroke.
 // Keep keyboard input on a persistent, focusable part of the dialog.
 root.tabIndex=-1
 function otherKey(e){if(!root.contains(e.target)&&root.isConnected)root.onkeydown(e)}
 modal.addEventListener('keydown',otherKey)
 root.addEventListener('click',e=>{
   if(live&&e.target.type!=='range'&&modal.open)root.focus({preventScroll:true})
 })
 $('ftView').onclick=()=>{release();live=!live;manual=false;refresh();root.focus({preventScroll:true})}
 $('ftWide').onclick=()=>{overview=!overview;refresh()}
 $('ftPreview').onclick=()=>{release();$('ftRun').click()}
 $('ftCancel').onclick=()=>{cleanup();modal.close()}
 $('ftHold').onclick=()=>{
   const hold=plan({skill:'move',hold:true})
   if(hold.job)finish(hold.job)
 }
 function finish(job){
   cleanup()
   modal.close()
   submit(job)
 }
 $('ftCommit').onclick=()=>{
   if(committing)return
   const {job}=plan(orders)
   if(!job){refresh();return}
   if(!live||!result.rows.some(a=>a.distance>.001)){finish(job);return}
   stop();release();committing=true;tick=0
   root.classList.add('executing')
   root.inert=true
   $('ftCurrent').textContent='全组同步移动'
   const duration=540+Math.min(1600,Math.max(...result.rows.map(a=>a.distance))*225)
   let start
   function travel(t){
     if(!root.isConnected||!modal.open)return
     start??=t
     tick=Math.min(100,100*(t-start)/duration)
     if(tick<100)frame=requestAnimationFrame(travel)
     else finish(job)
   }
   frame=requestAnimationFrame(travel)
 }
 refresh()
 if(live)root.focus({preventScroll:true})
}
