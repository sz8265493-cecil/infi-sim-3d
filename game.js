import {autoWeapon,area,description} from './weapons20.js'
import {outline,blastView} from './blast-view.js'
import {confirmBlast} from './blast-panel.js'
import {showAir,showHidden} from './air-panel.js'
import {aiDrop,restriction} from './air-team20.js'
import {enterTable} from './airborne19.js'
import {frameFor} from './loadouts18.js'
import {commandDeck,objectiveSheet} from './command-deck.js'
import {adjustFall} from './shot-director.js'
import {reactiveBurst} from './combat.js'
import {opposed} from './manual-options.js'
import {installFAQ} from './faq-view.js'
import {sightHUD} from './locks.js'
import {makeCover,stature} from './silhouette.js'
import {displayOptions} from './display.js'
import {createResolutionUI} from './resolution-ui.js'
import {confirmRisk,finishPlan} from './contact-actions.js'
import {clearLens,freeCamera,frameOptions,guardCamera,mark,visualHeight} from './camera-clearance.js'
import {chooseEye,travelEye} from './aim-eye.js'
import {createManualARO} from './manual-aro.js'
import {canHold,canCross} from './watch-orders.js'
import {burstMenu,distribute} from './burst.js'
import {seatBase} from './stairs.js'
import {inArc,orient,rotation,compass,makeSight,arcDisplay,directionMenu,watch} from './vision.js'
import {hiddenMenu} from './hidden-ui.js'
import {createVertical} from './vertical.js'
import {createSquads} from './squads.js'
import {createCyber} from './cyber.js'
import {createFieldcraft} from './fieldcraft.js'
import {signals,smokeMenu,tacticsMenu,comboMenu} from './tactics.js'
import {aidPanel} from './aid-panel.js'
import {createMedicine,treatmentNames} from './medical.js'
import {ready,down,present,statusName,incapacitate,asCounter} from './life.js'
import {closeSave,enemyMod} from './combat.js'
import {handFinish} from './finish.js'
import {deployment,number,armyVersion,teams} from './team.js'
import {setPeek} from './peek.js'
import {rollD20} from './d20.js'
import {cinema} from './cinema.js'
import {reactions} from './reaction.js'
import {studio} from './studio.js'
import {suit} from './armor.js'
import * as T from 'three'
import {WEAPONS,dist,rangeMod,segmentRect,pointRect,resolveDice,critical} from './legacy.js'
const $=id=>document.getElementById(id), V=(...a)=>new T.Vector3(...a), pi=Math.PI
const INCH=25.4,HALF=24,R=12.5/INCH,H=40/INCH,BASE=3/INCH
import {scene,cam,renderer,geo,group,mesh,box,cyl,batch,ring,walls,beacon,footprints,dust,navy} from './table17.js'
import {mission as battle,standings,orderSource,payOrder,leavesOnSpend,reservesForTurn,leaderMissing,successors,appoint} from './operation.js'
import {supplies,itemName} from './supply17.js'
import {arm,gunLabel} from './army17.js'
import {widthOf,reach,bodyHeight} from './scale.js'
import {preset} from './presets17.js'
const blastOverlay=blastView(scene)
let aimKey=null
const troops=[],{size:teamSize,units:lineup}=battle?{size:battle.list.units.length,units:battle.units}:deployment(location.hash)
const lab=location.hash==='#advanced',advanced=!!battle||teamSize===10&&!['#basic','#rescue'].includes(location.hash)
// Keep the original benchmark geometry only on the two historical QA hashes.
const directional=!['#basic4','#basic'].includes(location.hash)
document.title='INFI / 潮汐中继站 · 0.20.0 · '+teamSize+'v'+(battle?10:teamSize)
document.body.dataset.squad=String(battle?10:teamSize)
function trooper(profile){
const {side,i,slot,key,max}=profile
let root=group(scene),body=group(root),legs=[]
const R=widthOf(profile)
if(profile.imported||profile.unitId===131)preset(profile,{group,mesh,batch,root,body,i,slot,side,key,legs})
else suit({group,mesh,batch,root,body,i,slot,side,key,legs,frame:battle?frameFor(profile):undefined})
handFinish(root,dust)
root.rotation.y=battle?rotation(profile.facing):side?pi:0
let base=group(scene)
cyl(base,navy,0,BASE/2,0,R,BASE,48,R-.012)
ring(base,side?0xff4937:0x00d9ff,0,BASE+.002,0,R,.07)
let tag=document.createElement('button');$('labels').append(tag);tag.className='badge';tag.style.setProperty('--c',side?'var(--r)':'var(--b)')
let u={...profile,root,body,legs,base,tag,z:profile.z||0,hp:max,uses:0}
tag.title=(side?'红方':'蓝方')+number(slot)+' · '+u.name+' · '+u.gun
u.id=troops.length;troops.push(u);tag.onclick=()=>select(u)
}
lineup.forEach(trooper)
const blueTeam=troops.filter(u=>!u.side)
document.body.dataset.models='ready'
let active=battle?blueTeam[0]:troops[1],mode='map',round=1,points=[0,0],orders=teamSize,enemy=false,left=0,used=false,focus=null,yaw=0,orbit=0,elevation=.977,zoom=1,logs=[],keys={},end='',phase=0,moved=0,clock=0
let circle=ring(scene,0xffcc40,0,.127,0,.72,.035)
const living=s=>troops.filter(v=>ready(v)&&!v.offTable&&v.side===s),center={x:0,y:0},pos=(u,h=0)=>V(u.x,h+(u.z||0),u.y),angle=(a,b)=>Math.atan2(b.x-a.x,a.y-b.y)
const solidSight=makeSight(walls,troops)
const geometry=(a,b)=>field.obscured(a,b)||(advanced?solidSight(a,b):(a.z||b.z?field.altitude(a,b):walls.some(w=>w.tall&&segmentRect(a,b,w))))
const blocked=(a,b)=>directional&&!inArc(a,b)||geometry(a,b)
const cover=makeCover(walls)
function calc(a,b){
 const d=Math.hypot(Math.max(0,dist(a,b)-reach(a,b)),Math.max(0,(a.z||0)-(b.z||0)-stature(b),(b.z||0)-(a.z||0)-stature(a))),c=cover(a,b)
 const w=WEAPONS[a.key]||a.primary
 const sf=!!a.suppressive&&d<=24+1e-8
 let r=a.stunned?null:sf?(d<=16?0:-3):rangeMod(a.key,d)
 if(a.traits?.visor&&r<0)r+=3
 const optics=(a.traits?.msv?b.traits?.albedo:b.traits?.mim)||0
 if(w?.direct)return {d,r,c:false,sf:false,sv:20,direct:true}
 return {d,r,c,sf,sv:(a[w?.attr]??a.bs)+r+optics+(b.targeted?3:0)+(a.ftLevel>=4?1:0)-(c&&!b.traits?.limited?3:0)}
}
const targets=a=>a.offTable?[]:living(1-a.side).filter(v=>!v.hidden&&!v.camo&&!engaged(a).length&&!engaged(v).length&&!blocked(a,v)&&calc(a,v).r!==null).sort((v,w)=>dist(a,v)-dist(a,w))
const can=(a,b,transit=false)=>{const R=widthOf(a);return Math.abs(b.x)<=HALF-R&&Math.abs(b.y)<=HALF-R&&dist(b,center)>=.64+R&&(advanced?(vertical.can(a,b)||transit===true&&vertical.alleys.allows(a,b))&&!cyber.blocks?.(a,b):!walls.some(w=>pointRect(b,w)<R))&&troops.every(v=>v===a||transit===true&&a.side===v.side||v.id===a.id||v.hidden||!present(v)||(v.z||0)>=(b.z??a.z??0)+stature(a)-1e-6||(v.z||0)+stature(v)<=(b.z??a.z??0)+1e-6||dist(v,b)>=reach(a,v)+(v.side!==a.side&&v.camo ? .001 : -1e-8))}
function step(a,dx,dy){
if(advanced&&vertical.stepPoint){
 const max=Math.hypot(dx,dy)
 const probe=(x,y)=>vertical.stepPoint(a,{x:a.x+x,y:a.y+y})
 const distance=p=>Math.hypot(p.x-a.x,p.y-a.y,(p.z||0)-(a.z||0))
 const valid=p=>p&&distance(p)<=max+1e-8&&can(a,p)
 let b=probe(dx,dy)
 if(!valid(b)){
  const v=living(1-a.side).find(t=>!t.hidden&&!t.camo&&Math.abs(t.z-a.z)<.01&&dist(t,b||{x:a.x+dx,y:a.y+dy})<reach(a,t))
  if(v&&b&&dist(v,b)>0){
   const f=reach(a,v)/dist(v,b)
   const p=probe(v.x+(b.x-v.x)*f-a.x,v.y+(b.y-v.y)*f-a.y)
   if(valid(p))b=p
  }
  if(!valid(b)){
   let low=0,high=1
   for(let i=0;i<23;i++){
    const mid=(low+high)/2
    if(valid(probe(dx*mid,dy*mid)))low=mid
    else high=mid
   }
   b=low>.00001?probe(dx*low,dy*low):[probe(dx,0),probe(0,dy)].find(p=>valid(p)&&distance(p)>1e-7)
  }
 }
 if(!valid(b))return 0
 const cost=distance(b)
 Object.assign(a,{x:b.x,y:b.y,z:b.z});a.walk=(a.walk||0)+cost*4;a.until=clock+.12
 return cost
}
let b={x:a.x+dx,y:a.y+dy}
if(!can(a,b)){
let v=living(1-a.side).find(t=>!t.hidden&&!t.camo&&Math.abs((t.z||0)-(a.z||0))<.01&&dist(t,b)<reach(a,t))
if(v&&dist(v,b)>0){
let f=reach(a,v)/dist(v,b),p={x:v.x+(b.x-v.x)*f,y:v.y+(b.y-v.y)*f}
if(can(a,p)&&dist(a,p)<=Math.hypot(dx,dy)+1e-8)b=p
}
if(!can(a,b)){
 // Stop exactly at an obstacle instead of leaving a frame-sized gap to cover.
 let lo=0,hi=1
 for(let i=0;i<18;i++){
   const k=(lo+hi)*.5
   if(can(a,{x:a.x+dx*k,y:a.y+dy*k}))lo=k;else hi=k
 }
 if(lo>.0001)b={x:a.x+dx*lo,y:a.y+dy*lo}
 else {b.y=a.y;if(!can(a,b)||!dx){b.x=a.x;b.y=a.y+dy;if(!can(a,b))return 0}}
 }}
let d=dist(a,b);Object.assign(a,b);a.walk=(a.walk||0)+d*4;a.until=clock+.12;return d}
let dice=rollD20
let showMovies=true
function log(s){logs.unshift(s);logs.length=Math.min(logs.length,4)}
const armorSave=(shooter,victim,covered)=>{
 const weapon=shooter.primary
 if(weapon.para)return victim.ph-6
 const attr=weapon.save?.startsWith('BTS')?victim.bts:weapon.save==='ARM=0'?0:victim.arm
 return shooter.shotPS+(shooter.ap?Math.ceil(attr/2):attr)+(covered&&!weapon.template?3:0)
}
let plan=null,preview=null,options=[],savedYaw=0
let report=null,returnAt=Infinity,swift=false,lastPanel='',records=[]
const medical=createMedicine({troops,living,dist,R,can,blocked,calc,walls,footprints})
const context={battle,selection:circle,paint,advanced,directional,inArc,geometry,$,T,scene,troops,living,dist,R,H,BASE,walls,footprints,can,blocked,cover,calc,angle,log,popup,ready,down,present,asCounter,incapacitate,medical,tokens:medical.tokens,now:()=>clock,lab,turn:()=>round+'-'+Number(enemy)}
const vertical=createVertical(context),cyber=createCyber(context),squads=createSquads(context),field=createFieldcraft(context)
Object.assign(context,{vertical,cyber,squads,field})
const supply=battle?supplies(context,ring,n=>dice(n)):null
const overlays=signals(context,field),arcs=directional?arcDisplay(context):null
const aro=reactions({troops,walls,vertical,advanced,directional,geometry,inArc,watch,field,cyber,squads,medical,living,dist,calc,blocked,can,R,cover,angle,resolveDice,critical,armorSave,WEAPONS,log,roll:n=>dice(n),now:()=>clock,observe:(u,k,react,c)=>window.recordEvent?.(u,k,react,c)})
installFAQ(context)
const locks=sightHUD(context,aro,aim)
const manual=createManualARO(context,aro)
const decisions=createResolutionUI(context,aro)
let humanActive=directional
const pending=()=>manual.pending||squads.pending||decisions.pending
const engaged=aro.engaged
const spentLeader=()=>advanced&&mode==='field'&&aro.travel==='formation'&&squads.spent(active)
const cautious=()=>advanced&&mode==='field'&&aro.travel==='cautious'
const reserved=()=>spentLeader()||cautious()
function shotChoices(u,p,marker){
 return living(1-u.side).map(target=>({target,info:aro.shotInfo(p,target,marker,advanced&&!u.side)}))
  .filter(c=>c.info)
}
const serial=u=>(u.side?'R':'B')+number(u.slot)
const nameCode=u=>u.side&&u.camo?'迷彩标记':serial(u)+' '+u.name
function returnFire(v){
 const row=aro.choose(v,'shot',v)
 if(v.hidden||v.camo||row.kind==='none')return '普通检定'
 return (aro.firstDone?'':'预计 ')+aro.labels[row.kind]+(row.kind==='shot'?' B'+reactiveBurst(v,row.info?.sf):'')+' → '+serial(row.prey)+' · '+(opposed(row,'shot',v,null,aro.actor)?'与我拼骰':'独立检定')
}
function allocateFire(){
 if(enemy||report||mode!=='aim'||!preview||used||active.primary.template)return
 const p=preview.p,rows=shotChoices(active,p)
 for(const row of rows)row.pair=returnFire(row.target)
 burstMenu(context,active,p,rows,focus,plan?.p===p?plan.bursts:null,(bursts,hold)=>{
  const target=bursts[0].target
  if(hold){plan={p,v:target,info:aro.shotInfo(p,target,null,true),bursts};back()}
  else resolveOrder('shot',target,p,0,{bursts})
 })
}
function displayARO(){
 const panel=$('reactions')
 if(!aro.actor||(!report&&mode==='map'&&!ai)){panel.hidden=true;return}
 const firing=mode==='aim'?focus:plan?.v
 const firingJob=mode==='aim'?null:plan
 const rows=(report?report.rows:aro.firstDone&&aro.split===null?aro.declarations():firing?aro.list('shot',firing,mode==='aim'?null:plan):aro.list()).filter(r=>r.kind!=='none'&&(!r.v.hidden||!r.v.side))
 panel.hidden=!report&&!rows.length&&!(!enemy&&aro.firstDone)
 panel.dataset.stage=report?'resolved':aro.split!==null?'second':aro.firstDone?'declared':'preview'
 panel.classList.toggle('dense',rows.length>5)
 if(panel.hidden){if(lastPanel)panel.innerHTML=lastPanel='';return}
 let html='<small class="gold">'+(report?'结算　'+report.summary:'ARO　/　'+(aro.actor.side&&(aro.actor.camo||aro.actor.hidden)?'迷彩标记':aro.actor.name)+'　·　'+(aro.split!==null?'第二段':aro.firstDone?'首段已宣告':'路径预判'))+'</small>'
 if(!report&&!rows.length&&aro.firstDone)html+='<div>首段无人反应</div>'
 if(firing&&!report)html+='<div class="blue">我方 '+serial(aro.actor)+' → '+nameCode(firing)+'</div>'
 for(let r of rows){
 const fixed=aro.firstDone&&aro.declarations().some(d=>d.v===r.v)
 const v=r.v,txt=report?r.result:fixed?'✓ 已宣告 → '+(r.prey.side&&r.prey.camo?'标记':r.prey.name):r.why
 const selected=!report&&!!firing&&(v===firing||firingJob?.bursts?.some(p=>p.target===v))
 const paired=selected&&opposed(r,'shot',firing,firingJob,aro.actor)
 const interactive=!report&&!enemy&&!used&&!v.camo&&v.side&&mode!=='map'&&!reserved()
 const href=interactive?' data-aim-id="'+v.id+'" role="button" tabindex="0"':''
 const link=r.prey&&!['none','delay'].includes(r.kind)?' → '+(r.prey.side&&r.prey.camo?'标记':serial(r.prey)):''
 const match=report?'':selected?paired?' · 拼骰':' · 独立':firing&&r.kind==='shot'?' · 单向射击':''
 html+='<div'+href+' class="'+(selected?'pairFocus':'')+'"><b class="'+(v.side?'red':'blue')+'">'+(selected?'◎ ':'')+nameCode(v)+'</b>　'+aro.labels[r.kind]+(r.kind==='shot'?(r.info?.sf?' 压制 B3':' B'+reactiveBurst(v)):'')+link+match+'<small>'+txt+'</small></div>'
 }
 if(report)html+='<small class="gold">'+[summaryLine(report),...report.details,...report.damage].join('<br>')+'</small>'
 if(html!==lastPanel){
  panel.innerHTML=html;lastPanel=html
  for(const row of panel.querySelectorAll('[data-aim-id]')){
   row.onclick=()=>{document.body.dataset.hud='';aim(troops[+row.dataset.aimId])}
   row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();row.click()}}
  }
 }
}
function summaryLine(rr){
 const f=rr.film,m=f.rolls.find(r=>r.id===f.actor&&!r.precheck),u=f.before[f.actor]
 const responders=f.rolls.filter(r=>r.id!==f.actor&&r.kind==='shot')
 let line=(f.discovery?.combo?'发现 + 射击　':'')+(u.side?'红':'蓝')+'方主动 · '+u.name+' '+(m?.kind==='shot'?u.gun+(m.direct?' 自动命中':' B'+m.values.length):rr.action)
 const volleys=f.rolls.filter(r=>r.id===u.id&&r.kind==='shot')
 if(volleys.length>1)line=(u.side?'红':'蓝')+'方主动 · '+u.gun+'　'+volleys.map(r=>f.before[r.to].name+' × '+r.values.length).join(' ／ ')
 const reactionText=responders.map(r=>f.before[r.id].name+(r.direct?' 自动命中':' B'+r.values.length)).join('、')
 if(reactionText&&!f.medical)line+=' ／ '+reactionText+' 还击'
 if(f.doubleMoveAt!=null&&f.travel!=='formation')line+='<br>双移　'+f.doubleMoveAt.toFixed(2)+'″ + '+(f.path.at(-1).d-f.doubleMoveAt).toFixed(2)+'″'
 if(f.medical){
   const c=f.medical
   line+=' → '+f.before[c.patient].name+' · '+({revived:'救回 1 点',miss:'打偏',dead:'阵亡'})[c.result]
   if(c.kind==='medikit')line+='<br>射距 '+c.range.toFixed(1)+'″ · 距离修正 '+(c.modifier>0?'+':'')+c.modifier+(c.cover?' · 掩护 −3':'')+' · 开火点 '+c.origin.d.toFixed(2)+'″'
   if(reactionText)line+='<br>敌方反应射击　'+reactionText
   if(c.rerolls)line+=' · 用掉 '+c.rerolls+' 枚指挥令'
   if(rr.decision)line+='<br>AI　'+rr.decision
 }else if(m?.kind==='shot'&&m.origin)line+='<br>开火 '+m.origin.d.toFixed(2)+'″ ／ 全程 '+f.path.at(-1).d.toFixed(2)+'″ · 射距 '+m.range.toFixed(1)+'″ · '+(m.cover?'目标有掩护':'目标无掩护')
 return line
}
let proneEnd=false
function beginOrder(a,job=null,source='regular'){
 proneEnd=false
 plan=preview=null;options=[];report=null;swift=false;returnAt=Infinity
 manual.begin();aro.begin(a,job,source);displayARO()
}
// A film contains values only. No references to live units, DOM, or the dice source.
function snapshot(){
 return troops.map(({s,prone,id,hp,state,stat,side,i,slot,x,y,z,name,gun,root,immA,immB,isolated,targeted,camo,hidden,offTable,wall,ftId,ftLevel,facing,suppressive})=>({faction:side?'泛大洋 · 骑士团':battle?.list.name||'玉京',s,prone,suppressive,facing,id,hp,state,stat,side,i,slot,x,y,z,name,gun,rot:root.rotation.y,immA,immB,isolated,targeted,camo,hidden:!!(hidden||offTable),offTable,wall,ftId,ftLevel}))
}
function freezeFilm(obj){
 if(obj&&typeof obj==='object'&&!Object.isFrozen(obj)){
 for(let value of Object.values(obj))freezeFilm(value)
 Object.freeze(obj)}
 return obj
}
// First skill completed. The prompt gets neither the next skill nor its targets.
// A paused caller resumes once, with exactly the same order, route and budget.
function firstWindow(resume){
 if(aro.done||aro.firstDone)return false
 const finish=picks=>{
  if(!enemy&&proneEnd&&aro.path.length>1){
   active.prone=true
   aro.path.push({...aro.path.at(-1),prone:true})
   log(active.name+' 终点俯卧 · 已走距离不变')
   proneEnd=false
  }
  aro.declareFirst(picks)
  if(!enemy){left=0;keys={};if(swift&&aro.split===null)swift=used=false}
  paint()
 }
 if(enemy&&manual.offer('idle',null,null,{},picks=>{
   finish(picks);resume?.()
 },true))return true
 finish()
 return false
}
function endMove(){
 if(enemy||report||end||used&&!swift||mode!=='field'||cautious()||aro.firstDone)return
 firstWindow()
}
function firstSummary(){
 return aro.declarations().filter(r=>r.kind!=='none'&&!r.v.hidden).map(r=>
   nameCode(r.v)+'　'+aro.labels[r.kind]+(r.kind==='shot'?(' B'+reactiveBurst(r.v,r.info.sf)):'')+' → '+nameCode(r.prey))
}
function reviewSecond(kind,target,again){
 const lines=firstSummary()
 if(!lines.length)return false
 if(mode==='aim')back()
 const action=(kind==='idle'?'结束命令':aro.labels[kind])+(target?' → '+(target.camo?'标记':target.name):'')
 popup('<section id="firstAro"><small class="gold">首段移动完成　/　敌方 ARO</small><h2>选择第二技能</h2>'+
  lines.map(line=>'<p>'+line+'</p>').join('')+'<p>反应已锁定，尚未投骰。可以改选第二技能。</p>'+
  '<button id="changeSkill">重新选择</button> <button class="hot" id="declareSkill">'+action+'</button></section>')
 $('changeSkill').onclick=()=>{$('modal').close();clearPlan();paint()}
 $('declareSkill').onclick=()=>{$('modal').close();again()}
 return true
}
function resolveOrder(kind,target,origin=null,limit=0,job={}){
 if(pending()||aro.done)return
 const moving=aro.path.length>1||aro.travel==='formation'&&job.short
 if(!aro.firstDone&&moving&&!['jump','climb','cautious','suppressive'].includes(kind)&&job.short!==false){
  const again=()=>resolveOrder(kind,target,origin,limit,job)
  if(firstWindow(again))return
  if(!enemy&&advanced&&reviewSecond(kind,target,again))return
 }
 if((kind==='shot'||kind==='discoverShot')&&target&&!job.weaponFixed){
  const a=aro.actor,p=origin||aro.path.at(-1)
  if(enemy&&a.ranged)autoWeapon(a,target,p,calc,troops,walls)
  job={...job,weaponFixed:true}
  if(a.primary.template){
   if(!enemy&&humanActive){
    confirmBlast(context,a,target,p,blast=>resolveOrder(kind,target,origin,limit,{...job,blast}))
    return
   }
   const blast=area(a,target,p,a.primary,troops,walls)
   if(!blast.can){resolveOrder('idle');return}
   job={...job,blast}
  }
 }
 if(kind==='shot'&&advanced&&!enemy&&!job.risk&&!job.blast){
  const parts=(job.bursts||[{target,count:WEAPONS[aro.actor.key].b}]).map(b=>({...b,info:aro.shotInfo(origin||aro.path.at(-1),b.target,null,true)}))
  if(parts.some(b=>b.info?.risk)){
   confirmRisk(context,aro.actor,parts,risk=>resolveOrder(kind,target,origin,limit,{...job,risk}))
   return
  }
 }
 if(advanced&&enemy&&!job.blast&&(kind==='shot'||kind==='discoverShot')&&!job.risk&&!job.bursts&&!job.manual){
   const candidates=shotChoices(aro.actor,origin||aro.path.at(-1),job.marker)
   for(const c of candidates)c.threat=aro.choose(c.target,'shot',c.target).kind==='shot'
   const bursts=distribute(aro.actor,target,candidates)
   if(bursts)job={...job,bursts}
 }
 if(enemy&&!job.manual){
   const reason=ai?.rescue?.reason
   if(manual.offer(kind,target,origin,job,decisions=>{
    resolveOrder(kind,target,origin,limit,{...job,manual:decisions,reason})
    phase=clock+1.34
   }))return
 }
 if(advanced&&enemy&&aro.firstDone&&manual.manual&&!manual.autoOrder&&!job.coordinated){
  const rows=aro.list(kind,target,job).map(r=>job.manual?.get(r.v)||r)
  if(squads.askARO(rows,()=>resolveOrder(kind,target,origin,limit,{...job,coordinated:true,manual:job.manual||new Map()})))return
 }
 const manualEffects=enemy?manual.manual&&!manual.autoOrder:humanActive
 if(enemy&&manualEffects&&!job.intercepts){
   const shots=aro.shotWindows(kind,target,job).filter(w=>w.points.length>1)
   if(shots.length){
     decisions.intercepts(shots,intercepts=>resolveOrder(kind,target,origin,limit,{...job,manual:job.manual||new Map(),coordinated:true,intercepts}))
     return
   }
 }
 aro.prepareWeapons()
 const before=snapshot(),actor=aro.actor,travel=actor.slide
 const charge=travel&&travel.start===clock?{x:travel.x,y:travel.y}:null
 const initialNodes=cyber.snapshot?.()||[]
 const initialZones=field.zones.map(z=>({...z}))
 let rr=aro.settle(kind,target,origin,limit,{...job,interactiveDodge:manualEffects})
 if(!rr){$('notice').textContent='行动位置或目标无效，请重新选择';return}
 plan=preview=null;options=[]
 const filmFor=after=>({arrival:job.arrival,arrivals:job.arrivals,dodgePaths:rr.dodgePaths||{},before,after,initialNodes,nodes:cyber.snapshot?.()||[],discovery:rr.discovery,device:rr.device,initialZones,followers:rr.followers,travel:aro.travel,notes:rr.notes,zones:field.zones.map(z=>({...z})),doubleMoveAt:aro.split,medical:rr.medical,charge:rr.medical?null:charge,path:aro.path,actor:actor.id,target:target?.id??null,action:rr.actionKey||kind,round,number:records.length+1,rolls:rr.rolls,saves:rr.saves})
 const deferred=!!rr.pendingDodge
 function resume(){
  const p=rr.pendingDodge
  if(!p){record();return}
  decisions.dodge(p,plan=>{
   const next=p.commit(plan)
   if(next.error)return next.error
   rr=next;resume()
  })
 }
 if(deferred&&showMovies){
   const after=snapshot()
   for(const u of before)if(u.side&&u.camo&&after[u.id].camo){u.name=after[u.id].name='迷彩标记';u.gun=after[u.id].gun='未揭露'}
   playOrder(filmFor(after),false,resume)
 }else resume()
 function record(){
  if(troops.some(t=>t.sepsitorized))blueTeam.splice(0,blueTeam.length,...troops.filter(t=>!t.side))
 supply?.end(actor,aro,rr)
 rr.vs=target;rr.when=clock;rr.round=round
 if(rr.medical&&enemy)rr.decision=ai?.rescue?.reason||job.reason
 const after=snapshot()
 for(const u of before)if(u.side&&u.camo&&after[u.id].camo){u.name=after[u.id].name='迷彩标记';u.gun=after[u.id].gun='未揭露'}
 for(const r of rr.rows)r.publicName=r.v.side&&r.v.camo?'迷彩标记':r.v.name
 if(actor.side&&actor.camo){rr.actor='迷彩标记';rr.summary=rr.summary.replace(actor.name,'迷彩标记')}
 rr.film=freezeFilm(filmFor(after))
 for(let u of troops)if(!ready(u)&&u.fall==null)u.fall=clock
 report=rr;records.unshift(rr);displayARO()
 if(enemy&&kind==='pitcher')reserveRelay(actor)
 if(!enemy){returnAt=clock+2.1;keys={};used=true;mode='field';focus=null;left=0}
 paint()
 rr.replayable=!!(job.arrival||rr.rolls.length||aro.travel||kind==='finish'||kind==='suppressive'||kind==='camo'||advanced&&aro.path.length>1)
 if(showMovies&&rr.replayable){
 playOrder(rr.film,false,null,deferred)
 }else if(!troops.some(v=>!v.side&&ready(v))||!troops.some(v=>v.side&&ready(v)))finish()
}
}
function playOrder(film,replay,onChecks=null,outcomeOnly=false){
 blastOverlay.clear();aimKey=null
 locks.clear()
 keys={};cancelDrag()
 const modal=$('modal'),restore=replay&&modal.open
 if(restore)modal.close()
 if(!replay)returnAt=Infinity
 arcs?.(null,true);filmNodes=film.nodes;cyber.sync?.(film.initialNodes);filmZones=film.zones;overlays.sync(film.initialZones)
 movie.play(film,replay,()=>{
 overlays.sync();cyber.sync?.();arcs?.(active)
 start=true;keys={}
 if(onChecks){onChecks();return}
 if(restore){modal.showModal();return}
 if(replay)return
 for(let u of troops){
 u.slide=null
 if(!ready(u))u.fall=clock-2
 }
 if(!troops.some(v=>!v.side&&ready(v))||!troops.some(v=>v.side&&ready(v)))finish()
 else if(enemy)phase=clock+.55
 else next()
 },onChecks?'checks':outcomeOnly?'outcome':'all')
}
let groupBank=[0,0,0],nominee=null
const lossAtStart=[false,false]
function changeLeader(side){
 if(!battle||!lossAtStart[side])return
 const u=appoint(troops.filter(v=>v.side===side),side?null:nominee)
 if(u)log(side?'骑士团已任命新中尉':u.name+' 接任中尉')
 lossAtStart[side]=false
 if(!side)nominee=null
}
function selectNextLT(){
 const choices=successors(blueTeam)
 popup('<h2>失去中尉</h2><p>本回合受影响的成员改用个人令。回合结束时任命新中尉，未指定时优先选择 WIP 较高的合格成员。</p>'+choices.map(u=>'<button data-successor="'+u.id+'">'+nameCode(u)+' · WIP '+u.wip+'</button>').join(' ')+' <button id="laterLT">稍后决定</button>')
 for(const b of $('modal').querySelectorAll('[data-successor]'))b.onclick=()=>{nominee=troops[+b.dataset.successor];$('modal').close();paint()}
 $('laterLT').onclick=()=>$('modal').close()
}
function usable(u){return ready(u)&&(!u.offTable||u.airborneOrderAvailable)&&(u.privateOrder||!u.isolated&&!u.hidden&&(battle?groupBank[u.combatGroup]>0:orders>0))}
function pool(side){
 if(battle&&side===0){
  lossAtStart[0]=leaderMissing(blueTeam)
  groupBank=reservesForTurn(blueTeam)
  return groupBank[1]+groupBank[2]
 }
 let count=0
 for(const u of living(side)){
  u.privateOrder=!!(u.hidden||u.isolated)
  if(!u.privateOrder)count++
 }
 return count
}
function available(){return orders>0&&living(0).some(usable)||blueTeam.some(u=>ready(u)&&u.privateOrder)}
const airCredit=(u,t)=>t.side===u.side&&t.combatGroup===u.combatGroup&&ready(t)&&!t.offTable&&!t.sepsitorized&&!t.privateOrder&&!t.hidden&&!t.isolated
const dropEnv=(u=active)=>({troops,walls,nodes:cyber.snapshot?.()||[],tokens:medical.tokens[u.side],regular:u.side?queue.filter(t=>airCredit(u,t)).length:groupBank[u.combatGroup]})
function arrive(u,result){
 const arrivals=Array.isArray(result)?result:[result],party=arrivals.map(j=>troops[j.id])
 if(party[0]!==u||party.length>4||new Set(party).size!==party.length||party.some(t=>!t?.offTable||!t.airborneOrderAvailable))return
 const joint=party.length>1
 if(joint){
  const env=dropEnv(u)
  if(party.some((v,i)=>arrivals[i].action!==arrivals[0].action||restriction(u,v,arrivals[0].action,env)))return
  if(enemy){
   const index=queue.findLastIndex(t=>airCredit(u,t))
   if(index<0)return
   queue.splice(index,1);queue=queue.filter(v=>!party.includes(v))
  }else{groupBank[u.combatGroup]--;orders--}
  medical.tokens[u.side]--
 }
 const arrival=joint?{...arrivals[0],label:'协同空降 × '+party.length}:arrivals[0]
 for(const j of arrivals){
  const v=troops[j.id]
  enterTable(v,j);orient(v,j.facing)
 }
 active=u;keys={};moved=0;focus=null;left=0;used=true
 if(!enemy)mode='field'
 const job={kind:'airborne',arrival,arrivals,party,short:false}
 beginOrder(u,job,'personal')
 resolveOrder('idle',null,null,0,job)
 if(enemy)phase=clock+1.34
}
function activate(job=null){
 if(active.offTable)return false
 if(mode!=='map'||enemy||end||!usable(active))return false
 if(supply?.pending()){supply.drop();return false}
 if(!job&&advanced&&(active.wall||active.immB)){tactics(active.wall?'vertical':'cyber');return false}
 const source=battle?orderSource(active,groupBank):'regular'
 if(!source||job?.kind==='formation'&&leavesOnSpend(active,source))return false
 if(active.hidden&&!field.appearance(active,true)){$('notice').textContent='记录位置被占，无法安全现身';return false}
 if(battle){
  payOrder(active,groupBank,source)
  if(source==='regular')orders--
 }else if(active.privateOrder)active.privateOrder=false
 else orders--
 mode='field';left=active.move;active.start=left;used=false;moved=0;yaw=directional?-rotation(active.facing):0;focus=null;keys={}
 beginOrder(active,job,source);paint();if(active.immA)resolveOrder('dodge');return true
}
function startActivation(){
 if(!usable(active)||mode!=='map'||enemy||end)return
 if(active.offTable||active.hidden&&battle){
  if(supply?.pending()){supply.drop();return}
  const u=active
  if(u.offTable)showAir(context,u,dropEnv(u),n=>dice(n),result=>arrive(u,result))
  else showHidden(context,u,field.appearance(u),()=>activate())
  return
 }
 if(advanced&&active.ftId&&(!battle||!leavesOnSpend(active,orderSource(active,groupBank)))&&!active.immA&&!active.immB&&!engaged(active).length){
   keys={};cancelDrag()
   if(squads.planMenu(active,job=>perform(job),false,{live:true}))return
 }
 activate()
}
function select(u){if(enemy||end||!ready(u))return
 if(advanced&&u.side&&u.camo){
  if(mode==='aim')back()
  if(mode==='map'||!used&&!plan&&!report)tactics()
  return
 }
 if(mode==='map'&&!u.side){if(battle&&(u.offTable||u.hidden)){active=u;paint();startActivation();return}if(active===u)startActivation();else{active=u;paint()}}
 else if(mode!=='map'&&u.side&&!used)aim(u)}
