import {blastView} from './blast-view.js'
import {visualHeight} from './camera-clearance.js'
import {directShot,muzzleWorld,dronePose,adjustFall,aimMount} from './shot-director.js'
import {reach} from './scale.js'
import {dodgePose,localTravel} from './stride.js'
import {seatBase} from './stairs.js'
import {ready,present,down,statusName} from './life.js'
import {duels,portraits,publicUnit} from './duel.js'
import {diceAudio} from './dice-audio.js'
import * as T from 'three'
import {diceView} from './dice-view.js'
import {volleyFX} from './volley-fx.js'

const V=(...p)=>new T.Vector3(...p)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>(x=clamp(x),x*x*(3-2*x))
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:(a.z||0)+((b.z||0)-(a.z||0))*t})
const dist3=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0))
const setPoint=(u,p)=>{u.x=p.x;u.y=p.y;u.z=p.z??u.z??0;if(p.prone!==undefined)u.prone=p.prone}
const level=u=>u.z|| (Math.hypot(u.x,u.y)<2.82?.09:0)
const pos=(u,h=0)=>V(u.x,h+level(u),u.y)
const team=u=>u.side?'red':'blue'
const name=u=>'<span class="'+team(u)+'">'+publicUnit(u).name+'</span>'
const types={finish:'补击',lookOut:'警告',vault:'翻越',suppressive:'压制射击',cautious:'谨慎移动',formation:'独立编队移动',stairs:'楼梯移动',discoverShot:'发现 + 射击',pitcher:'投放中继器',destroyRepeater:'清除中继器',hack:'黑客攻击',reset:'重启',discover:'发现',smoke:'投掷烟雾弹',camo:'进入迷彩',jump:'跳跃',climb:'攀爬',delay:'延后反应',shot:'射击',cc:'近战',dodge:'闪避',idle:'移动',doctor:'医生救治',medikit:'医疗枪',contactKit:'接触医疗包',patient:'伤员体质'}
const skill={pitcher:'BS',destroyRepeater:'BS',hack:'WIP',reset:'WIP',discover:'WIP',smoke:'PH',shot:'BS',cc:'CC',dodge:'PH',doctor:'WIP',medikit:'BS',contactKit:'PH',patient:'PH'}
function patientResult(result,patient){
 if(result==='miss')return '未命中 · 仍然'+statusName(patient)
 if(result==='dead')return '救援失败 · 阵亡'
 return down(patient)?'恢复行动':'解除不怕疼'
}
const attack=r=>r.kind==='shot'||r.kind==='cc'
const targeted=r=>attack(r)||r.kind==='hack'||r.kind==='discover'
const tactics=['formation','stairs','discoverShot','pitcher','destroyRepeater','hack','reset','discover','smoke','camo','jump','climb']
const stateLabels={suppressive:'压制射击',immA:'束缚 A',immB:'束缚 B',isolated:'孤立',targeted:'标记',camo:'迷彩',hidden:'隐蔽部署'}
const change=(u,v)=>Object.entries(stateLabels).flatMap(([k,text])=>!!u[k]===!!v[k]?[]:[(v[k]?'':'解除')+text]).join(' · ')
function status(u,v){
 return statusName(v)||change(u,v)||(u.hp!==v.hp?'受伤':'')
}
const safeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const travelKind=f=>f.travel||(['jump','climb'].includes(f.action)?f.action:null)
const pad=n=>String(n).padStart(2,'0')
const burst=r=>r.direct?'模板':r.kind==='shot'||r.kind==='hack'?'B'+r.values.length:r.kind==='dodge'?'PH':r.kind==='cc'?'CC':''
const actionName=(r,active)=>(r.lookOut?'警告转向':(r.kind==='shot'&&!active)?'还击':types[r.kind])+' '+burst(r)
const inches=d=>d.toFixed(1)+'″'

// Travel uses cumulative distance, not displacement. In particular an out-and-
// back order can start and finish on the same spot without having zero length.
function routeStep(key,path,start,end){
 const distance=end.d-start.d
 if(!(distance>.001))return null
 const route=[start,...path.filter(p=>p.d>start.d&&p.d<end.d),end]
 const retreat=key==='return'&&Math.hypot(end.x-path[0].x,end.y-path[0].y)<
   Math.hypot(start.x-path[0].x,start.y-path[0].y)-.02
 return {key,route,distance,mov:(end.physical??end.d)-(start.physical??start.d),retreat,length:Math.min(2.25,.53+distance*.31)}
}
function travel(s,k){
 const p=s.route,d=p[0].d+s.distance*k
 let i=1
 while(i<p.length-1&&p[i].d<d)i++
 const a=p[i-1],b=p[i]
 return {...mix(a,b,clamp((d-a.d)/Math.max(1e-9,b.d-a.d))),a,b,d}
}

// Keep the rifle on the free side of the climb. A whole-base traverse at
// the lip identifies the wall normal on both ascent and descent. A vertical
// move that ends hanging has no traverse, so use the rotated face instead.
function wallPose(p,walls,route){
 let outside=p,x=0,y=0
 if(route?.length>1){
   const a=route[0],b=route.at(-1)
   outside=a.z>b.z?b:a
   const inside=outside===a?b:a
   x=outside.x-inside.x;y=outside.y-inside.y
 }
 if(Math.hypot(x,y)<.001){
   // After descending straight to street level the terminal snapshot no
   // longer carries a wall id. Seek the tangent S2 contact at that point.
   const w=walls.find(t=>p.wall!=null&&t.id===p.wall)||walls.find(t=>{
     const dx=p.x-t.cx,dy=p.y-t.cy
     const x=Math.abs(dx*t.cs-dy*t.sn)-t.w/2,y=Math.abs(dx*t.sn+dy*t.cs)-t.h/2
     return Math.min(x,y)<0&&Math.abs(Math.max(x,y)-12.5/25.4)<.003
   })
   if(!w)return null
   const dx=p.x-w.cx,dy=p.y-w.cy
   const lx=dx*w.cs-dy*w.sn,ly=dx*w.sn+dy*w.cs
   if(Math.abs(lx)-w.w/2>Math.abs(ly)-w.h/2){
     x=Math.sign(lx)*w.cs;y=-Math.sign(lx)*w.sn
   }else{
     x=Math.sign(ly)*w.sn;y=Math.sign(ly)*w.cs
   }
 }
 const len=Math.hypot(x,y)
 if(!(len>.001))return null
 return {outside,x:x/len,y:y/len,yaw:Math.PI/2-Math.atan2(x,-y)-.12}
}

// Compile one resolved order into shots. Every shot uses the same before/after
// snapshots. Changing the view time never consumes an order or rolls a die.
export function storyboard(f){
 const scene=[],units=f.before,actor=units[f.actor],aid=f.medical,patient=aid&&units[aid.patient]
 const exposed=new Set(f.rolls.filter(r=>!f.after[r.id].camo&&!f.after[r.id].hidden).map(r=>r.id))
 const visible=units.map(u=>exposed.has(u.id)?{...u,camo:false,hidden:false}:publicUnit(u))
 const group=(r,save=false)=>{
   const u=r.id==null&&r.nodeId?{side:1-actor.side,name:r.name}:visible[r.id],active=actor.side===u.side
   const label=save?(r.friendly?'误伤 · ':'')+u.name+' 防 '+visible[r.from].name+(r.stat?' '+r.stat+(r.round>1?' · 持续 '+r.round:''):r.kind==='hack'?' BTS':''):r.medical?u.name+' '+(r.reroll?'指挥令重掷':types[r.kind])+' '+skill[r.kind]:
     u.name+' '+(r.follower?'组员':active?'主动':'ARO')+' '+(r.kind==='shot'?burst(r)+' ':tactics.includes(r.kind)?types[r.kind]+' ':'')+(skill[r.kind]||'D20')
   return {...r,label:label+' ≤'+r.sv,side:u.side,save,active}
 }
 const rolls=f.rolls.flatMap((r,index)=>(r.direct||r.values?.length)&&r.kind!=='delay'?[group({...r,index})]:[]),saves=f.saves.filter(r=>r.values?.length).map(r=>group(r,true))
 const main=rolls.find(r=>r.id===actor.id&&!r.precheck)||rolls.find(r=>r.id===actor.id)
 let path=f.path||[],origin=aid?.origin||main?.origin
 const motion=travelKind(f)
 const followers=Object.entries(f.followers||{}).filter(([,route])=>route?.length>1).map(([id,route])=>({id:+id,route,distance:route.at(-1).d}))
 const coordinated=Object.keys(f.followers||{}).length
 // Keep the common planning timestamp even when the leader waits through
 // one leg. Each route's true cumulative inches remain in the frozen film.
 const synchronized=motion==='formation'&&followers.length&&followers.every(v=>v.route.length===path.length)
 if(f.arrival)scene.push({key:'landing',length:1.65})
 if(path.length>1&&(synchronized||path.some(p=>p.vault))){
   const aligned=synchronized?followers:[]
   let clock=0
   const arclength=path.map((p,i)=>{
    if(i)clock+=Math.max(dist3(p,path[i-1]),...aligned.map(v=>dist3(v.route[i],v.route[i-1])),1e-8)
    return clock
   })
   const onClock=(p,i)=>({...p,physical:p.d,d:arclength[i]})
   if(origin)origin=onClock(origin,origin.frame??0)
   path=path.map(onClock)
   for(const v of aligned){v.route=v.route.map(onClock);v.distance=clock}
 }
 let returning=null
 if(path.length>1&&(!f.charge||motion||origin||coordinated)){
   const last=path.at(-1),pivot=Number.isFinite(origin?.d)?origin:last
   const advance=routeStep('move',path,path[0],pivot)
   if(advance)scene.push(advance)
   returning=routeStep('return',path,pivot,last)
   for(const segment of [advance,returning])if(segment)segment.motion=motion
 }
 if(motion==='formation'&&!scene.length&&!returning&&followers.some(v=>v.distance>.001)){
   const distance=Math.max(...followers.map(v=>v.distance))
   scene.push({key:'move',motion,stationary:true,distance,route:[{...path[0],d:0},{...path[0],d:distance}],length:Math.min(2.45,.6+.32*distance)})
 }
 if(f.charge&&!scene.length)scene.push({key:'charge',length:.69})
 if(f.action==='finish'){
   const victim=units[f.target]
   scene.push({key:'action',length:1.42,r:{id:actor.id,to:victim.id,kind:'cc',active:true,finish:true,values:[],kept:[]},
    event:{from:actor,to:victim,side:actor.side,kind:'cc',count:1,start:.2,duration:.94,hit:1}})
 }
 if(aid){
   // A contact kit has no medic roll. Only create the aid action once;
   // the patient's PH test is a consequence, never an ARO against the medic.
   const first=rolls.find(r=>r.medical)
   const r={...first,id:actor.id,to:patient.id,point:patient,kind:f.action}
   const event={kind:f.action,side:actor.side,from:{...actor,...origin},to:patient,
     start:.18,duration:f.action==='medikit'?1.32:1.58,hit:aid.result!=='miss'}
   scene.push({key:'action',r,event,length:event.start+event.duration+.32})
 }
 for(const r of rolls){
   if(r.medical)continue
   const source=units[r.id],key=r.active?'action':'reaction'
   if(r.kind==='dodge'){
     scene.push({key,length:1.04,r})
     continue
   }
   const from=key==='action'&&origin&&!r.follower?{...source,...origin}:source
   const dest=units[r.to]
   const to=r.kind==='reset'?from:r.point?{...dest,...r.point}:dest||from
   const duration={cc:.82,hack:1.27,reset:1.05,discover:1.18,smoke:1.61}[r.kind]??(r.values.length>1?1.21:.93)
   const event={from,to,via:f.initialNodes?.find(n=>n.id===r.via),side:source.side,kind:r.kind,count:r.count||r.values.length,start:.22,duration,hit:r.kept.length}
   scene.push({key,length:event.start+duration+.29,r,event})
 }
 if(returning)scene.push(returning)
 const checks=duels(f,rolls.filter(r=>!r.direct),saves)
 const discovery=checks.find(s=>s.groups[0].precheck)
 if(discovery){
   const index=scene.findIndex(s=>s.r?.precheck)
   scene.splice(index+1,0,discovery)
   checks.splice(checks.indexOf(discovery),1)
 }
 scene.push(...checks)
 const medicAfter=f.after[actor.id]
 const showMedic=aid&&(actor.hp>medicAfter.hp||actor.state!==medicAfter.state||actor.immA!==medicAfter.immA)&&
   dist3(actor,patient)>3.8
 const delay=showMedic?1.04:0
 scene.push({key:'outcome',length:aid?delay+2.52:2.1,delay})
 let end=0,unmasked=false
 for(let s of scene){
  s.discovered=unmasked
  if(s.groups?.[0]?.precheck&&f.discovery?.ok)unmasked=true
  s.start=end;end+=s.length
 }
 // Closest framing priority is damage, successful displacement, then the duel.
 const changed=units.filter(u=>u.hp>f.after[u.id].hp||u.state!==f.after[u.id].state||change(u,f.after[u.id]))
 const moved=units.filter(u=>dist3(u,f.after[u.id])>.001)
 const subject=patient||changed.find(u=>!ready(f.after[u.id]))||changed[0]||moved[0]||actor
 const rival=units[f.target]||units[rolls.find(r=>!r.active)?.id]
 return {scene,end,pathLength:path.at(-1)?.d||0,actor,rival,main,changed,moved,subject,patient,followers,visible,origin,coordinated,motion}
}