function aim(u){
 if(enemy||used||mode==='map'||end||report||reserved())return
 if(mode!=='aim'){savedYaw=yaw;options=aro.lanes(advanced).sort((l,r)=>Number(!!l.best.info.risk)-Number(!!r.best.info.risk))}
 if(!options.length||u&&!options.some(l=>l.v===u)){
   $('notice').textContent='这条路线没有合法射界，试着再探出一些';return
 }
 const lane=options.find(l=>l.v===(u||plan?.v))||options[0]
 focus=lane.v;mode='aim';keys={}
 const last=lane.valid.at(-1)
 preview=lane.valid.find(o=>o.p===(plan?.v===focus?plan.p:preview?.p))||
   (last.p===aro.path.at(-1)?last:lane.best)
 yaw=angle(preview.p,focus);start=true;paint()
}
function lane(){return options.find(l=>l.v===focus)}
function shiftPoint(delta){
 if(mode!=='aim')return
 const a=lane().valid,i=a.indexOf(preview)
 let j=i
 do{j+=delta}while(j>0&&j<a.length-1&&Math.abs(a[j].p.d-preview.p.d)<.24)
 preview=a[T.MathUtils.clamp(j,0,a.length-1)]
 yaw=angle(preview.p,focus);start=true;paint()
}
function markShot(){
 if(mode!=='aim'||enemy||report||used||!preview)return
 plan={p:preview.p,v:focus,info:preview.info}
 back()
}
function clearPlan(){if(!plan)return;plan=null;paint()}
function sprint(){
 if(cautious())return
 if(advanced&&aro.travel==='formation'&&mode==='field'&&!used&&!report&&!plan)return tactics('second')
 if(mode!=='field'||used||enemy||end||report||plan||engaged(active).length)return
 if(!aro.firstDone&&moved>.001){
  endMove()
  if(firstSummary().length)return
 }
 // G at deployment is an intention only. Never carry held input across
 // an actual ARO. A partial Move forfeits its unused distance.
 swift=used=true
 if(aro.firstDone)aro.seal()
 active.start=(aro.firstDone?moved:active.move)+active.second
 left=Math.max(0,active.start-moved);paint()
}
function toggleProne(){
 if(!advanced||mode!=='field'||enemy||used||report||aro.firstDone||active.wall||aro.travel==='formation')return
 proneEnd=!proneEnd;paint()
}
function reachedFirst(){
 if(aro.firstDone||cautious()||moved<active.move-.001&&!engaged(active).length)return false
 const queued=swift,heldKeys=keys
 swift=used=false
 endMove()
 if(queued&&!firstSummary().length&&!engaged(active).length){sprint();keys=heldKeys;return false}
 return true
}
function walkBudget(){
 return swift&&aro.split===null?Math.min(left,active.move-moved):left
}
function walkRoute(job,continuous=false){
 const u=active
 if(!job||job.cost>walkBudget()+1e-6)return
 if(u.prone)u.prone=false
 for(const p of job.path){
  Object.assign(u,{x:p.x,y:p.y,z:p.z})
  aro.scan(0,{...p,motion:job.kind==='stairs'?'stairs':p.motion})
 }
 left=Math.max(0,left-job.cost);moved+=job.cost
 const msg=(job.kind==='passage'?'通过窄道':job.reason)+' · 用去 '+job.cost.toFixed(2)+'″'
 log(msg)
 if(!continuous)keys={}
 if(reachedFirst())return
 paint();$('notice').textContent=msg+'　·　剩余 '+walkBudget().toFixed(2)+'″'
 if(swift&&(left<.001||engaged(u).length))next()
}
function crossingHint(v,max,explicit=false){
 const job=vertical.autoCross(active,v,Math.max(10,max+2),.18,true)
 if(job&&job.cost>max+.0001){
  $('notice').textContent='移动力不足，不能通过 · 需 '+job.cost.toFixed(2)+'″，剩余 '+max.toFixed(2)+'″，还差 '+(job.cost-max).toFixed(2)+'″'
  return true
 }
 if(explicit)$('notice').textContent='前方没有可通过的窄道或矮障碍。请靠近后对准通道，或选择上楼。'
 return false
}
function crossNow(){
 const v={x:Math.sin(yaw),y:-Math.cos(yaw)},max=walkBudget()
 const job=vertical.autoCross(active,v,max,.18,true)
 if(job)walkRoute(job)
 else crossingHint(v,max,true)
}
function walkStairs(second=false){
 second=second===true
 const remaining=second?active.second:walkBudget()
 const jobs=vertical.stairs(active,remaining)
 if(!jobs.length){
  $('notice').textContent='本段无法走上楼梯，请靠近楼梯口，保留足够移动力并避开占位。'
  return
 }
 popup('<h2>沿楼梯移动</h2><p>'+(second?'宣告第二段移动 · ':'本段剩余 ')+remaining.toFixed(2)+'″ · 沿斜面量距，可在梯段或平台停步。</p>'+jobs.map((j,i)=>'<p><button data-stair="'+i+'">'+j.reason+'　'+j.cost.toFixed(2)+'″</button></p>').join('')+'<button id="stairsClose">返回</button>')
 $('stairsClose').onclick=()=>$('modal').close()
 for(const b of $('modal').querySelectorAll('[data-stair]'))b.onclick=()=>{$('modal').close();if(second)sprint();walkRoute(jobs[+b.dataset.stair])}
}
function walkActive(dx,dy,dt){
 const a=active,len=Math.hypot(dx,dy)
 if(!len||left<=.001||a.wall||a.immB||engaged(a).length)return
 if(a.prone){a.prone=false;aro.path.push({...aro.path.at(-1),prone:false})}
 let budget=Math.min(left,dt*4.6)
 const vx=(dx*Math.cos(yaw)+dy*Math.sin(yaw))/len,vy=(dx*Math.sin(yaw)-dy*Math.cos(yaw))/len
 if(advanced&&aro.travel!=='formation'){
  const dir={x:vx,y:vy},max=walkBudget()
  const jump=vertical.autoCross(a,dir,max,budget,keys.ShiftLeft||keys.ShiftRight)
  if(jump)return walkRoute(jump,true)
  const probe=vertical.stepPoint(a,{x:a.x+vx*budget,y:a.y+vy*budget})
  if(!probe&&crossingHint(dir,max))return
 }
 while(budget>1e-7){
  const first=swift&&aro.split===null
  const d=first?Math.min(budget,Math.max(0,a.move-moved)):budget
  const cost=d>0?step(a,vx*d,vy*d):0
  if(cost>0){
   left=Math.max(0,left-cost);moved+=cost;budget-=cost;aro.scan()
  }
  if(reachedFirst())return
  if(!cost||cost<d-1e-7||engaged(a).length||!first||aro.split===null)break
 }
 displayARO()
 if(engaged(a).length)paint()
 if(swift&&(left<.001||engaged(a).length))next()
}
function shoot(){
 if(mode==='aim'&&ready(focus)&&!used&&!enemy&&!end&&!report)resolveOrder('shot',focus,preview.p)
}
// Follow the declared route backwards. Each segment consumes the remaining MOV.
function canRetrace(){
 return plan&&!used&&!enemy&&!report&&mode==='field'&&left>.001&&
    !engaged(active).length&&dist(active,aro.path[0])>.001
}
function retrace(){
 if(!canRetrace())return
 const route=aro.path.slice(),u=active
 keys={}
 for(let i=route.length-2;i>=0&&left>1e-6;i--){
   if(route[i+1].vault||route[i+1].narrow){
    const tag=route[i+1].vault?'vault':'narrow'
    const end=i+1
    while(i>0&&route[i][tag])i--
    const cost=route[end].d-route[i].d
    if(cost>left+1e-7||!can(u,route[i]))break
    for(let j=end-1;j>=i;j--){
     const {x,y,z}=route[j]
     Object.assign(u,{x,y,z});aro.scan(0,{[tag]:true})
    }
    left-=cost;moved+=cost
    continue
   }
   const b=route[i],d=Math.hypot(dist(u,b),(u.z||0)-(b.z||0))
   if(!d)continue
   const k=Math.min(left,d)/d
   const p={x:u.x+(b.x-u.x)*k,y:u.y+(b.y-u.y)*k,z:(u.z||0)+((b.z||0)-(u.z||0))*k}
   if(!can(u,p))break
   Object.assign(u,p);left-=k*d;moved+=k*d;aro.scan()
 }
 left=Math.max(0,left);if(left<.001)endMove();paint()
}
function rescue(){
 if(reserved())return
 if(end||enemy||report&&mode!=='map'||!medical.capable(active)||engaged(active).length)return
 const start=mode==='map',u=active
 if(start?!usable(u):mode!=='field'||used||plan)return
 const budget=start?u.move:left
 aidPanel({modal:$('modal'),open:popup,medical,u,budget,trail:start?[]:aro.path,start,
  accept(job,limit){
   if(start)activate()
   for(const p of job.path){
    const cost=dist(u,p)
    moved+=cost;left=Math.max(0,left-cost)
    Object.assign(u,p);aro.scan()
   }
   yaw=angle(u,job.target)
   resolveOrder(job.kind,job.target,job.origin,limit)
  }})
}
function engage(){
 if(reserved())return
 if(mode!=='field'||plan||used||enemy||end||report)return
 let a=active,v=engaged(a)[0]
 if(!v){
 let candidates=living(1-a.side).sort((x,y)=>dist(x,a)-dist(y,a))
 for(let t of candidates){
 let p=aro.approach(a,t,left)
 if(!p)continue
 let d=dist(a,p);left-=d;moved+=d;a.slide={x:a.x,y:a.y,start:clock,duration:.38}
 Object.assign(a,p);v=t;aro.scan();break
 }}
 if(!v&&advanced){
  const finish=finishPlan(context,aro,a,left)
  if(finish)return perform(finish)
 }
 if(!v){$('notice').textContent='近战距离不足或路线受阻 · 请靠近对手';return}
 yaw=angle(a,v);resolveOrder('cc',v)
}
function evade(){if(!reserved()&&mode==='field'&&!plan&&!used&&!enemy&&!end&&!report)resolveOrder('dodge')}
function next(){
 if(enemy||mode==='map'||end)return
 if(mode==='aim'){shoot();return}
 if(!report){if(plan)resolveOrder('shot',plan.v,plan.p,0,{bursts:plan.bursts});else if(cautious()&&!engaged(active).length)resolveOrder('cautious');else resolveOrder('idle');return}
 returnAt=Infinity;mode='map';focus=null;active=ready(active)?active:living(0)[0]||blueTeam.find(ready)||blueTeam[0];keys={};paint()
 if(!available()){startAI();phase=clock+.8}
}
function finish(){
if(battle){
 const summary=standings(troops,true)
 points=summary.map(a=>a.score)
 end=points[0]===points[1]?'战平':points[0]>points[1]?'我方获胜':'对手获胜'
 paint()
 popup('<section id="battleResult"><small>ITS 18　/　歼灭战 · 第 '+round+' 轮</small><h2>'+end+'　'+points.join(' ∶ ')+'</h2>'+summary.map((v,i)=>'<p class="'+(i?'red':'blue')+'">'+(i?'军事骑士团':battle.list.name)+'　'+v.score+' OP</p><p>击杀 '+v.kills+' 分　存活 '+v.saved+' 分　敌方中尉 '+(v.lt?'已击杀 +2':'未击杀')+'</p>').join('')+'<p>击杀与存活各自按 75 / 151 / 251 分计 1 / 3 / 4 OP。未登场和终局仍隐蔽的单位计为损失。</p><button class="hot" onclick="location.reload()">重新编军</button></section>')
 return
}
paint()
let diff=points[0]-points[1]||living(0).length-living(1).length
end=!living(1).length&&!living(0).length?'双方覆灭':!living(1).length?'行动成功':!living(0).length?'小队覆灭':diff>0?'夺取中继站':diff<0?'中继站失守':'双方战平'
popup('<small>MISSION REPORT　/　0'+round+'</small><h2>'+end+'</h2>控制分　'+points.join(' ∶ ')+'<br>可行动人数　'+living(0).length+' ∶ '+living(1).length+'<p>'+(records[0]?.replayable?'<button data-replay="0">▶ 回放最后一令</button> ':'')+'<button class="hot" onclick="location.reload()">再次部署</button></p>')}
function centralCounts(){return [0,1].map(s=>living(s).filter(u=>!u.hidden&&!u.wall&&dist(u,center)<=2.8).length)}
function closeRound(){
if(battle){
 changeLeader(1)
 field.expire();cyber.resupply?.(1);squads.states()
 if(battle.p.firstTurn===0&&++round>3){round=3;finish();return}
 for(const v of troops){v.uses=0;if(v.side===1)v.stunned=false}
 enemy=false;report=null;manual.begin();orders=pool(0)
 active=living(0).find(usable)||blueTeam.find(usable)||living(0)[0]||blueTeam[0]
 mode='map';returnAt=Infinity;paint()
 return
}
if(advanced){field.expire();cyber.resupply?.(1);squads.states()}
let count=centralCounts()
let win=Math.sign(count[0]-count[1]);if(win)points[win>0?0:1]++
log('第 '+round+' 轮 · '+(win?win>0?'我方得分':'敌方得分':'据点争夺持平'))
if(round===5||Math.max(...points)>=3){finish();return}
round++;enemy=false;for(let v of troops)v.uses=0;orders=pool(0);active=living(0).find(usable)||living(0)[0];paint()}
let queue=[],ai=null,aiSpecial=[]
function startAI(opening=false){
 opening=opening===true
 if(supply?.pending()){supply.drop();return}
if(end||enemy||mode!=='map')return
if(battle){
 if(!opening)changeLeader(0)
 if(battle.p.firstTurn===1&&opening!==true&&++round>3){round=3;finish();return}
 for(const v of troops){v.uses=0;if(!opening&&v.side===0)v.stunned=false}
}
if(advanced){field.expire();cyber.resupply?.(0);squads.states();squads.prepareAI()}
report=null;enemy=true;pool(1);const urgent=u=>medical.capable(u)&&medical.patients(u).some(t=>down(t))
aiSpecial=[];queue=living(1).filter(t=>!t.sepsitorized).sort((a,b)=>Number(urgent(b))-Number(urgent(a))||dist(a,center)-dist(b,center));ai=null;if(battle){
 const opponents=troops.filter(u=>u.side===1)
 lossAtStart[1]=leaderMissing(opponents)
 reservesForTurn(opponents)
 if(battle.cut&&round===1&&battle.p.firstTurn===1){
  for(let i=0;i<2;i++){
   const j=queue.findLastIndex(v=>!v.personal)
   if(j>=0)queue.splice(j,1)
  }
 }
 queue.splice(Math.min(2,queue.length),0,...opponents.filter(u=>u.offTable&&u.airborneOrderAvailable))
 for(const v of opponents)for(let i=0;i<v.extra;i++)aiSpecial.push({u:v,source:i<v.tacticalLeft?'tactical':'lieutenant'})
}
phase=clock+.4;paint()}
// Breadth-first search on half-inch centers. Replan on every activation.
function route(u){
const list=[u],parent=[-1],seen=new Set(),w=97
let best=0
const goal=battle?living(0).filter(v=>!v.hidden).sort((a,b)=>dist(u,a)-dist(u,b))[0]||center:center
for(let j=0;j<list.length;j++){
let v=list[j],d=dist(v,goal)
if(d<dist(list[best],goal))best=j
if(d<(battle?1.6:2.3))break
for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
let x=Math.round(v.x*2)+dx,y=Math.round(v.y*2)+dy,id=x*w+y
if(seen.has(id))continue
let b={x:x/2,y:y/2}
if(!can(u,b)||!can(u,{x:(v.x+b.x)/2,y:(v.y+b.y)/2}))continue
seen.add(id);list.push(b);parent.push(j)
}}
let path=[]
while(best>0){path.unshift(list[best]);best=parent[best]}
return path}
function reserveRelay(u){
   // A successful launch may justify a second activation from the shared pool.
   // Transfer one queued ordinary order. Never borrow a private order or a rescue.
   if(ready(u)&&!u.isolated&&!u.immB&&!end&&report?.film.nodes.length>report?.film.initialNodes.length){
    const placed=report.film.nodes.at(-1)
    const nextHack=cyber.plans(u,0).find(p=>p.route?.id===placed.id&&p.score>0)
    if(nextHack){
     const index=queue.findLastIndex(t=>ready(t)&&!t.privateOrder&&!t.isolated&&!t.hidden&&!engaged(t).length&&
       !medical.capable(t)&&dist(t,center)>2.8)
     if(index>=0){queue.splice(index,1);queue.unshift(u);report.details.push('红方保留一枚公共令，准备经中继器入侵')}
    }
   }
}
// Only public, confirmed declarations may influence this decision. Never
// inspect an unannounced ambush, a planned dodge destination or future dice.
function defensiveSkill(u,lanes){
 if(!advanced||!aro.firstDone||squads.spent(u)||u.wall||u.immA||u.immB)return
 const threats=aro.declarations().filter(r=>!r.v.hidden&&r.prey===u)
 const incoming=threats.filter(r=>r.kind==='shot'||r.kind==='cc')
 const attacks=threats.filter(r=>r.kind==='hack')
 if(!incoming.length&&attacks.length&&!lanes.length&&cyber.canReset(u))return 'reset'
 const peak=Math.max(0,...lanes.map(l=>l.best.info.sv))
 const bursts=incoming.reduce((n,r)=>n+(r.kind==='shot'?reactiveBurst(r.v,r.info?.sf):1),0)
 if(incoming.length&&(!lanes.length||bursts>=2&&peak+1<u.ph||incoming.length>=3&&u.hp===1))return 'dodge'
}
function aiStep(dt){
 if(clock<phase||end||pending())return
 if(!ai){
 const special=!queue.length&&aiSpecial.shift()
 let u=special?special.u:queue.shift();if(!u){closeRound();return}
 if(!ready(u))return
 // Preserve an intact team instead of spending an incompatible personal order.
 if(battle&&leavesOnSpend(u,special?.source||(u.personal?'personal':'regular')))return
 active=u
 if(u.offTable){
  const result=aiDrop(u,dropEnv(u),blocked,n=>dice(n))
  if(result.length)arrive(u,result)
  return
 }
 if(advanced){
  if(u.hidden){
   const opportunity=living(0).some(v=>!v.camo&&!v.hidden&&!blocked(u,v)&&calc(u,v).sv>=10)
   if(!opportunity&&round<3)return
   if(!field.appearance(u,true))return
  }
  u.privateOrder=false
  let job=pickTactic(u)
  if(!job&&!u.wall&&!u.z&&!u.immA&&!u.immB&&!engaged(u).length&&!u.ftId){
   for(const {a} of vertical.alleys.lanes){
    for(const sign of [-1,1]){
     const v={x:sign*a.t.x,y:sign*a.t.y}
     const pass=vertical.alleys.align(u,v,u.move,(m,p)=>vertical.can(m,p))
     if(!pass||dist(pass.end,center)+.5>=dist(u,center))continue
     job={kind:'idle',path:pass.path,short:true,cost:pass.cost,reason:'通过窄巷'}
     break
    }
    if(job)break
   }
  }
  if(job)job=squads.expand(u,job)
  if(job){
   ai={u,job,path:[],travel:0}
   beginOrder(u,job);perform(job,true)
   if(!aro.done&&!pending())resolveOrder('idle')
   ai=null;phase=clock+1.34;return
  }
 }
 const rescue=medical.bestAI(u)
 const routeNow=rescue?[...rescue.path]:u.wall?[]:route(u)
 if(advanced&&!rescue&&!u.z&&!engaged(u).length&&!u.immA&&!u.immB){
  const safe=aro.lookout.plan(u,routeNow)
  if(safe){
   ai={u,path:[],travel:0,job:safe};beginOrder(u,safe);perform(safe,true)
   ai=null;phase=clock+1.34;return
  }
 }
 ai={u,path:routeNow,travel:0,rescue};beginOrder(u);paint()}
 let {u,path}=ai,arr=targets(u)
 if(u.wall){resolveOrder('idle');ai=null;phase=clock+1;return}
 if(u.immA){resolveOrder('dodge');ai=null;phase=clock+1.34;return}
 if(ai.rescue){
  const {kind,target,limit}=ai.rescue
  while(path.length&&dist(u,path[0])<.000001)path.shift()
  if(path.length&&ai.travel<u.move-.000001){
   const b=path[0],d=dist(u,b),k=Math.min(dt*7,u.move-ai.travel,d)/d
   u.root.rotation.y=-angle(u,b)
   u.x+=(b.x-u.x)*k;u.y+=(b.y-u.y)*k;ai.travel+=d*k
   u.walk=(u.walk||0)+d*k*4;u.until=clock+.12
   aro.scan();displayARO();return
  }
  if(medical.check(u,target,kind))resolveOrder(kind,target,null,limit)
  else resolveOrder('idle')
  ai=null;phase=clock+1.34;return
 }
 let victim=engaged(u)[0]
 if(!victim&&u.i===1&&ai.travel===0){
 for(let v of living(0).filter(v=>!v.hidden&&!v.camo).sort((x,y)=>dist(x,u)-dist(y,u))){
 let p=aro.approach(u,v,u.move)
 if(!p)continue
 u.slide={x:u.x,y:u.y,start:clock,duration:.4};ai.travel=dist(u,p)
 Object.assign(u,p);aro.scan();victim=v;break
 }}
 if(victim){
 if(!swift&&ai.travel>0&&firstWindow())return
 if(swift)resolveOrder('idle')
 else if(u.stunned||u.cc<victim.cc||u.hp<u.max&&u.i===2)resolveOrder('dodge')
 else resolveOrder('cc',victim)
 }else{
 let stop=arr.length&&((u.i===0&&cover(arr[0],u))||(u.i===3&&calc(u,arr[0]).sv>=14))
 let limit=swift?aro.split+u.second:u.move
 while(path.length&&dist(u,path[0])<.002)path.shift()
 if(!stop&&path.length&&(battle||dist(u,center)>2.3)&&(!aro.firstDone||swift||ai.travel>=u.move-.001)){
 if(!swift&&ai.travel>=u.move-.001&&!aro.firstDone){
  if(firstWindow())return
  arr=targets(u)
 }
 if(!swift&&ai.travel>=u.move-.001&&!arr.length&&!aro.lanes().length){
  const reply=defensiveSkill(u,[])
  if(reply){resolveOrder(reply);ai=null;phase=clock+1.34;return}
  aro.seal();swift=true;limit=ai.travel+u.second}
 if(ai.travel<limit-.001){
 let t=angle(u,path[0]),d=Math.min(dt*7,limit-ai.travel,dist(u,path[0]))
 let cost=step(u,Math.sin(t)*d,-Math.cos(t)*d)
 if(cost<.00001)path.length=0
 u.root.rotation.y=-t;ai.travel+=cost;aro.scan();displayARO();return
 }}
 if(!swift&&ai.travel>0&&firstWindow())return
 if(!swift&&u.ranged&&!u.suppressive){
  // Reconsider even when a previously selected short-range weapon has no lane.
  const target=living(0).filter(v=>!v.hidden&&!v.camo&&!blocked(u,v)).sort((x,y)=>dist(x,u)-dist(y,u))[0]
  if(target)autoWeapon(u,target,u,calc,troops,walls)
 }
 const lanes=swift?[]:aro.lanes()
 const reply=!swift&&defensiveSkill(u,lanes)
 if(reply){resolveOrder(reply);ai=null;phase=clock+1.34;return}
 if(!swift&&advanced&&!lanes.length){
  const risky=aro.lanes(true).find(l=>l.best.info.risk&&l.best.info.sv>=11&&l.best.info.risk.ids.every(id=>troops[id].hp>1))
  if(risky){resolveOrder('shot',risky.v,risky.best.p,0,{risk:{}});ai=null;phase=clock+1.34;return}
 }
 if(lanes.length){
 const score=l=>l.best.info.sv+(l.v.hp<=1?4:0)+(dist(l.v,center)<2.8?3:0)
 const lane=lanes.sort((x,y)=>score(y)-score(x))[0]
 resolveOrder('shot',lane.v,lane.best.p)
 }else resolveOrder('idle')
 }
 ai=null;phase=clock+1.34
}
function pickTactic(u){
 if(u.stunned)return null
 if(u.immA)return null
 if(u.immB)return {kind:'reset',reason:'重启解除束缚 B'}
 if(u.wall)return vertical.bestAI(u)
 if(engaged(u).length)return null
 const net=cyber.bestAI(u)
 if(net)return net
 const trick=field.bestAI(u,round)
 if(trick)return trick
 if(medical.capable(u)&&medical.patients(u).some(down))return null
 if(!u.camo&&!targets(u).length){const action=finishPlan(context,aro,u,u.move,true);if(action)return action}
 if(canHold(u)&&!u.camo&&!u.suppressive&&dist(u,center)<2.8&&!targets(u).length)return {kind:'suppressive',reason:'据点警戒'}
 return vertical.bestAI(u)||squads.planAI?.(u)||null
}
function unitStatus(u){
 if(!advanced||!ready(u))return ''
 return [itemName(u),u.stunned?'眩晕':'',u.prone?'俯卧':'',u.suppressive?'压制 B3':'',u.hidden?'隐蔽 · 个人令':u.camo?'迷彩':u.privateOrder?'个人令':'',cyber.status(u),
 u.wall?'挂墙':u.z?u.z.toFixed(1)+'″':'',u.ftId?(u.ftLeader?'◆ ':'')+u.ftType+' L'+u.ftLevel:'',u.smoke?'烟雾':''].filter(Boolean).join(' · ')
}
function perform(job,aiOrder=false,autoFinish=aiOrder){
 if(!job||!advanced||(!aiOrder&&(enemy||mode==='aim'||end||mode==='field'&&(used||plan||report))))return
 const u=active
 if(!aiOrder&&mode==='map'){
  if(!activate(job))return
 }
 if(cautious()&&!aiOrder){paint();return}
 if(aro.done)return
 if(job.second){aro.seal();swift=used=true}
 for(const [i,p] of (job.path||[]).entries()){
  const cost=p.cost??(p.vault?dist(u,p):Math.hypot(dist(u,p),(u.z||0)-(p.z??u.z??0)))
  if(cost>.0001)u.root.rotation.y=-angle(u,p)
  const {motion,cost:segmentCost,vault,d,...location}=p
  Object.assign(u,location);moved+=cost;left=Math.max(0,left-cost)
  if(Number.isFinite(p.facing))orient(u,p.facing)
  aro.scan(i+1,p)
 }
 if(job.second){resolveOrder('idle',null,null,0,job);return}
 if(job.short!==false&&['formation','stairs','vault','idle'].includes(job.kind)&&
   (job.kind==='formation'||autoFinish||left<.001)&&firstWindow(()=>afterRoute(job,u,aiOrder,autoFinish)))return
 afterRoute(job,u,aiOrder,autoFinish)
}
function afterRoute(job,u,aiOrder,autoFinish){
 if(!autoFinish&&job.short!==false&&['stairs','formation','vault'].includes(job.kind)){
  left=job.kind!=='formation'?Math.max(0,u.move-moved):0;used=false;active.start=active.move;yaw=-rotation(active.facing);keys={};start=true;paint()
  return
 }
 if(job.short&&!job.second){
  const lanes=aro.lanes().sort((a,b)=>b.best.info.sv-a.best.info.sv)
  const reply=aiOrder&&defensiveSkill(u,lanes)
  if(reply)return resolveOrder(reply,null,null,0,job)
  const lane=lanes[0]
  if(lane){resolveOrder('shot',lane.v,lane.best.p,0,job);return}
  if(aiOrder&&job.kind==='formation'&&!job.second&&!engaged(u).length){
   const follow=squads.planAI(u,true)
   if(follow&&squads.continueMove(u,follow))return perform(follow,true)
  }
 }
 resolveOrder(job.kind,job.target,job.origin||null,0,job)
 if(!aro.done&&!aiOrder)paint()
}
function tactics(key){
 if(active.offTable)return
 if(!advanced||enemy||end||mode==='aim'||mode==='field'&&(used||plan||report))return
 const u=active,map=mode==='map',free=map&&usable(u),busy=engaged(u).length
 if(!ready(u)||u.immA)return
 const submit=job=>{$('modal').close();perform(job)}
 const open=id=>{
  if(id==='finish'){
   const job=finishPlan(context,aro,u,map?u.move:left)
   if(job)return submit(job)
  }
  if(id==='cautious'&&free&&!busy&&canCross(u))return submit({kind:'cautious'})
  if(id==='suppressive'&&free&&!busy&&canHold(u))return submit({kind:'suppressive'})
  if(id==='vertical'&&!u.immB&&!busy){
   if(free)return vertical.menu(u,submit)
   if(!map&&moved<.00001&&!aro.firstDone&&!aro.travel&&!reserved())return vertical.menu(u,job=>{
    if(job.kind==='formation'||aro.path.length>1){$('modal').close();$('notice').textContent='请在指挥视角选择全组路线';return}
    aro.setTravel(job);submit(job)
   })
   if(!map)return walkStairs()
  }
  if(id==='facing'&&!busy&&!u.wall&&!u.immB&&(!map||!battle&&round===1&&!records.length))return directionMenu(context,u,map,f=>{
   orient(u,f);yaw=-rotation(f);paint()
  })
  if((id==='squads'||id==='second')&&!map&&!busy&&aro.travel==='formation'&&!aro.done&&aro.split===null)return squads.planMenu(u,submit,true,{live:id==='second'})
  if(id==='formation'&&free&&u.ftId&&(!battle||!leavesOnSpend(u,orderSource(u,groupBank)))&&!busy&&!u.immB)return squads.planMenu(u,submit)
  if(reserved())return
  if(id==='cyber'&&!u.wall&&(map?free:true))return cyber.menu(u,submit,map?u.move:left,map?[]:aro.path,map)
  if(id==='squads'&&map)return squads.menu(u,paint,free&&(!battle||!leavesOnSpend(u,orderSource(u,groupBank)))&&!busy&&!u.immB?submit:null)
  if(id==='smoke'&&u.smoke&&!busy&&!u.wall&&!u.immB)return smokeMenu(context,field,u,map,submit)
  if(id==='camo'&&free&&field.recamo(u))return submit({kind:'camo'})
  if(id==='position'&&map&&!battle&&round===1&&!records.length&&field.hasHD(u))return hiddenMenu(context,u,p=>{
   Object.assign(u,p);field.show(u);u.hidden=true;orders=pool(0);paint()
  })
  if(id==='hidden'&&map&&!battle&&round===1&&!records.length&&field.hasHD(u)){
   if(u.hidden)field.enter(u)
   else {field.show(u);u.hidden=true}
   orders=pool(0);paint();return tactics()
  }
  if(id==='ambush'){u.holdAmbush=!u.holdAmbush;return tactics()}
  if(id==='lab')return $('lab').click()
  if(id==='back')return $('modal').close()
  if(id.startsWith('combo-')&&free&&!busy)return comboMenu(context,field,u,Number(id.slice(6)),submit)
  if(id.startsWith('find-')){
   const job=field.finds(u).find(j=>j.target.id===Number(id.slice(5)))
   if(job)return submit(job)
  }
  return tactics()
 }
 if(key)return open(key)
 tacticsMenu(context,field,cyber,u,{map,busy,free,solo:battle&&leavesOnSpend(u,orderSource(u,groupBank)),initial:!battle&&round===1&&!records.length,status:unitStatus(u),finish:!reserved()&&finishPlan(context,aro,u,map?u.move:left),open})
}