export function cinema({$,scene,cam,troops,walls=[],blocked,angle,dist,BASE,circle,beacon,guides}){
 const screen=$('movie'),tray=$('tray'),dice=diceView(tray),fx=volleyFX(scene,cam)
 const pause=$('pauseFilm'),speed=$('speedFilm')
 const stage=portraits(troops),sound=diceAudio($('soundFilm'))
 let run=null,rate=1
 const overlay20=blastView(scene)
 const sync=()=>{if(run?.step)sound.sync(run.step,run.elapsed-run.step.start,rate,run.paused)}
 pause.onclick=()=>{
   if(!run)return
   run.paused=!run.paused;sync()
   pause.textContent=run.paused?'▶　继续':'Ⅱ　暂停 · 空格'
   screen.dataset.paused=String(run.paused)
 }
 speed.onclick=()=>{rate=rate===1?2:rate===2?.5:1;speed.textContent=rate+'×';sync()}
 const cycle=$('angleFilm')
 if(cycle)cycle.onclick=()=>{
  const s=run?.step
  if(!s||s.groups||s.count<2)return
  s.angle=((s.angle||0)+1)%s.count
  draw(s,run.elapsed-s.start)
 }
 const jump=$('stepFilm')
 jump.onclick=()=>{
   if(!run)return
   const next=run.scene.find(s=>s.start>run.elapsed&&(s.groups||s.key==='outcome'))
   if(!next)return
   run.elapsed=next.start
   tick(0)
 }
 $('skipFilm').onclick=()=>{if(run)stop()}
 function play(f,replay,finish,part='all'){
   if(run)return
   const story=storyboard(f)
   story.climbers=new Map()
   for(const [id,route] of [[f.actor,f.path],...Object.entries(f.followers||{})]){
    if((+id===f.actor&&story.motion==='climb')||route.some(p=>p.motion==='climb')){
     story.climbers.set(+id,wallPose(f.before[id],walls,route))
    }
   }
   const hidden=[circle,beacon,...guides(),...troops.flatMap(u=>[u.root,u.base,u.custom].filter(Boolean))]
   const restore=hidden.map(m=>[m,m.visible])
   for(let m of hidden)m.visible=false
   // Shallow geometry/material sharing, independent pose hierarchies.
   const cast=troops.map(u=>{
     const root=(u.custom||u.root).clone(),base=u.base.clone()
     scene.add(root,base)
     return {root,base,body:u.custom&&!root.userData.articulated?null:root.children[0]}
   })
   run={...story,f,cast,restore,finish,part,elapsed:part==='outcome'?story.scene.at(-1).start:0,paused:false,step:null,shown:false}
   screen.hidden=false;document.body.classList.add('playing')
   screen.dataset.paused='false'
   pause.textContent='Ⅱ　暂停 · 空格'
   $('reel').innerHTML='<b>'+(replay?'▶　战报回放':f.medical?'●　战地救援':'●　交战')+'</b>R'+pad(f.round)+'　/　命令 '+pad(f.number)+'<span>　·　同令同时结算</span>'
   tick(0)
 }
 function stop(){
   overlay20.clear()
   const {cast,restore,finish}=run
   for(let {root,base} of cast)scene.remove(root,base)
   for(let [m,visible] of restore)m.visible=visible
   fx.clear();dice.clear();stage.clear();sound.stop();cam.clearViewOffset();run=null
   screen.hidden=true;document.body.classList.remove('playing')
   screen.removeAttribute('data-step');delete screen.dataset.angle;tray.removeAttribute('aria-label')
   finish()
 }
 function describe(s,landed){
   const {f,actor,rival,changed,moved,patient,coordinated,motion}=run,units=s.key==='outcome'||s.route?f.before:run.visible,aid=f.medical
   let cue,title,sub=''
   if(s.key==='landing'){
     cue='增援入场'
     title=name(actor)+' · '+f.arrival.label
     sub=(f.arrival.die?'PH '+f.arrival.sv+' · 掷出 '+f.arrival.die+(f.arrival.success?' 成功':' 回退'):'桌边入场')+' · 本令无局部掩体'
   }else if(s.r?.medical){
     cue='战地救援'
     title=name(actor)+'　'+types[f.action]+' → '+name(patient)
     sub=f.action==='medikit'?inches(aid.range)+'　·　射程 '+(aid.modifier>=0?'+':'')+aid.modifier+(aid.cover?'　·　掩护 −3':'')+'　·　命中后检定 PH':
       f.action==='doctor'?'底座接触　·　医生 WIP ≤ '+s.r.sv:'底座接触　·　伤员 PH ≤ '+s.r.sv
   }else if(s.r){
     const r=s.r,u=units[r.id],to=s.discovered&&r.to===f.discovery?.id?f.after[r.to]:units[r.to],active=s.key==='action'
     cue=(u.side?'敌方':'我方')+(active?'主动':' ARO')
     title=name(u)+'　'+(r.follower?'组员 ':'')+actionName(r,active)+(targeted(r)&&to?' → '+name(to):'')
     const path=targeted(r)&&to&&s.event&&(dist3(s.event.to,to)>.08||dist3(s.event.from,u)>.08)
     const gun=r.kind==='shot'?u.gun+(r.direct?' · 模板自动命中':' · '+r.values.length+' 发'):r.kind==='cc'?'近战武器':safeText(r.why||types[r.kind])
     sub=gun+'　·　'+(path?'沿途射界　·　':'')+(r.opposed?'对抗':'普通')+' '+skill[r.kind]+' ≤ '+r.sv
     if(r.finish){title=name(u)+' 补击 '+name(to);sub='接触昏迷者 · 免攻击骰与过保'}
   }else if(s.route){
     const first=s.key==='move'
     cue=(actor.side?'敌方':'我方')+'移动'
     const cmd=motion?types[motion]:coordinated?'火力组移动':types[f.action]
     const lead=first?aid?'前往救援':cmd&&cmd!=='射击'?cmd:'进入射击位':s.retreat?aid?'救援后回撤':'原路回撤':'继续移动'
     title=name(units[actor.id])+'　'+lead
     sub=(motion==='formation'?'同步路径 ':first?'前进 ':'剩余路径 ')+inches(s.mov??s.distance)+'　·　'+(motion&&motion!=='formation'?'高度 '+inches(s.route[0].z||0)+' → '+inches(s.route.at(-1).z||0):coordinated?'同令激活 '+(coordinated+1)+' 人':first?aid?types[f.action]:f.action==='shot'?'沿途开火':'按原路线移动':'抵达终点后统一结算')
   }else if(s.key==='charge'){
     cue='接敌';title=name(actor)+'　突进 → '+name(rival);sub='移动至底座接触'
   }else if(s.groups){
     title=s.medical?s.groups[0].reroll?'医生指挥令重掷':types[s.groups[0].kind]+'检定':s.key==='save'?(s.groups[0].kind==='hack'?'BTS 过保':'护甲过保'):s.opp?'对抗检定':'普通检定'
     cue='D20'
     sub=s.groups.map(g=>g.label+(landed?' ['+g.values.join(' ')+']':'')).join(' / ')
   }else if(aid){
     const other=f.after[actor.id]
     cue='救援结算'
     title=name(patient)+'　'+patientResult(aid.result,patient)
     const vitality=u=>u.stat+' '+u.hp+' → '+f.after[u.id].hp
     sub=vitality(patient)+(aid.rerolls?'　·　消耗指挥令 × '+aid.rerolls:'')
     if(changed.includes(actor)){
       sub+='　／　'+name(actor)+' '+status(actor,other)+'　'+vitality(actor)
     }
   }else{
     cue='命令结算'
     const outcomes=changed.map(u=>name(f.after[u.id])+' '+status(u,f.after[u.id])).join('　')
     title=outcomes||(motion?types[motion]+'完成':tactics.includes(f.action)?types[f.action]+'结算':f.action==='idle'&&!f.rolls.length?'移动完成':'无人受伤')
     sub=f.notes?safeText(f.notes):moved.length?moved.map(u=>name(u)+' 闪避 '+inches(dist3(u,f.after[u.id]))).join('　'):
       changed.length?changed.map(u=>name(u)+' '+u.stat+' '+u.hp+' → '+f.after[u.id].hp).join('　'):'阵位保持'
   }
   $('cue').textContent=cue;$('headline').innerHTML=title;$('subline').innerHTML=sub
   const effect=landed?s.impact:null
   screen.dataset.impact=effect?.kind||''
   screen.dataset.exchange=String(s.exchange||0)
   screen.dataset.affected=effect?String(effect.side):''
   screen.dataset.feedback=effect?[effect.label,effect.detail].join(' · '):''
   jump.hidden=s.key==='outcome'
   jump.textContent=run.scene.some(x=>x.start>s.start&&x.groups)?'下一投 D':'看结果 D'
   screen.dataset.cues=JSON.stringify(s.sounds||[])
   screen.dataset.part=String(s.serial||0)
   screen.dataset.pair=s.pair?.map(u=>u?.name||'').join('|')||''
   const rows=s.groups?[]:f.rolls.filter(r=>!r.medical||!r.reroll)
   if(!s.groups&&!aid&&!rows.some(r=>r.id===actor.id))rows.unshift({id:actor.id,kind:motion||f.action||'idle',values:[]})
   if(!s.groups&&f.followers)for(const id of Object.keys(f.followers)){
     if(!rows.some(r=>r.id===+id))rows.push({id:+id,kind:'idle',follower:true,values:[]})
   }
   if(!s.groups&&aid){
     if(!rows.some(r=>r.id===actor.id))rows.unshift({id:actor.id,kind:f.action,medical:true,values:[]})
     if(!rows.some(r=>r.id===patient.id))rows.splice(1,0,{id:patient.id,kind:'patient',medical:true,values:[]})
   }
   $('beats').innerHTML=rows.map(r=>{
     const u=units[r.id],v=f.after[r.id],first=r.id===actor.id||r.follower,now=s.r?.id===r.id&&s.r?.to===r.to||s.route&&first
     const act=r.medical?(first?types[f.action]:'伤员'):actionName(r,first)
     let note=(r.follower?'组员':first?'主动':'ARO')+' · '+(r.kind==='shot'?u.gun+(r.to!=null?' → '+name(units[r.to]):''):r.kind==='cc'?'贴身交战':skill[r.kind]?skill[r.kind]+' ≤ '+r.sv:r.follower?'同令行动':'未攻击')
     if(r.medical)note=first?(r.kind==='contactKit'?'接触施救':skill[r.kind]+' ≤ '+r.sv):statusName(u)+(f.action==='medikit'?' · 命中后检定 PH':r.values.length?' · PH ≤ '+r.sv:'')
     if(s.key==='outcome')note=u.stat+' '+u.hp+' → '+v.hp+(statusName(v)||change(u,v)?' · '+(statusName(v)||change(u,v)):['dodge','reset'].includes(r.kind)?(r.kept.length?' · 成功':' · 失败'):'')
     if(s.key==='outcome'&&r.medical&&u===patient&&aid.result==='revived')note+=down(patient)?' · 已苏醒':' · 已恢复'
     if(s.key==='roll'&&landed&&r.values.length)note=(r.opposed?'对抗':'普通')+'　'+r.values.join(' · ')
     if(s.key==='save'&&r.values.length)note=r.kind==='dodge'?(r.kept.length?'闪避成功':'闪避失败'):r.kept.length?'命中 × '+r.kept.length:'未命中'
     return '<div '+(now?'class="playhead '+team(u)+'"':'')+'><i>'+act+'</i>'+name(s.key==='outcome'?v:u)+'<small>'+note+'</small></div>'
   }).join('')
   tray.hidden=!s.groups
   if(effect)tray.setAttribute('aria-description',s.pair[effect.side].name+' '+screen.dataset.feedback)
   else tray.removeAttribute('aria-description')
   if(s.groups)tray.setAttribute('aria-label',landed?s.groups.map(g=>g.label+' ['+g.values.join(' ')+']').join(' / '):'正在掷骰')
   else tray.removeAttribute('aria-label')
 }
 // Animate poses from absolute shot time. No integrating motion or damage
 // between frames, so pause, skipping and replay cannot accumulate drift.
 function pose(s,t){
   const {f,actor,cast,patient,followers,origin}=run
   const unit=f.before,after=f.after,who=s.r
   const result=s.key==='outcome',q=ease(t/.78)
   const state=unit.map(u=>({...u,heading:after[u.id].rot,walk:0,pitch:0,lean:0,dip:0,fall:0,twist:0}))
   if(s.key==='landing'){
    for(const j of f.arrivals||[f.arrival]){
    const v=state[j.id??actor.id]
    v.drop=2.6*(1-ease(Math.min(1,t/.64)))
    v.dip=.22*Math.max(0,1-Math.abs(t-.68)*6)
    }
   }
   if(result){
     for(let a of state){
       const b=after[a.id]
       if(patient&&a.id===patient.id&&down(patient)){
         if(f.medical.result==='revived'){
           // Roll to one side, pull the legs under the hips, then straighten.
           const age=t-s.delay
           a.fall=1-ease((age-.24)/1.08)
           a.brace=ease((age-.28)/.54)*(1-ease((age-.92)/.63))
           a.pitch=-.42*a.brace;a.lean=.17*a.brace
           a.twist=-.28*Math.sin(Math.PI*a.fall)
         }
       }else if(a.hp>b.hp||a.state!==b.state){
         a.pitch=.18*Math.sin(clamp(t/.43)*Math.PI)
         if(!ready(b))a.fall=ease((t-(patient?.id===a.id?s.delay:0)-.17)/.56)
       }
       const path=f.dodgePaths?.[a.id]
       if(path?.length>1){
         const k=clamp(t/1.29),d=path.at(-1).d,p=travel({route:path,distance:d},ease(k))
         Object.assign(a,{x:p.x,y:p.y,z:p.z,evadePose:{k,span:d,dir:localTravel(p.a,p.b,a.heading)}})
       }else if(dist3(a,b)>.001){
         Object.assign(a,mix(a,b,q))
         a.walk=Math.sin(q*15)*.55;a.dip=Math.sin(Math.PI*q)*.09
       }
     }
   }
   if(s.key==='charge'){
     const a=state[actor.id],k=ease(t/s.length)
     Object.assign(a,mix({...actor,...f.charge},actor,k));a.walk=Math.sin(k*18)*.64;a.pitch=-.13
   }
   let track=origin?.d
   if(s.route){
     const mover=state[actor.id],k=ease(t/s.length),p=travel(s,k)
     track=p.d
     setPoint(mover,p)
     const upright=dist3(p.a,p.b)>0&&Math.hypot(p.a.x-p.b.x,p.a.y-p.b.y)<.0001
     if(!upright&&!s.stationary&&dist3(p.a,p.b)>.00001)mover.heading=-angle(p.a,p.b)+(s.retreat?Math.PI:0)
     const stride=Math.sin(Math.PI*k)**.36
     const kind=p.b.motion||s.motion
     if(kind==='jump'||kind==='vault'){
       const arc=Math.sin(Math.PI*k)
       mover.walk=.42*arc
       mover.pitch=-.14*arc;mover.lean=.09*arc
       mover.brace=.59*arc
       mover.dip=.16*(Math.exp(-((k-.88)**2)/.004)+Math.exp(-((k-.09)**2)/.003))
     }else{
       mover.walk=s.stationary||dist3(p.a,p.b)<.00001?0:.61*Math.sin(k*s.distance*8.6)*stride*(s.retreat?-1:1)
       mover.pitch=(kind==='climb'?-.034:s.retreat?.045:-.105)*stride
       if(kind==='climb'){
         mover.twist=.052*Math.sin(k*s.distance*8.6)*stride
         mover.brace=.22*stride
       }
     }
   }
   if(!result&&followers.length&&Number.isFinite(track)){
     const fraction=s.stationary?ease(t/s.length):clamp(track/Math.max(.0001,run.pathLength))
     for(const path of followers){
       const v=state[path.id],p=travel(path,fraction)
       setPoint(v,p)
       if(s.route&&path.distance>.001&&dist3(p.a,p.b)>.00001){
         v.heading=-angle(p.a,p.b)
         v.walk=.58*Math.sin(p.d*8.6)*Math.sin(Math.PI*fraction)**.36
         v.pitch=-.095
         const lift=Math.sin(Math.PI*fraction)
         if(p.b.motion==='climb'){
          v.pitch=-.034*lift;v.brace=.22*lift;v.twist=.052*Math.sin(p.d*8.6)*lift
         }else if(p.b.motion==='jump'||p.b.motion==='vault'){
          v.walk=.42*lift;v.pitch=-.14*lift;v.lean=.09*lift;v.brace=.59*lift
         }
       }
     }
   }
   if(who){
     const a=state[who.id],target=state[who.to]
     // A shooter may intercept a different member at a different point.
     if(origin)setPoint(state[actor.id],origin)
     if(who.point&&who.to!=null&&who.kind==='dodge'&&target)setPoint(target,who.point)
     if(s.event){
       const ev=s.event,k=clamp((t-ev.start)/ev.duration)
       if(target&&who.kind!=='reset')setPoint(target,ev.to)
       if(dist3(a,ev.to)>.001)a.heading=-angle(a,ev.to)
       if(who.kind==='smoke'){
         const arm=Math.sin(Math.PI*clamp(k/.48))
         a.pitch=-.29*arm;a.twist=.64*arm;a.lean=-.16*arm
       }else if(['hack','discover','reset'].includes(who.kind)){
         const wave=Math.sin(Math.PI*k)
         a.pitch=-.12*wave;a.twist=(who.kind==='discover'?.47:.21)*Math.sin(2*Math.PI*k)
         a.lean=-.06*wave
       }else if(who.medical){
         if(who.kind==='medikit'){
           a.pitch=(down(target)?-.075:-.015)*Math.sin(k*Math.PI)+.037*Math.sin(Math.PI*clamp(k/.19))
         }else{
           const bend=ease(k/.32)*(1-ease((k-.69)/.31))
           a.brace=bend*(down(target)?1:.2)
           a.pitch=-.57*a.brace;a.twist=.14*bend;a.lean=.08*bend
         }
       }else if(who.kind==='cc'){
         const wave=Math.sin(k*Math.PI)
         a.twist=.68*Math.sin(2*k*Math.PI+.3);a.pitch=-.11*wave
         target.twist=.62
         a.lean=.095*wave
       }else{
         const spacing=.35/(1+.35*(ev.count-1))
         for(let i=0;i<ev.count;i++){
           const bump=Math.sin(Math.PI*clamp((k-i*spacing)/(.88*spacing)))
           a.pitch+=.071*bump
         }
       }
       if(attack(who)&&target&&ev.hit)target.pitch=.115*Math.sin(Math.PI*clamp((k-.55)/.38))
     }else{
       const duck=Math.sin(Math.PI*ease(t/s.length))
       a.lean=-.27*duck;a.pitch=-.20*duck;a.dip=.18*duck
     }
   }
   for(let u of state){
     const {root,base,body}=cast[u.id]
     const recovering=result&&patient?.id===u.id&&f.medical.result==='revived'
     const show=result||s.discovered&&u.id===f.discovery?.id?after[u.id]:s.route?u:run.visible[u.id]
     u.hidden=show.hidden;u.camo=show.camo;u.name=show.name
     base.visible=!u.hidden&&present(u)&&!(result&&patient?.id===u.id&&f.medical.result==='dead'&&t-s.delay>1.64)
     root.visible=base.visible&&!u.camo
     if(base.visible)base.position.copy(pos(u))
     if((down(u)||u.prone)&&!recovering)u.fall=1
     if(!root.visible){if(base.visible)seatBase(base,u,walls,null);continue}
     const climb=run.climbers.get(u.id)
     const wall=climb&&(s.route||who?.to===u.id||u.wall)?climb:u.wall?wallPose(u,walls):null
     let shift=0
     if(wall){
       const {outside,x,y,yaw}=wall
       const inward=(outside.x-u.x)*x+(outside.y-u.y)*y
       const w=1-ease((inward-.045)/.89)
       const turn=yaw-u.heading
       u.heading+=Math.atan2(Math.sin(turn),Math.cos(turn))*w
       shift=.12*w
     }
     const brace=u.brace||0
     root.position.copy(pos(u,BASE+(u.drop||0)+u.fall*.14-brace*.118))
     if(base.visible)seatBase(base,u,walls,root)
     if(shift){root.position.x+=wall.x*shift;root.position.z+=wall.y*shift}
     // Pivot about the middle of the body so a fall stays near the base.
     adjustFall(root,u)
     root.rotation.set(u.fall*1.52,u.heading,0,'YXZ')
     if(body){
       if(!s.event&&state.some(v=>v.side!==u.side&&ready(v)&&dist3(u,v)<reach(u,v)+.05))u.twist=.58
       body.rotation.set(u.pitch,u.twist,u.lean)
       body.position.set(0,-u.dip-.05*Math.abs(u.walk),0)
       // Counter-translate about the hip, keeping the torso attached to both legs.
       if(brace)body.position.add(V(0,.893,0).sub(V(0,.893,0).applyQuaternion(body.quaternion)))
       const [_,left,right]=root.children
       left.rotation.x=u.walk-.13*u.fall+.48*brace;right.rotation.x=-u.walk+.08*u.fall-.53*brace
       if([1,3,4].includes(u.s)&&!root.userData.articulated)dronePose(u,body,left,right)
       else if(u.evadePose)dodgePose(root,body,u.evadePose.k,u.evadePose.dir,u.evadePose.span)
       if(who?.id===u.id&&s.event?.kind==='shot')aimMount(root,body,u,s.event.to)
     }else{
       root.rotateX(u.pitch);root.rotateY(u.twist);root.rotateZ(u.lean)
     }
   }
   return state
 }
 function draw(s,t){
   const {actor,rival,f,subject,changed,moved}=run
   if(cycle)cycle.hidden=!!s.groups
   if(s.groups){
     delete screen.dataset.angle
     stage.pose(s,t)
     dice.render(s,t)
     return
   }
   const state=pose(s,t),result=s.key==='outcome'
   const medicCloseup=result&&t<s.delay
   let a=state[s.r?.id??actor.id],b=state[s.r?.to??rival?.id]
   if(s.r?.kind==='smoke')b={...s.event.to,id:-1,point:true,name:'烟雾落点',side:a.side,fall:0}
   if(['pitcher','destroyRepeater'].includes(s.r?.kind))b={...s.event.to,id:-1,point:true,name:s.r.kind==='pitcher'?'投射落点':'中继器',side:s.r.kind==='pitcher'?a.side:1-a.side,fall:0}
   if(s.key==='landing'||s.r?.kind==='reset'||b?.hidden)b=null
   if(b===a)b=state[actor.id]
   if(b===a||s.r?.kind==='dodge'&&b&&blocked(a,b))b=null
   if(medicCloseup){
     a=state[actor.id];b=null
   }else if(result){
     const dodging=moved.find(u=>f.dodgePaths?.[u.id])
     a=state[dodging?.id??subject.id]
     const other=a.id===actor.id?rival:actor
     b=!dodging&&other&&!state[other.id].hidden&&dist3(a,other)<4&&!blocked(a,other)?state[other.id]:null
   }else if(!s.r&&b&&blocked(a,b))b=null
   if(s.route){
    b=run.followers.length?state[run.followers[0].id]:null
    for(const m of run.followers)state[m.id].tracking=true
   }
   directShot(cam,s,a,b,state,walls,ease(t/s.length))
   screen.dataset.angle=s.title
   if(cycle){
    cycle.disabled=s.count<2
    cycle.title=s.title+'　·　切换机位'
   }
   scene.fog.density=.006
   const events=s.event?[{...s.event,muzzles:muzzleWorld(run.cast[a.id].body,a)}]:[]
   if(s.event?.via)events.splice(0,1,{...s.event,to:s.event.via},{...s.event,from:s.event.via})
   if(result&&f.medical&&!medicCloseup&&f.medical.result!=='miss'){
     events.push({kind:'rescue',to:a,from:a,start:s.delay,duration:1.84,hit:f.medical.result==='revived'})
   }
   for(const u of state)if(!u.hidden&&u.camo&&present(u))events.push({kind:'camo',to:u,from:u,side:u.side,start:0,duration:s.length})
   fx.render(events,t)
   const markers=$('markers')
   const ids=[a,b].filter(Boolean)
   const shooting=s.event?.kind==='shot'
   const barrel=shooting&&events[0]?.muzzles?.[0]?.clone().project(cam)
   const nearLabel=shooting?pos(a,visualHeight(a)+.13).project(cam):null
   for(let i=0;i<2;i++){
     let tag=markers.children[i]
     if(!tag){tag=document.createElement('div');markers.append(tag)}
     let u=ids[i]
     tag.hidden=!u||!!u.hidden
     if(!u||u.hidden)continue
     let tagHeight=u.point?.63:visualHeight(u)+.13
     // Leave the low trajectory and rising pulse visible above a prone patient.
     if(f.medical?.patient===u.id){
       if(s.r?.medical)tagHeight=Math.max(tagHeight,f.action==='medikit'?1.94:1.29)
       if(result)tagHeight=Math.max(tagHeight,1.29+(f.medical.result==='revived'?.9*ease((t-s.delay)/1.46):0))
     }
     let p=pos(u,tagHeight).project(cam)
     tag.hidden=p.z<0||p.z>1||Math.abs(p.x)>.97||p.y<-.72||p.y>1.18
     let baseY=(1-p.y)*innerHeight/2
     // On low TAG shots the far unit's label could cover the entire barrel.
     // Leave a corridor for the muzzle and tracers across the top of the lane.
     if(i&&barrel&&Math.abs(p.x-barrel.x)*innerWidth/2<148){
       const y=(1-barrel.y)*innerHeight/2
       if(y<baseY+28&&y>baseY-110)baseY=Math.min(baseY,y-37)
     }
     if(i&&nearLabel&&Math.abs(p.x-nearLabel.x)*innerWidth/2<214){
       const y=Math.max(106,(1-nearLabel.y)*innerHeight/2)
       if(Math.abs(baseY-y)<42)baseY=y>155?y-45:y+45
     }
     tag.style.left=(1+p.x)*50+'%';tag.style.top=Math.max(106,baseY)+'px'
     tag.className='locator '+team(u)
     let verb=''
     if(result){
       const hp=f.after[u.id].hp
       if(f.medical?.patient===u.id)verb=f.medical.result==='revived'?(down(u)?'苏醒':'恢复')+' · +1 '+u.stat:statusName(f.after[u.id])
       else verb=changed.some(v=>v.id===u.id)?(statusName(f.after[u.id])||change(f.before[u.id],f.after[u.id])||(u.hp!==hp?'−'+(u.hp-hp)+' '+u.stat:'')):moved.some(v=>v.id===u.id)?'闪避成功':''
     }else if(s.route){
       verb=i?'组员':s.motion?types[s.motion]:run.coordinated?'队长':s.key==='move'?'前进':s.retreat?'回撤':'继续移动'
     }else if(s.r?.medical){
       verb=i===0?types[f.action]:statusName(u)
     }else if(s.r){
       verb=i===0?(s.key==='reaction'?'ARO ':'主动 ')+actionName(s.r,s.key==='action'):
          s.event&&!u.point?(dist3(f.before[u.id],u)>.08?'沿途位置':'目标'):''
     }
     tag.textContent=(u.s&&u.s!==2&&!u.point?'S'+u.s+'  ':'')+publicUnit(u).name+(verb?'  ·  '+verb:'')
   }

 }
 function tick(dt){
   if(!run)return false
   if(!run.paused)run.elapsed+=dt*rate
   const time=run.elapsed
   if(time>=run.end){stop();return false}
   const s=run.scene.find(s=>time<s.start+s.length)
   if(run.part==='checks'&&s.key==='outcome'){stop();return false}
   screen.dataset.local=(time-s.start).toFixed(4)
   const t=time-s.start,landed=!!s.groups&&t>=s.reveal
   if(s!==run.step||landed!==run.shown){
     overlay20.display(s.r?.outline,s.r?.active?0xffce57:0xff6244)
     run.step=s;run.shown=landed
     screen.dataset.step=s.key;screen.dataset.landed=String(landed)
     describe(s,landed)
   }
   $('playhead').style.transform='scaleX('+time/run.end+')'
   sync();draw(s,t)
   return true
 }
 return {play,tick,render(renderer){if(run?.step?.groups)renderer.render(stage.scene,stage.cam);else renderer.render(scene,cam)},get active(){return !!run}}
}