function popup(html){$('modal').innerHTML=html;if(!$('modal').open)$('modal').showModal();keys={}}
$('modal').oncancel=e=>{if(end||decisions.pending)e.preventDefault()}
$('journal').onclick=()=>popup('<small>ORDER LOG　/　最近命令在前</small><h2>逐令战报</h2>'+(records.length?records.map((r,i)=>'<p>'+(r.replayable?'<button class="replay" data-replay="'+i+'">▶ 回放</button>':'')+'<b class="gold">'+(records.length-i)+'　R'+r.round+'　'+r.summary+'</b><br>'+summaryLine(r)+'<br>'+r.details.join('<br>')+r.rows.filter(t=>t.kind!=='none').map(t=>'<br>'+(t.window?'〔'+t.window+'〕 ':'')+t.publicName+' · '+aro.labels[t.kind]+(t.kind==='shot'?(t.info?.sf?' 压制 B3':' B'+reactiveBurst(t.v)):'')+'　'+(t.sv?t.why+'　':'')+t.result).join('')+'<br><b class="gold">'+(r.damage.join('　')||'无人受伤')+'</b></p>').join(''):'<p>还没有完成的命令。</p>')+'<button onclick="this.closest(\'dialog\').close()">返回战场</button>')
$('modal').addEventListener('click',e=>{
 const index=e.target.dataset.replay
 if(index!==undefined&&records[index]?.film&&!movie.active)playOrder(records[index].film,true)
})
$('help').onclick=()=>popup('<small>FIELD MANUAL　/　'+teamSize+' × '+(battle?10:teamSize)+'</small><h2>'+(battle?'ITS 18 · 歼灭战':'夺取中央中继站')+'</h2>'+(battle?'<p>三轮歼灭战。击杀与存活各按 75 / 151 / 251 分计入 1 / 3 / 4 OP，击杀中尉额外 2 OP。终局仍隐蔽、未入场或昏迷按损失计。顶部显示当前估分。各战斗组独立用令。带队时优先用战术感知令或本组常规令。速球需在部署完成时购买，主动轮两令之间申请，接触后自动拾取。</p>':'')+'<p class="gold">首段移动 → 宣告反应 → 第二技能 → 补充反应 → 同时结算。标准十人局默认手动 ARO。地图底栏可改为自动。手动时在首段完成后为每名队员选反应，第二段只询问新获得机会或延后至揭露的队员。先选射击目标，等完整路线确定再选拦截点。闪避成功再选落点。点反应列表中的编号可对准相应敌人。</p><p>左侧队员右边可点离组或解散。命令进行中会延到结算后执行。滚轮缩放，按 I 检查轮廓。想看细节可切超清，查看 FAQ 可打开独立演练。</p><p>F 瞄准后按 B 分配子弹。从同一开火点把全部 B 和特殊骰分给可见目标，可以标记后再走。分枪时可用 − 和 + 调整数目。射入近战会有误伤风险。</p><p>U 切换直射武器。WASD 自动翻越或通过半底座宽的窄道，终点必须容纳整个底座。出击后点「走楼梯」沿斜面走，分段续走。跳跃或攀爬为整令，移动前选择。打开「更多行动」选择楼梯、跳跃、攀爬、黑客或火力组。火力组出击后用 WASD 逐人移动，Tab 换队员，回车全组同步执行。G 可以继续规划第二段。地图上的「任务目标」可用 M 查看。</p><p>'+(battle?'歼灭战共三轮。击杀和存活各按 75 / 151 / 251 计 1 / 3 / 4 分，敌中尉被击杀另得 2 分。中央装置不计分。':'双方都行动后，圈内人数多的一方得 1 分。先得 3 分或全歼获胜。5 轮同分比较存活数。')+'</p><p>'+(teamSize>=10?'数字键 1–9、0 选择前十人，其余单位点左栏':'数字键 1–4 选人')+'，空格投入命令。各战斗组分开计算并消耗常规命令。上下拖动改变俯仰角，Shift 拖动平移，Home 复位。WASD 移动，Q/E 转向。兵模页显示 CB Army '+armyVersion+' 的属性、武器与技能。生命值使用 VITA 或 STR。正好归零会昏迷并俯卧，超额伤害可致死。有不怕疼的单位默认在归零时启用，仍可行动。射击修正、主武器和近战已接入，其他装备与技能详见兵模页。</p><p>选择医生后点救援。可先走一段再打开救援。勾选「不再前进」可以保留当前位置和已走路线。选择伤员和救援方式，确认后自动使用剩余移动接近或选择沿途射击点。医生贴身投 WIP，接触医疗包由伤员投 PH，医疗枪先投 BS 再由伤员投 PH。枪打偏没有后果，最终 WIP 或 PH 失败伤员阵亡。医生可预设指挥令上限，仅在有 Cube 的队友救治失败时重掷。救人不会取消沿途的敌军反应。救回的人可使用剩余命令，不会立刻增加命令池。</p><p>移动时右侧只列出能反应的敌人。F 瞄准，Tab 换目标，Q / E 或点击蓝色路段调整开火点。空格标记，WASD 用剩余移动继续走，也可按 R 沿原路折返，最后按回车统一结算。移动中预选的射击点可以保留，首段反应确认后仍能改选第二技能。Esc 退出瞄准或取消标记。</p><p>去程和回程合用第一段 MOV。按 T 提前停步，或走满首段。查看右侧已宣告的反应，按 G 用第二段移动。出发前按 G 可预订双移，出现反应时先停步，再选第二技能。已宣告反应的人不能再宣告一次。双移后不能开火或救援。主动射击用完整连射，普通反应射击每人 B1，全反应使用完整连射，压制还击 B3，闪避和过保另计。</p><p>每人每令一次 ARO。被打者按选择对抗，旁人独立射击。控制区内无视线可 PH−3 闪避，成功才换位。X 主动闪避。C 用剩余移动直线接触最近可达敌人并近战。接敌后只能近战、闪避或待机。</p><p>交火按两名角色分别展示对抗、普通检定和过保，同一令同时结算。左蓝右红，骰子颜色跟随投骰人。每场拼骰后立即在受击方一侧过保。红光提示拼输或受伤，青光表示全部挡下。按 D 直达下一次投骰或结果。右上角可切换音效和速度。空格暂停或继续，回车跳过。右上角战报可以重播每一令，点数和损伤保持原样。</p><p>消耗完命令或点结束回合才轮到红队主动行动，蓝队按你选择的反应模式行动。半圆表示前方 180°，移动沿途、迷彩和 360° 目镜例外。悬停在编号上查看朝向。首令前可按 L 设定部署朝向，出击后用 Q/E 或 L 选择停步朝向。</p><button class="hot" onclick="this.closest(\'dialog\').close()">返回战场</button>')
$('restart').onclick=()=>popup('<h2>重新部署？</h2><p>当前对局会重置。</p><button onclick="this.closest(\'dialog\').close()">取消</button> <button class="hot" onclick="location.reload()">重新开始</button>')
const hp=u=>'<div class="hp">'+Array.from({length:u.max},(_,i)=>'<i class="'+(i<u.hp?'':'lost')+'"></i>').join('')+'</div>'
function button(name,fn,hot=false,disabled=false){let b=document.createElement('button');b.innerText=name;b.onclick=fn;b.className=hot?'hot':'';b.disabled=disabled;$('bottom').append(b);return b}
function cycle(){if(mode!=='aim'){aim();return}aim(options[(options.indexOf(lane())+1)%options.length].v)}
function back(){if(mode==='aim'){mode='field';focus=preview=null;options=[];keys={};yaw=savedYaw;start=true;paint()}else clearPlan()}
let guides=[]
const guideMat=new T.LineDashedMaterial({color:0x00758a,dashSize:.29,gapSize:.16})
function gunButton(u){
 const b=button('换枪 U · '+u.gun,()=>chooseGun(u))
 b.id='chooseGun';b.title='选择武器 · '+u.ranged.length+' 种武器模式'
}
function chooseGun(u){
 const target=mode==='aim'?focus:null
 popup('<section id="guns19"><small class="blue">选择武器　/　'+serial(u)+'</small><h2>'+u.name+'</h2><p>切换不消耗命令。选定的模式也用于后续自动反应。</p>'+u.ranged.map((w,i)=>'<button data-gun="'+i+'" aria-pressed="'+(w===u.primary)+'"><strong>'+gunLabel(w)+'　'+w.mode+'</strong><span>B'+w.b+'　'+description(w)+'　'+(w.para?'PH−6':'PS '+w.ps+' · '+w.save)+'</span><small>'+w.bands.map(([d,m],n)=>(w.bands[n-1]?.[0]||0)+'–'+d+'″ '+(m>0?'+':'')+m).join('　')+'</small></button>').join('')+'<button id="gunsBack">返回</button></section>')
 $('gunsBack').onclick=()=>$('modal').close()
 $('modal').querySelectorAll('[data-gun]').forEach(btn=>btn.onclick=()=>{
  if(plan&&u.ranged[+btn.dataset.gun]!==u.primary)clearPlan()
  arm(u,u.ranged[+btn.dataset.gun])
  u.tag.title=serial(u)+' · '+u.name+' · '+u.gun
  $('modal').close()
  if(target){back();const legal=aro.lanes(advanced).find(l=>l.v===target);if(legal)aim(target);else $('notice').textContent=u.gun+' 对原目标没有合法射界，请重新选目标'}
  else paint()
 })
}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{
 document.body.style.setProperty('--command-height',$('bottom').offsetHeight+'px')
}).observe($('bottom'))
const drawDeck=commandDeck($('roster'))
function toggleObjectives(){
 if($('modal').open){
  if($('objectives'))$('modal').close()
  return
 }
 if(mode!=='map'||movie.active||end||!$('studio').hidden)return
 popup(objectiveSheet({battle,round,troops,points,counts:battle?null:centralCounts()}))
 $('objectivesBack').onclick=()=>$('modal').close()
}
$('missionKey').onclick=toggleObjectives
function paint(){
$('viewDock').hidden=mode!=='map'
displayARO()
let a=active,arr=targets(a)
if(battle&&!end)points=standings(troops).map(r=>r.score)
if(advanced){overlays.sync();cyber.sync?.()}
arcs?.(a)
for (let line of guides){scene.remove(line);line.geometry.dispose()}
guides=[]
if(mode==='map'&&!enemy&&!a.hidden&&!a.offTable)for(let t of arr){
let line=new T.Line(new T.BufferGeometry().setFromPoints([pos(a,1.34),pos(t,1.34)]),guideMat)
line.computeLineDistances();scene.add(line);guides.push(line)}
$('score').innerHTML='<b class="blue"><small>'+(battle?(end?'':'预估 · ')+battle.list.name:'玉京')+'</small>'+String(points[0]).padStart(2,'0')+'</b><div><small>ROUND　0'+round+(battle?' / 03':' / 05')+'</small>'+(enemy?'敌方行动':'我方行动')+' · '+living(0).length+' v '+living(1).length+'</div><b class="red"><small>'+(battle?'军事骑士团':'泛大洋')+'</small>'+String(points[1]).padStart(2,'0')+'</b>'
$('roster').hidden=!advanced&&(mode!=='map'||enemy)
for(let u of troops){
u.tag.innerHTML=(ready(u)&&engaged(u).length?'⚔ ':'')+(u.side?'R':'B')+number(u.slot)+hp(u)+((statusName(u)||u.immA)?'<span class="badgeState">'+(statusName(u)||'束缚 A')+'</span>':'')
if(advanced){
 const status=unitStatus(u)
 const short=u.ftId?(u.ftLeader?'◆':'◇')+' L'+u.ftLevel:''
 const flag=(u.suppressive?'压制 B3':'')||cyber.status(u)||(u.camo?'迷彩':u.wall?'挂墙':u.z?u.z.toFixed(1)+'″':short|| (u.smoke?'烟雾':''))
 if(u.camo&&u.side){u.tag.innerHTML='◇ S'+u.s+' 迷彩 '+(u.traits.mim||'');u.tag.title='未揭露标记'}
 else {
  u.tag.title=u.name+' · '+u.gun+' · '+status+' · '+(u.traits.visor360?'360° 目镜':'前弧 180°')+' · '+compass(u)
  if(ready(u)&&(u.camo||u.traits.mim))u.tag.innerHTML+='<span class="optics">'+(u.camo?'S'+u.s+' 迷彩 ':'')+(u.traits.mim?'拟态 '+u.traits.mim:'')+'</span>'
  if(flag&&ready(u)&&!u.camo)u.tag.innerHTML+='<span class="badgeState">'+flag+'</span>'
 }
}
u.tag.disabled=!ready(u);u.tag.dataset.state=u.state
u.tag.classList.toggle('on',u===a||u===focus)
}
drawDeck({blueTeam,battle,groupBank,orders,squads:advanced?squads:null,active,unitStatus,select,paint,locked:enemy||mode!=='map'||!!end,usable,enemy})
$('info').innerHTML=(battle?'':'<span class="gold">◆ 控制中央黄圈　先得 3 分</span><br>')+logs.map(s=>'<span>'+s+'</span>').join('<br>')
let bot=$('bottom'),notice=$('notice');bot.innerHTML='';$('ret').textContent=''
if(enemy&&ai?.rescue&&aro.firstDone){
 const job=ai.rescue
 notice.textContent='泛大洋救援 · '+job.reason
 bot.innerHTML='<strong class="red">'+a.name+' → '+job.target.name+'</strong>　'+treatmentNames[job.kind]+' · '+job.d.toFixed(1)+'″'
 return
}
if(enemy&&a.side&&(a.camo||a.hidden)){notice.textContent='红方行动 · 监视中';bot.innerHTML='<strong class="red">敌方回合</strong>　'+(a.hidden?'侦察中':'迷彩标记');return}
if(enemy){notice.textContent='敌方行动中 · '+manual.label();bot.innerHTML='<strong class="red">敌方回合</strong>　'+(ai?a.name+'　'+a.gun+' · 主动 B'+WEAPONS[a.key].b:'重新部署中');return}
if(mode==='map'){
if(battle&&(a.offTable||a.hidden)){
 notice.textContent=a.offTable?'桌外待命 · 主动轮可用自身命令入场，或等到下回合':'隐蔽部署 · 从记录位置行动或保持隐蔽等待反应'
 bot.innerHTML='<strong>'+nameCode(a)+'</strong>'
 button(a.offTable?'选择入场点':'查看记录位置',startActivation,true,!usable(a)).id=a.offTable?'airDeploy':'hiddenDeploy'
 button('结束回合',startAI)
 return
}
notice.textContent=(battle?.list.name||'玉京')+' vs 泛大洋骑士团　·　Shift 平移　·　滚轮缩放　·　Home 复位'
bot.innerHTML='<div><small class="blue">ORDERS　/　命令池</small><strong class="gold" id="orderCount">'+orders+' <i>'+('◆'.repeat(orders))+'</i></strong></div><div><strong>'+a.name+'　'+a.gun+'</strong><small>移动 '+(a.move+'+'+a.second)+'″　护甲 '+a.arm+'　连射 '+WEAPONS[a.key].b+'　可见敌人 '+arr.length+'</small></div>'
if(battle){
 const head=$('orderCount')
 head.innerHTML='G1 '+groupBank[1]+(battle.list.groups>1?'　G2 '+groupBank[2]:'')
 head.title='各战斗组独立用令。带队使用战术感知令或本组常规令。'
 if(lossAtStart[0])button(nominee?'接任 '+serial(nominee):'失去中尉',selectNextLT).id='appoint'
 if(supply.available())button(supply.pending()?'继续空投':'申请速球',supply.drop).id='podRequest'
 if(usable(a))supply.extras(a,button)
 if(a.ranged?.length>1)gunButton(a)
 if(usable(a)&&!engaged(a).length&&!a.immB&&!a.immA)button('上楼 / 跳攀',()=>tactics('vertical')).id='goVertical'
}
if(peek&&records.length===0)notice.textContent='探头演练　·　盗匪出击后向右移动，看到医院骑士就标记射击点'
if(advanced){
 notice.textContent=usable(a)?(battle?'歼灭战　·　击杀敌军，保全己方，击杀敌方中尉':'夺取中继站　·　每轮结束时控制中央黄圈'):'本单位已无可用命令，选择其他单位或结束回合'
 if(!battle&&!records.length&&!a.hidden)button('朝向 L',()=>tactics('facing')).id='dirBtn'
 button('更多行动',()=>tactics(),false,!!a.immA).id='tactics'
}
const soloOrder=battle&&leavesOnSpend(a,orderSource(a,groupBank))
if(soloOrder)notice.textContent='本组常规令已用完，使用个人命令将离开火力组'
const grouped=advanced&&!soloOrder&&a.ftId&&!a.immA&&!a.immB&&!engaged(a).length
if(grouped){
 const mates=blueTeam.filter(u=>u!==a&&u.ftId===a.ftId).map(u=>number(u.slot)+' '+u.name).join('、')
 notice.textContent='同组 '+mates+'　·　空格逐人操控　·　Tab 换人　·　回车同步移动'
}
button(soloOrder?'离组出击 Space':grouped?'火力组出击 Space':a.wall?'续攀 Space':a.immB?'重启 Space':a.privateOrder?'个人令 Space':'出击　Space',startActivation,true,!usable(a))
if(medical.capable(a)&&!engaged(a).length){
 const count=medical.patients(a).length
 notice.textContent=count?'H 选择伤员　·　可先出击移动，再按 H 救援　·　预览不消耗命令':'战地医生　·　H 救援　·　暂无可救治的 VITA 队友'
 button('救援 H · '+count,rescue).id='aidToggle'
}else if(!battle&&teamSize===10&&medical.capable(blueTeam[5])&&medical.patients(blueTeam[5]).length)notice.textContent='有队友可救治　·　按 6 选择战士医生，再按 H 查看方案'
if(directional)button(manual.label(),manual.menu,manual.manual).id='aroMode'
button('结束回合',startAI)
}else if(mode==='field'){
if(report){
 notice.textContent='同时结算　·　回车返回指挥　·　战报可回看'
 bot.innerHTML='<strong class="gold">'+report.summary+'</strong>';button('返回指挥 ↵',next,true)
}else{
let locked=engaged(a).length>0
notice.textContent=locked?'已接敌　·　C 近战　·　X 闪避脱离':(advanced?'WASD 移动　·　自动翻越　·　Q / E 转向　·　F 瞄准　·　B 分枪':'WASD 移动　·　Q / E 转向　·　F 射击　·　C 接敌　·　X 闪避　·　G 双移')
bot.innerHTML='<div><small class="blue">'+a.name+'　/　剩余移动</small><strong id="move"></strong><div class="meter"><div id="bar"></div></div></div><div id="danger"></div>'
if(advanced&&!plan&&!locked&&!reserved()&&aro.travel!=='formation'&&!a.wall&&!a.immB){
 if(!used&&a.ranged?.length>1)gunButton(a)
 if(aro.firstDone&&!swift&&!used&&vertical.stairs(a,a.second).length){
  button('续走楼梯',()=>walkStairs(true)).id='continueStairs'
 }
 if(left>.001&&(!aro.firstDone||swift)){
  button('翻越 / 过隙',crossNow).id='crossNow'
  button('走楼梯',walkStairs).id='walkStairs'
  if(moved<.00001&&!used&&!aro.firstDone&&!aro.travel)button('跳跃 / 攀爬',()=>tactics('vertical')).id='goVertical'
 }
}
if(!aro.firstDone&&(!used||swift)&&!cautious())button('结束首移 T',endMove,true).id='endMove'
if(advanced&&!used&&!aro.firstDone&&!active.wall&&!aro.travel&&!locked)button(proneEnd?'✓ 俯卧 P':'终点趴下 P',toggleProne,proneEnd).id='endProne'
if(plan){
 notice.textContent='已标记，尚未掷骰　·　WASD 继续走　·　R 原路折返　·　回车统一结算'
 const card=document.createElement('div');card.id='held'
 card.innerHTML='<small class="gold">射击点 '+plan.p.d.toFixed(2)+'″ · B'+WEAPONS[a.key].b+'</small><b>'+a.name+' → '+(plan.bursts?.map(p=>p.target.name+' ×'+p.count).join(' / ')||plan.v.name)+'</b>'
 bot.append(card)
 button('折返 R',retrace,false,!canRetrace()).id='retrace'
 button('改点 F',()=>aim());button('取消 Esc',clearPlan)
}else if(!used&&reserved()){
 if(spentLeader())button('其余成员 J',sprint)
}else if(!used){
 if(advanced&&!locked)button('更多行动',()=>tactics(),false,!!a.immA).id='tactics'
 if(!locked)supply?.aid(a,button,t=>resolveOrder('supply',t))
 if(!locked&&medical.capable(a))button('救援 H',rescue).id='aidToggle'
 if(!locked||moved>.01)button('瞄准 F',()=>aim(),!locked)
 button('近战 C',engage,locked);button('闪避 X',evade);if(!locked)button(aro.firstDone?'再移动 G':'双移 G',sprint)
 if(peek&&!records.length)notice.textContent='D 向右探头约 2.5″　·　F 瞄准　·　空格标记　·　R 折返　·　回车结算'
}else if(swift)notice.textContent='准备双移　·　T 提前结束首移　·　遇到反应将停步'
if(advanced&&!locked&&['formation','stairs','vault'].includes(aro.travel)&&!plan)notice.textContent='路线已执行　·　F 选沿途射击点　·　V 更多行动　·　L 调整朝向　·　回车结算'
if(aro.travel==='formation'&&!plan&&!locked)notice.textContent='全组路线已执行　·　F 队长沿途射击　·　G 逐人规划第二段　·　回车结算'
if(spentLeader())notice.textContent='队长已用完整令　·　J 规划剩余成员　·　回车结束'
if(cautious())notice.textContent='谨慎移动　·　WASD 移动　·　起终点安全才免反应　·　回车结束'
if(aro.firstDone&&!swift&&!reserved())notice.textContent=plan?'首段已锁定　·　F 改射击点　·　Esc 改选技能　·　回车开火':(aro.travel==='formation'?'全组路线已执行　·　':'')+'首段反应已宣告　·　选第二技能　·　'+(locked?'C 近战':'F 射击　G 再移动')+'　X 闪避　↵ 待机'
if(swift&&aro.firstDone)notice.textContent='第二段移动　·　WASD 移动　·　回车结算'
button(plan?'统一结算 ↵':'结算 ↵',next,!!plan)
}
}else{
let r=aro.choose(focus,'shot',focus),t={...preview.info,sv:preview.info.sv+enemyMod(a,'shot',focus,r.kind)},valid=lane().valid,idx=valid.indexOf(preview)
notice.textContent='Q / E 或点击蓝色路段选点　·　Tab 换目标　·　空格标记后可继续移动　·　回车直接结算'
if(t.risk)notice.textContent='射入近战 '+t.risk.mod+' · 失败骰会误伤友军 · 确认时可选择受击者'
if(r.info?.sf&&r.kind==='shot')t.sv-=3
r={...r,sv:r.sv+enemyMod(focus,r.kind,a,'shot')+(a.camo&&!focus.traits.sixth&&!focus.traits.instinct?a.traits.surprise:0)}
bot.innerHTML='<div><small class="red">'+nameCode(focus)+' · '+returnFire(focus)+'<br>'+t.d.toFixed(1)+'″　'+(a.primary.template?(t.c&&!focus.traits.limited?'命中 −3 · 模板无保加成':'模板无保加成'):t.c?(focus.traits.limited?'有限掩护 · 保 +3':'掩护 −3 · 保 +3'):'无掩护')+'</small><b class="blue">主动 B'+WEAPONS[a.key].b+(a.primary.direct?' 自动命中':' ≤'+t.sv)+'</b>　<b class="red">'+(r.kind==='shot'?(r.info.sf?'压制 B3':'还击 B'+reactiveBurst(focus)):aro.labels[r.kind])+(r.kind==='shot'&&focus.primary.direct?' 自动命中':r.sv?' ≤'+r.sv:'')+'</b></div>'+
 '<div id="muzzle"><small class="gold">射击点 '+preview.p.d.toFixed(2)+' / '+moved.toFixed(2)+'″</small><div id="firingSpan"><i style="left:'+100*preview.p.d/(moved||1)+'%"></i></div></div>'
// Show disjoint windows of line of fire on the actual distance scale.
const span=$('firingSpan'),allowed=new Set(valid.map(o=>o.p)),path=aro.path
if(moved>.001){
 for(let j=0;j<path.length;j++){
  if(!allowed.has(path[j]))continue
  const first=j
  while(allowed.has(path[j+1]))j++
  const lo=first?(path[first-1].d+path[first].d)/2:0
  const hi=j===path.length-1?moved:(path[j+1].d+path[j].d)/2
  const strip=document.createElement('span')
  strip.style.left=100*lo/moved+'%'
  strip.style.width=100*(hi-lo)/moved+'%'
  span.prepend(strip)
 }
}
$('muzzle').title='选择离点击位置最近的合法射击点'
$('muzzle').onclick=e=>{
 const box=span.getBoundingClientRect()
 const d=moved*T.MathUtils.clamp((e.clientX-box.left)/box.width,0,1)
 preview=valid.reduce((a,b)=>Math.abs(b.p.d-d)<Math.abs(a.p.d-d)?b:a)
 yaw=angle(preview.p,focus);start=true;paint()
}
if(a.ranged?.length>1&&!plan)gunButton(a)
button('◀ Q',()=>shiftPoint(-1),false,idx<=0)
button('E ▶',()=>shiftPoint(1),false,idx>=valid.length-1)
button('换目标',cycle,false,options.length<2)
if(directional&&!a.primary.template)button('分枪 B',allocateFire).id='burstOpen'
button('标记　Space',markShot,true);button('开火结算 ↵',shoot);button('返回',back)
$('ret').textContent='⊕'}
}
const pan=V(),ray=new T.Raycaster(),ground=new T.Plane(V(0,1,0),0),canvas=renderer.domElement
let anchor=null
function homeView(){anchor=null;pan.set(0,0,0);orbit=battle?.p.sides[0]==='north'?Math.PI:0;elevation=.977;zoom=1}
displayOptions({$,renderer,cam,popup,reset:homeView,focus:()=>{
 if(mode==='map'){anchor=null;pan.set(active.x,0,active.y);zoom=cam.aspect<1?.24:.38}
},zoom:k=>{if(mode==='map'){anchor=null;zoom=T.MathUtils.clamp(zoom*k,.14,1.5)}}})
let drag=null
function groundAt(x,y){
ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},cam)
return ray.ray.intersectPlane(ground,V())}
function translateMap(v){
let prev=pan.clone()
pan.add(v).clamp(V(-24,0,-24),V(24,0,24))
let diff=pan.clone().sub(prev)
cam.position.add(diff);cameraAt.add(diff);cam.updateMatrixWorld()}
const fingers=new Map()
let pinch=0
function cancelDrag(){drag=null;canvas.style.cursor='';fingers.clear();pinch=0}
function zoomAt(x,y,value){
 const point=groundAt(x,y)
 zoom=T.MathUtils.clamp(value,.14,1.5)
 if(point)anchor={point,x,y}
}
document.addEventListener('pointerdown',e=>{
if($('compatHelp')?.open||movie.active||e.button!==0||!$('studio').hidden||$('modal').open)return
let shift=mode==='map'&&(e.shiftKey||innerWidth<=600&&!e.altKey)
if(e.target!==canvas&&!(shift&&e.target.closest('.badge')))return
anchor=null
if(e.pointerType==='touch'&&mode==='map'){
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(fingers.size>1){
  const [a,b]=fingers.values()
  pinch=dist(a,b);drag=null;canvas.setPointerCapture(e.pointerId);return
 }
}
drag={x:e.clientX,y:e.clientY,shift,id:e.pointerId,moved:false}
canvas.setPointerCapture(e.pointerId);canvas.style.cursor=shift?'grabbing':'ew-resize'
},true)
canvas.onpointermove=e=>{
if(fingers.has(e.pointerId)){
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(fingers.size===2){
  const [a,b]=fingers.values(),d=dist(a,b)
  if(d>1&&pinch>1)zoomAt((a.x+b.x)/2,(a.y+b.y)/2,zoom*pinch/d)
  pinch=d;return
 }
}
if(!drag||drag.id!==e.pointerId)return
let dx=e.clientX-drag.x,dy=e.clientY-drag.y
if(!drag.moved&&Math.hypot(dx,dy)<3)return
drag.moved=true
if(mode==='map'&&drag.shift){
let a=groundAt(drag.x,drag.y),b=groundAt(e.clientX,e.clientY)
if(a&&b)translateMap(a.sub(b))
}else if(mode==='map'){orbit-=dx*.007;elevation=T.MathUtils.clamp(elevation+dy*.004,.33,1.53)}
else if(mode==='field')yaw-=dx*.007
drag.x=e.clientX;drag.y=e.clientY}
canvas.onpointerup=e=>{
if(drag?.shift&&!drag.moved&&mode==='map'){
let p=groundAt(e.clientX,e.clientY),mid=groundAt(innerWidth/2,innerHeight/2)
if(p&&mid)translateMap(p.sub(mid))}
cancelDrag()}
canvas.onlostpointercapture=canvas.onpointercancel=cancelDrag
canvas.onwheel=e=>{if(mode==='map'){e.preventDefault();zoomAt(e.clientX,e.clientY,zoom*Math.exp(e.deltaY*(e.ctrlKey?.009:.0012)))}}
onblur=()=>{keys={};cancelDrag()}
onkeyup=e=>keys[e.code]=false
const renderStudio=studio({$,battle,troops,renderer,H,BASE,pause:()=>{keys={};drag=null}})
const movie=cinema({$,scene,cam,troops,walls,blocked:geometry,angle,dist,BASE,circle,beacon,guides:()=>guides})
onkeydown=e=>{
if($('compatHelp')?.open)return
if(movie.active){
 if(e.code==='KeyD'&&!e.repeat)$('stepFilm').click()
 if(['Space','Enter','Escape'].includes(e.code)){
 e.preventDefault()
 if(!e.repeat)(e.code==='Space'?$('pauseFilm'):$('skipFilm')).click()
 }
 return
}
if(!$('studio').hidden){if(e.code==='Escape')$('leave').click();return}
if(e.code==='KeyM'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&(!$('modal').open||$('objectives'))){
 e.preventDefault();if(!e.repeat)toggleObjectives();return
}
if(e.code==='Home'&&mode==='map'&&!$('modal').open){e.preventDefault();homeView();return}
if($('modal').open||end||enemy)return
if(['Space','Tab','Enter'].includes(e.code))e.preventDefault()
keys[e.code]=true;if(e.repeat)return
let k=e.code
if(/^(Digit|Numpad)\d$/.test(k)&&mode==='map'&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
 const u=blueTeam[(+k.slice(-1)+9)%10]
 if(ready(u)){active=u;paint()}
}
if(k==='Space'){if(mode==='map')startActivation();else if(mode==='aim')markShot();else if(!used)aim()}
if(k==='KeyR')retrace()
if(mode==='aim'&&['KeyQ','KeyE'].includes(k))shiftPoint(k==='KeyQ'?-1:1)
if(k==='KeyL'&&directional&&mode!=='aim'&&ready(active)&&!active.wall&&!active.immB&&!engaged(active).length&&
 (mode==='map'?!battle&&round===1&&!records.length:!report)){
   directionMenu(context,active,mode==='map',f=>{orient(active,f);yaw=-rotation(f);paint()})
 }
if(k==='KeyB')allocateFire()
if(k==='KeyV'&&!reserved())tactics()
if(k==='KeyK')tactics('cyber')
if(k==='KeyZ')tactics('vertical')
if(k==='KeyU')$('chooseGun')?.click()
if(k==='KeyJ')tactics('squads')
if(k==='KeyH')rescue()
if(k==='KeyC')engage()
if(k==='KeyX')evade()
if(k==='KeyT')endMove()
if(k==='KeyI')locks.toggle()
if(k==='KeyP')toggleProne()
if(k==='KeyG')sprint()
if(k==='KeyF'&&mode==='field')aim()
if(k==='Tab'&&mode!=='map')cycle()
if(k==='Escape')back()
if(k==='Enter')next()
}
let cameraAt=V(),start=true,filmZones=null,filmNodes=null
function arrangeTags(){
 // Resolve collisions near a cluster without moving the model or its hit box.
 const items=troops.filter(u=>u.tag.style.display==='block').map(u=>{
  const el=u.tag
  return {el,x:parseFloat(el.style.left),y:parseFloat(el.style.top),w:el.offsetWidth,h:el.offsetHeight}
 }).sort((a,b)=>b.y-a.y)
 const placed=[]
 for(const p of items){
  const original=p.y
  for(const y of [original,original-p.h-4,original+p.h+4,original-2*(p.h+4)]){
   if(y-p.h<68||y>innerHeight-82)continue
   if(placed.some(q=>Math.abs(q.x-p.x)<(q.w+p.w)/2+2&&q.y-q.h<y+2&&q.y>y-p.h-2))continue
   p.y=y;break
  }
  placed.push(p)
  if(p.y!==original)p.el.style.top=p.y+'px'
 }
}
function frame(ms){
requestAnimationFrame(frame)
if($('compatHelp')?.open){clock=ms*.001;return}
let delta=Math.max(0,ms*.001-clock),dt=Math.min(.084,delta);clock=ms*.001
if($('modal').open&&$('faqFrame'))return
if($('modal').open&&context.routeView?.(dt,renderer))return
if(movie.active){overlays.tick(clock);if($('movie').dataset.step==='outcome'){overlays.sync(filmZones);cyber.sync?.(filmNodes)}}
if(movie.active&&movie.tick(Math.min(.2,delta))){movie.render(renderer);return}
if(!$('studio').hidden){renderStudio();return}
if(!$('modal').open&&!end){
if(enemy)aiStep(dt)
else if(mode==='field'&&report&&clock>returnAt)next()
else if(mode==='field'&&!report){
let a=active;yaw+=((keys.KeyE?1:0)-(keys.KeyQ?1:0))*dt*2.1;a.root.rotation.y=-yaw
if(directional){a.facing=yaw*180/pi-90;arcs(a)}
walkActive(Number(!!keys.KeyD)-Number(!!keys.KeyA),Number(!!keys.KeyW)-Number(!!keys.KeyS),dt)
}}
if(movie.active){movie.tick(0);movie.render(renderer);return}
if(mode==='field'&&$('move')){
if(plan){
 $('held').firstElementChild.textContent='开火 '+plan.p.d.toFixed(2)+'″ ／ 已走 '+moved.toFixed(2)+'″'
 $('retrace').disabled=!canRetrace()
}
if(aro.travel==='formation'){
 $('move').textContent='已确认 '+moved.toFixed(2)+'″'
 $('move').previousElementSibling.textContent=active.name+'　/　火力组首段'
 $('bar').style.width=Math.min(100,100*moved/(active.start||1))+'%'
}else{
 const budget=aro.split!==null?active.second:active.start
 $('move').textContent=left.toFixed(1)+'″ / '+budget+'″';$('bar').style.width=left/budget*100+'%'
}
let count=aro.list(plan?'shot':'idle',plan?.v,plan).filter(r=>r.kind!=='none'&&!r.v.hidden).length
$('danger').innerHTML='<small>命令余 '+orders+'　/　'+(swift?aro.split===null?'双移 · 第一段':'双移 · 第二段':aro.firstDone?'选择第二段':'第一段')+'</small><b class="'+(count?'red':'blue')+'">'+(engaged(active).length?'接敌中':count+' 人反应')+'</b>'+(advanced?'<small>停步朝向 · '+compass(active)+'</small>':'')}
scene.fog.density=mode==='map'?.0028:.014;let eye,look
if(mode==='map'){
let r=zoom*Math.max(78,(innerWidth<=600?84:112)/cam.aspect)
let span=r*Math.cos(elevation),offset=5*Math.cos(elevation)/.56*zoom
eye=V(Math.sin(orbit)*span,r*Math.sin(elevation),Math.cos(orbit)*span);look=V(Math.sin(orbit)*offset,0,Math.cos(orbit)*offset);eye.add(pan);look.add(pan)
}else{
const a=preview?.p?{...active,...preview.p,s:active.s}:active
const aiming=mode==='aim',opponent=!aiming&&(report?.action==='近战'?report.vs:engaged(active)[0])
eye=V();look=V()
if(aiming){
 const s=Math.sin(yaw),c=Math.cos(yaw),r=widthOf(a),offset=r+.17,len=1.58+r*.76
 eye.copy(pos(a,visualHeight(a)+.15)).add(V(-s*len+c*offset,0,c*len+s*offset))
 chooseEye(eye,look,a,focus,walls,troops)
}else if(opponent){
 const view=frameOptions(a,opponent,walls,troops,cam.aspect,'cc')[0]
 if(view){eye.copy(view.eye);look.copy(view.look)}
 else{look.copy(mark(a));eye.copy(look).add(V(.05,4.75,.2));guardCamera(eye,look,[a,opponent],walls,troops)}
}else if(travelEye(eye,look,a,yaw,walls,troops,start))start=true
// A conventional lerp could move through the wall between two good views.
if(!start){
 const between=cam.position.clone().lerp(eye,1-Math.exp(-dt*9))
 if(!freeCamera(between,walls)||!aiming&&!clearLens(between,[a],walls,troops))start=true
}

}
let blend=start?1:1-Math.exp(-dt*9);start=false
cam.position.lerp(eye,blend);cam.near=cam.position.y>18?.85:.08;cameraAt.lerp(look,blend);cam.lookAt(cameraAt);cam.fov=T.MathUtils.lerp(cam.fov,mode==='aim'?Math.max(17,31-dist(preview.p,focus)*.46):mode==='map'?43:58,blend);cam.updateProjectionMatrix();cam.updateMatrixWorld()
if(anchor&&mode==='map'){
 const under=groundAt(anchor.x,anchor.y)
 if(under)translateMap(anchor.point.clone().sub(under))
 if(cam.position.distanceToSquared(eye)<.00001)anchor=null
}else anchor=null
circle.scale.setScalar((widthOf(active)+.22)/.72);circle.position.copy(pos(preview?.p||active,.125));circle.visible=ready(active)&&!active.hidden&&!active.offTable;overlays.tick(clock);beacon.visible=mode!=="aim";beacon.rotation.y=clock;beacon.position.y=1.4+Math.sin(clock*2)*.13
for(let u of troops){
let t=u.slide?Math.max(0,1-(clock-u.slide.start)/u.slide.duration):0
let visual=preview&&u===active?preview.p:t?{z:u.z,x:u.x+(u.slide.x-u.x)*t,y:u.y+(u.slide.y-u.y)*t}:u
let fallen=u.prone&&ready(u)?1:!ready(u)&&u.fall!=null?Math.min(1,Math.max(0,(clock-u.fall-.47)/.58)):0
u.root.rotation.order='YXZ';u.root.rotation.x=fallen*1.52+(u.wall?-.22:0)
let floor=dist(visual,center)<2.82?.09:0;u.root.position.copy(pos(visual,floor+BASE));u.base.position.copy(pos(visual,floor));if(advanced)seatBase(u.base,visual===u?u:{...visual,s:u.s},walls,u.root);if(fallen){
 u.root.position.y+=fallen*.14
 adjustFall(u.root,{s:u.s,heading:u.root.rotation.y,fall:fallen})
}
u.base.visible=present(u)||u.fall!=null&&fallen<1;u.root.visible=u.base.visible&&!(u===active&&mode!=='map'&&cam.position.distanceTo(pos(visual,visualHeight(u)*.85))<widthOf(u)+.52)
if(u.hidden)u.base.visible=u.root.visible=false
else if(u.camo)u.root.visible=false
let displayed=u.custom

if(displayed){displayed.position.copy(u.root.position);displayed.rotation.copy(u.root.rotation);displayed.visible=u.root.visible;u.root.visible=false}
u.body.rotation.x=0;let walk=t?Math.sin(t*10)*.38:u.until>clock?Math.sin(u.walk)*.54:0;if(u.s===4)walk=0;else if(u.s===1||u.s===3)walk*=.25;u.legs[0].rotation.x=walk;u.legs[1].rotation.x=-walk;u.body.position.y=-Math.abs(walk)*.05
if(displayed?.userData.articulated){
 const [body,a,b]=displayed.children
 a.rotation.x=walk;b.rotation.x=-walk;body.position.y=u.body.position.y
}
let v=pos(visual,down(u)||u.prone?.42:bodyHeight(u)+.18).project(cam),show=!u.hidden&&present(u)&&v.z<1&&v.z>0&&Math.abs(v.x)<1&&Math.abs(v.y)<1&&(mode==='map'||(u!==active&&!blocked(preview?.p||active,u)&&(mode!=='aim'||u===focus)))
u.tag.style.display=show?'block':'none';if(show){u.tag.style.left=(v.x+1)*innerWidth/2+'px';u.tag.style.top=(1-v.y)*innerHeight/2+'px'}}
if(mode==='map'&&advanced)arrangeTags()
if(mode==='aim'&&focus&&preview&&active.primary.template){
 const k=[active.id,focus.id,preview.p.d,active.key].join('/')
 if(aimKey!==k){
  const cast=area(active,focus,preview.p,active.primary,troops,walls)
  blastOverlay.display(outline(cast.shape),cast.can?0xffce57:0xff6555)
  aimKey=k
 }
}else if(aimKey){blastOverlay.clear();aimKey=null}
if(directional)locks.tick(active,mode,!enemy&&!end&&(!report||mode==='map'),preview?.p||active,cam)
renderer.render(scene,cam)
if(!document.body.dataset.loaded)document.body.dataset.loaded='1'}
const drill=location.hash==='#drill',peek=location.hash==='#peek'
function setDrill(){
 Object.assign(troops[1],{x:0,y:21})
 Object.assign(troops[5],{x:0,y:18})
 Object.assign(troops[6],{x:3,y:21})
 Object.assign(troops[4],{x:-7,y:22})
 Object.assign(troops[7],{x:-10,y:22})
}
const training=location.hash==='#rescue'
if(training){
 active=blueTeam[5]
 const red=troops.filter(v=>v.side)
 Object.assign(active,{x:-6,y:21.4})
 Object.assign(red[5],{x:6,y:-21.4})
 function casualty(v,x,y){
  Object.assign(v,{x,y});incapacitate(v,v.max)
  if(down(v))v.fall=-3
 }
 casualty(blueTeam[0],-8.8,20.1)
 casualty(blueTeam[1],.9,20.6)
 casualty(blueTeam[4],-4.5,18.9)
 casualty(red[0],8.8,-20.1)
 orders=living(0).length
 $('rescue').textContent='标准部署'
}
$('rescue').onclick=()=>popup('<h2>'+(training?'返回标准部署':'切换至救援演练')+'？</h2><p>切换会重置本局。演练中按 H 查看上级、盗匪和海盗的救援方案。按结束回合可看泛大洋医疗骑士出动。演练使用正常随机骰。</p><button id="cancelScene">取消</button> <button class="hot" id="switchRescue">切换部署</button>')
$('modal').addEventListener('click',e=>{if(e.target.id==='switchRescue'){location.hash=training?'standard':'rescue';location.reload()}})
if(peek){setPeek(troops);$('peek').textContent='标准部署'}
if(drill){setDrill();$('drill').textContent='标准部署';$('notice').textContent='近战演练'
}
$('peek').onclick=()=>popup('<h2>切换到'+(peek?'标准部署':'探头演练')+'？</h2><p>将重置当前对局。盗匪初始在楼角后，按空格出击，按住 D 向右走约 2.5 英寸。F 瞄准，空格标记，R 折返，回车统一结算。也可以先退回再按 F 选择沿途的开火点。</p><button id="cancelScene">取消</button> <button class="hot" id="switchPeek">切换部署</button>')
$('drill').onclick=()=>popup('<h2>切换到'+(drill?'标准部署':'接敌演练')+'？</h2><p>将重置当前对局。演练中盗匪距离圣地亚哥骑士 3 英寸，选中盗匪后空格出击，按 C 近战或 F 瞄准。</p><button id="cancelScene">取消</button> <button class="hot" id="switchScene">切换部署</button>')
$('modal').addEventListener('click',e=>{if(e.target.id==='switchPeek'){location.hash=peek?'standard':'peek';location.reload()}if(e.target.id==='switchScene'){location.hash=drill?'standard':'drill';location.reload()}if(e.target.id==='cancelScene')$('modal').close()})
if(battle){
 document.body.dataset.mission='annihilation'
 document.title='东港街区 · 歼灭战 / 0.20.0 · '+teamSize+' v 10'
 
 document.querySelector('.brand strong').textContent='歼灭战 · ITS 18'
 document.querySelector('.brand small').textContent='东港街区　/　48″ × 48″'
 $('showS2').textContent='轮廓'
 $('lab').hidden=$('rescue').hidden=$('peek').hidden=$('drill').hidden=true
 for(const u of troops)orient(u,u.facing)
 if(battle.initialTeams)squads.initial(battle.initialTeams)
 medical.tokens[0]=battle.state.commandTokens[0]
 orders=pool(0)
 if(battle.cut){
  medical.tokens[1-battle.p.firstTurn]--
  if(battle.p.firstTurn===0){
   const max=blueTeam.some(v=>v.skills.some(s=>s.name==='Counterintelligence'))?1:2
   for(let j=0;j<max&&orders;j++){
    groupBank[groupBank[1]>=groupBank[2]?1:2]--;orders--
   }
  }
 }
 if(battle.p.sides[0]==='north')orbit=Math.PI
}else if(advanced){
 squads.deploy();field.deploy()
 orders=pool(0)
 if(lab)active=blueTeam[2]
}
$('lab').textContent=lab?'标准部署':'联合演练'
$('lab').onclick=()=>popup('<small class="gold">TACTICAL RANGE　/　10 × 10</small><h2>'+(lab?'返回标准部署':'切换至联合演练')+'？</h2><p>会重置当前对局。联合演练沿用双方的属性与武器。为练习特殊规则，双方 08 号临时携带烟雾手雷，红 03、05 号加挂训练迷彩，红 05 号可隐蔽部署。此设置不计入正式兵表。</p><p>选 2 按 Z 走楼梯，选 3 按 Z 攀爬。选 7 按 K 试投射器，按 V 可宣告发现 + 射击。选 1 按 J 给队员分开画路线，选 8 按 V 投烟。选 4 可配置伏击。结束回合观察红方决策。</p><button id="cancelScene">取消</button> <button class="hot" id="switchLab">切换部署</button>')
$('modal').addEventListener('click',e=>{if(e.target.id==='switchLab'){location.hash=lab?'standard':'advanced';location.reload()}})
if(advanced)manual.setMode('manual')
if(battle?.p.firstTurn===1)startAI(true)
paint();requestAnimationFrame(frame)
