import {reactiveBurst} from './combat.js'
import {inZone} from './rules2d/hacking.js'
import {assist,shield} from './supply17.js'
import {reach} from './scale.js'
import {chooseDodge,dodgeRoute} from './dodge-route.js'
import {crossfire,stray,canFinish} from './contact-actions.js'
import {alertable,lookOutDodge,movingOnly,lanes as interceptLanes} from './manual-options.js'
import {allocation} from './burst.js'
import {clearFire,canHold,canCross,sentry} from './watch-orders.js'
import {orient,bearing} from './vision.js'
import {dist3} from './rules2d/engine.js'
import {treatmentNames} from './medical.js'
import {ready,incapacitate,lossLabel} from './life.js'
import {ccScore,dodgeScore,enemyMod,closeSave,skillDice} from './combat.js'
// One path and one declaration per observer per order. No randomness in policy.
import {outline} from './blast-view.js'
import {area,autoWeapon,resolveWeapon,description} from './weapons20.js'
export function reactions({troops=[],walls=[],vertical,geometry,inArc,watch,living,dist,calc,blocked,can,R,cover,angle,resolveDice,critical,armorSave,WEAPONS,log,roll,now,observe,medical,advanced,directional=advanced,field,cyber,squads}){
 const at=u=>({s:u.s??2,x:u.x,y:u.y,z:u.z||0,...(u.prone?{prone:true}:{})})
 const contact=(u,v)=>!u.hidden&&!v.hidden&&Math.abs((u.z||0)-(v.z||0))<.03&&dist(u,v)<=reach(u,v)+.0001
 const engaged=u=>living(1-u.side).filter(v=>!v.camo&&contact(u,v))
 const role=['压制','突击','侦察','固守']
 const lookout=sentry({living,blocked,cyber,dist,R})
 const labels={supply:'补给救援',finish:'补击',lookOut:'警告',vault:'翻越',suppressive:'压制射击',cautious:'谨慎移动',...treatmentNames,pitcher:'投放中继器',destroyRepeater:'清除中继器',discoverShot:'发现 + 射击',formation:'独立编队移动',stairs:'楼梯移动',jump:'跳跃',climb:'攀爬',hack:'黑客攻击',reset:'重启',delay:'延后',camo:'重新迷彩',discover:'发现',smoke:'投烟',shot:'射击',cc:'近战',dodge:'闪避',idle:'待机',none:'无反应'}
 let landing=false
 let split,actor,records,locked,done,from,path,firstDone
 let members,tracks,startedMarker,travel,solo,formation,silent,splitFrame
 const spent=u=>advanced&&formation&&squads.spent(u)
 const unprotected=u=>advanced&&squads.noCover?.(u)||landing&&members.includes(u)||u===actor&&solo
 function begin(a,job=null,source='regular'){
 landing=!!job?.arrival
 silent=false;firstDone=false
 solo=['jump','climb'].includes(job?.kind)
 formation=job?.kind==='formation'
 travel=solo||formation||['stairs','vault','cautious'].includes(job?.kind)?job.kind:null
 startedMarker=!!a.camo
 members=advanced?squads.begin(a,solo,job,source):[a]
 if(job?.party)members=job.party
 if(advanced)for(const m of members){
   clearFire(m)
   if(travel&&!m.wall&&(!formation||squads.declared(m)!=='idle'))m.prone=false
 }
 if(directional)for(const m of members)m.moving=!!(!job||travel||job.path?.length)&&(formation?squads.declared(m)!=='idle':m===a)
 tracks=new Map(members.map(m=>[m,at(m)]))
 split=null;splitFrame=null;actor=a;records=new Map();locked=new Map();done=false;from=at(a);path=[{...from,d:0}];scan()
 }
 // The unspent start of an activation may still become a long skill.
 // Preserve the paid order and squad membership, but recalculate exposure.
 function setTravel(job){
  if(done||firstDone||path.length!==1||formation||travel)throw Error('已开始移动，不能改为整令')
  travel=job.kind;solo=travel==='jump'||travel==='climb'
  actor.moving=true;actor.prone=false;records.clear();scan()
 }
 function scan(progress=0,sample={}){
 if(done)return
 let a=actor,length=dist3(from,a),base=path.at(-1).d,n=formation&&progress?1:Math.ceil(length/.05)
 const vault=sample.vault||sample.motion==='vault',cost=sample.cost??(vault?dist(from,a):length)
 if(vault&&!travel)travel='vault'
 if(directional&&length>.000001&&!formation)a.moving=true
 const segment=[path.at(-1)]
 for(let k=1;k<=n;k++){
   const p={s:a.s??2,x:from.x+(a.x-from.x)*k/n,y:from.y+(a.y-from.y)*k/n,z:from.z+((a.z||0)-from.z)*k/n,d:base+cost*k/n,frame:path.length}
   p.prone=!!a.prone
   if(vault)p.vault=true
   if(sample.narrow)p.narrow=true
   if(sample.motion)p.motion=sample.motion
   if(sample.wall)p.wall=sample.wall
   segment.push(p);path.push(p)
 }
 if(advanced)squads.follow(a,split!==null,progress)
 for(const m of members){
  const first=tracks.get(m),steps=m===a?segment:[first]
  if(m!==a){
   let count=Math.ceil(dist3(first,m)/.05)
   for(let i=1;i<=count;i++)steps.push({x:first.x+(m.x-first.x)*i/count,y:first.y+(m.y-first.y)*i/count,z:first.z+((m.z||0)-first.z)*i/count})
  }
  tracks.set(m,at(m))
  for(let v of living(1-a.side)){
   if(v.wall||locked.has(v)&&!['shot','delay'].includes(locked.get(v).kind))continue
   if(!records.has(v))records.set(v,new Map())
   const group=records.get(v),r=group.get(m)||{seen:false,zone:false}
   for(let p of steps){
    p.s=m.s??2
    if(p.prone==null&&m.prone)p.prone=true
    if(inZone(v,p)){r.zone=true;r.near=p}
    if(advanced&&cyber.inArea?.(v,m,p)){r.network=true;r.netPoint=p}
    if(blocked(v,{...p,id:m.id})||engaged(v).some(w=>w!==m)||engaged(m).some(other=>other!==v&&contact(p,other)))continue
    r.seen=true;r.visiblePoint=p
    let t=calc(v,{...p,traits:m.traits,targeted:m.targeted,wall:m.wall,noCover:unprotected(m)})
    if(t.r!==null&&(!r.best||t.sv>=r.best.sv)){r.best=t;r.point=p}
   }
   group.set(m,r)
  }
 }
 from=at(a)
 }
 // Both players can use different points on the very same declared Move.
 function shotInfo(p,v,declaredMarker=null,risky=false){
   const a=actor
   if(a.stunned||spent(a)||!p||!ready(v)||v.hidden||v.camo&&v!==declaredMarker||a.immB||v.side===a.side||contact(p,v)||blocked({...p,id:a.id,traits:a.traits,camo:a.camo,facing:a.facing,moving:a.moving},v)||
     !risky&&engaged(v).some(t=>t!==a)||living(1-a.side).some(t=>!t.camo&&contact(p,t)))return null
   const info=calc({...p,s:a.s,key:a.key,primary:a.primary,wip:a.wip,ph:a.ph,bs:a.bs,traits:a.traits,ftLevel:a.ftLevel},v)
   if(risky&&!a.primary?.template){const risk=crossfire(a,v,engaged);if(risk){info.risk=risk;info.sv+=risk.mod}}
   return info.r===null?null:info
 }
 function lanes(risky=false){
   if(!actor||done||split!==null)return []
   return living(1-actor.side).map(v=>{
     let valid=[],best=null
     for(let p of path){
       const info=shotInfo(p,v,null,risky)
       if(!info)continue
       const o={p,info}
       valid.push(o)
       if(!best||info.sv>=best.info.sv)best=o
     }
     return {v,valid,best}
   }).filter(l=>l.best).sort((l,r)=>dist(actor,l.v)-dist(actor,r.v))
 }
 function sight(v,a,action,target){
 let r={...records.get(v)?.get(a)}
 if(a!==actor)return r
 if(directional&&target===v&&action==='shot'&&v.traits.sixth){
  for(const p of path){
   if(geometry(v,{...p,id:actor.id}))continue
   const info=calc(v,{...p,traits:actor.traits,targeted:actor.targeted,noCover:unprotected(a)})
   if(info.r!==null&&(!r.best||info.sv>r.best.sv))r={...r,seen:true,point:p,best:info,sixth:true}
  }
 }
 if(advanced&&action==='shot'&&target===v&&field.zones?.length&&!v.traits.msv){
   for(const p of path){
    if(!(v.traits.sixth||inArc(v,p))||!field.obscured(v,p)||geometry({...v,msv:2},{...p,id:a.id}))continue
    const t=calc(v,{...p,traits:a.traits,targeted:a.targeted,noCover:unprotected(a)})
    t.sv-=v.traits.sixth?0:6
    if(t.r!==null&&(!r.best||t.sv>r.best.sv))r={...r,seen:true,best:t,point:p,returnFire:true}
   }
 }
 return r
 }
 // A declaration and a second Move are separate events. Until the latter
 // there is still a legal shot anywhere on the first declared route.
 function released(v,action){
  const row=locked.get(v)
  return row?.kind==='delay'&&row.prey===actor&&(!actor.camo||!movingOnly(action)||engaged(actor).length>0)
 }
 function choose(v,action='idle',target=null){
 if(silent||action==='cautious'&&v.hidden)return {v,prey:actor,kind:'none',sv:0,why:'谨慎移动',info:{},point:at(actor)}
 if(locked.has(v)&&!released(v,action)){
  return {...locked.get(v)}
 }
 const by=records.get(v)
 const rank=m=>{
  const r=by?.get(m)
  return contact(v,m)?100:r?.best?r.best.sv+(m===actor?1:0):r?.seen?0:r?.network?-5:r?.zone?-10:-100
 }
 const a=members.length===1||target===v&&(action==='hack'||v.traits.sixth&&action==='shot')?actor:members.reduce((x,y)=>rank(y)>rank(x)?y:x)
 const r=sight(v,a,action,target),cc=contact(v,a)
 const option=(kind,sv,why,info={},point=at(a))=>({v,prey:a,kind,sv,why,info,point})
 const dodge=dodgeScore(v)
 if(advanced){
  const ignore=why=>option('none',0,why)
  if(v.wall||!(r.seen||r.zone||r.network||cc||action==='hack'&&v===target))return ignore('无反应条件')
  if(v.hidden&&(!r.seen||!field.appearance(v)))return ignore('保持隐蔽')
  if(!landing&&a.traits.stealth&&!r.seen&&!cc&&['idle','stairs','formation','vault','cautious'].includes(action)&&!v.traits.sixth&&!v.traits.instinct&&!a.targeted)return ignore('潜行')
  if(a.camo&&!cc&&['idle','stairs','formation','vault','cautious'].includes(action)){
   if(!r.seen)return ignore('迷彩标记')
   if(v.holdAmbush&&(v.hidden||v.camo))return ignore('保留伏击')
   if(v.hidden||v.camo)return option('delay',0,'等待标记揭露')
   const p=r.point||r.visiblePoint,info=field.discover(v,a,v,p)
   return info?option('discover',info.sv,'发现迷彩标记',info,p):option('delay',0,'等待标记揭露')
  }
  if(v.camo&&!cc&&action==='probe'&&(v.holdAmbush||!r.best||r.best.sv<10))return ignore('保持迷彩，等待发现检定')
  if((v.hidden||v.camo)&&target!==v&&!cc&&(!r.best||r.best.sv<10||v.holdAmbush))return ignore('保留伏击')
  if(v.stunned)return r.seen||r.zone||cc?option('dodge',dodge-(!r.seen&&!cc?3:0),'眩晕 · 闪避'):ignore('眩晕')
  const counter=cyber.defense(v,a,{...r,point:r.near||r.point},target===v&&action==='hack')
  if(counter)return {...counter,prey:a}
  if(r.network&&!r.seen&&!r.zone&&!cc)return ignore('仅在黑客区域内')
  if(v.immB)return ignore('束缚 B')
  if(v.smoke&&r.seen&&!cc&&(!a.traits.msv||v.screen?.startsWith('eclipse'))&&(action==='shot'&&v===target||
    action==='idle'&&!firstDone&&v.hp<=1&&r.best?.sv<v.ph)){
   const job=field.smoke(v,v,true)
   if(job&&field.screens(job,a,v)&&(!r.best||v.hp<=1||job.info.sv>r.best.sv))return {...option('smoke',job.info.sv,'投烟自保',job.info,job.point),job}
  }
 }
 if(v.immA)return cc||r.seen||r.zone?option('dodge',dodge-(r.seen||cc?0:3),r.seen||cc?'束缚 A · 闪避 −6':'束缚 A · 闪避 −6 · 无视线 −3'):option('none',0,'控制区外')
 if(cc)return ccScore(v)<ccScore(a)-2?option('dodge',dodge,'近战劣势 · 脱离'):option('cc',ccScore(v),'接触迎击')
 if(engaged(v).length&&!(v.traits.sixth&&target===v&&action==='shot'))return option('none',0,'已被牵制')
 if(engaged(a).length&&!r.best&&!r.zone)return option('none',0,'目标已接敌')
 if(!r.seen&&!r.zone)return option('none',0,'无视线 · 控制区外')
 if(!r.seen)return directional&&v.traits.sixth?option('dodge',dodge,'第六感 · 闪避'):option('dodge',dodge-3,'控制区 · 无视线 −3')
 if(!r.best)return option('dodge',dodge,'超出射程')
 if(v.hp<v.max&&r.best.sv<v.ph+2&&!cover(r.point,v))return option('dodge',dodge,'负伤 · 寻找掩护')
 if(v.i===2&&(!cover(r.point,v)||r.best.sv<=v.ph))return option('dodge',dodge,'侦察 · 转移阵位')
 if(v.i===1&&dist(r.point,v)<4&&v.cc>=a.cc)return option('dodge',dodge,'突击 · 逼近接敌')
 if(r.best.sv<v.ph-[6,3,1,4][v.i])return option('dodge',dodge,'射击劣势')
 return option('shot',r.best.sv,(r.sixth?'第六感 · 回击':r.returnFire?'穿烟还击'+(v.traits.sixth?'':' −6'):blocked(v,a)?'沿途射界':role[v.i]+' · '+v.gun),r.best,r.point)
 }
 function prepareWeapons(){
  if(!actor||actor.side||!advanced)return
  for(const [v,group] of records){
   if(!v.ranged||locked.has(v)||!v.side||v.suppressive)continue
   const candidate=[...group].filter(([,rec])=>rec.seen).sort((a,b)=>(b[1].best?.sv||0)-(a[1].best?.sv||0))[0]
   if(!candidate)continue
   const [prey,r]=candidate,old=v.key
   autoWeapon(v,{...prey,...(r.point||r.visiblePoint),noCover:unprotected(prey)},v,calc,troops,walls,true)
   if(v.key!==old)refreshWeapon(v)
  }
 }
 const victim=(v,target,job)=>job?.blast?.hits.includes(v.id)||job?.bursts?.some(part=>part.target===v)?v:target
 const list=(action,target,job)=>living(1-actor.side).map(v=>choose(v,action,victim(v,target,job)))
 function refreshWeapon(v){
  if(done||locked.has(v))return
  for(const [prey,r] of records.get(v)||[]){
   const route=prey===actor?path:squads.paths()[prey.id]||[prey]
   r.best=r.point=null
   for(const p of route){
    if(blocked(v,{...p,id:prey.id}))continue
    const info=calc(v,{...p,traits:prey.traits,targeted:prey.targeted,wall:prey.wall,noCover:unprotected(prey)})
    if(info.r!==null&&(!r.best||r.best.sv<=info.sv)){r.best=info;r.point=p}
   }
  }
 }
 function choices(kind,target,origin,job){
  scan()
  const action=kind==='discoverShot'?'shot':kind
  if(kind==='cautious'&&lookout.safe(actor,path[0])&&lookout.safe(actor,actor))return []
  return living(1-actor.side).flatMap(v=>{
   if(kind==='cautious'&&v.hidden)return []
   const to=victim(v,target,job)
   const auto=choose(v,action,to)
   return members.map(prey=>({v,prey,record:sight(v,prey,action,to),auto,startedMarker:startedMarker&&prey===actor,locked:released(v,action)?null:locked.get(v)}))
  })
 }
 // A declared BS Attack fixes the target and mode. Its target position
 // is selected only once the second skill and all AROs are complete.
 function shotWindows(action,target,job={},declared=null){
  const kind=action==='discoverShot'?'shot':action
  const followers=advanced?squads.paths():{}
  const windows=[]
  for(const auto of declared||list(kind,target,job)){
   const r=declared?auto:job.manual?.get(auto.v)||auto
   if(r.kind!=='shot')continue
   const {v,prey}=r,to=victim(v,target,job)
   const route=(prey===actor?path:followers[prey.id])||[prey]
   const rec=sight(v,prey,kind,to)
   const sf=!!r.info.sf,plain=!!v.suppressive&&!sf
   const points=interceptLanes({squads,blocked,geometry,field,inArc,calc},
    {actor,travel,landing,contact,engaged},v,prey,rec,route,kind==='shot'&&to===v,plain)
    .filter(e=>!!e.info.sf===sf)
   const best=points.reduce((a,b)=>!a||b.sv>a.sv||b.sv===a.sv&&(!b.info.c||a.info.c)?b:a,null)
   const boundary=splitFrame===null?null:route[splitFrame]?.d??(prey===actor?split:null)
   windows.push({r,v,prey,sf,points,best,route,boundary})
  }
  return windows
 }
 function declareFirst(picks=new Map()){
  if(done||firstDone)return
  scan()
  prepareWeapons()
  for(const auto of list()){
   const v=auto.v,choice=picks.get(v)
   // An explicit pass spends the opportunity. A unit with no legal ARO
   // (including one screened by Stealth) may still qualify later.
   if(!choice&&auto.kind==='none'&&auto.why!=='保留伏击')continue
   const r=choice?{...choice,manual:true}:auto
   locked.set(v,r)
   if(!advanced||r.kind==='none')continue
   if(v.hidden)field.appearance(v,true)
   if(r.kind!=='delay'&&v.camo){field.show(v);orient(v,bearing(v,r.prey))}
  }
  firstDone=true
 }
 function seal(){
  if(done||split!==null)return
  declareFirst()
  split=path.at(-1).d;splitFrame=path.length-1
 }
 function legalLine(u,b){
 let n=Math.ceil(dist(u,b)/.055)
 for(let j=1;j<=n;j++)if(!can(u,{x:u.x+(b.x-u.x)*j/n,y:u.y+(b.y-u.y)*j/n}))return false
 return true
 }
 function approach(u,v,max){
 if(v.hidden||v.camo||Math.abs((u.z||0)-(v.z||0))>.01)return null
 let diameter=reach(u,v),d=dist(u,v),need=d-diameter
 if(need<-.0001||need>max+.0001)return null
 let b={x:v.x+(u.x-v.x)*diameter/d,y:v.y+(u.y-v.y)*diameter/d}
 return legalLine(u,b)?b:null
 }
 function settle(action='idle',target=null,origin=null,limit=0,job={}){
 if(done||!ready(actor)||split!==null&&action!=='idle')return null
 if(!Object.hasOwn(labels,action)||['none','delay'].includes(action))return null
 if(actor.immA&&action!=='dodge'&&action!=='idle'||actor.immB&&action!=='reset')return null
 scan()
 const a=actor,muzzle=origin||path.at(-1),rescue=Object.hasOwn(treatmentNames,action)
 const aid=action==='supply'&&target&&assist(a,target)
 if(action==='supply'&&(!aid?.can||engaged(a).length))return null
 if(a.stunned&&['shot','cc','hack','suppressive','smoke','finish','pitcher','discoverShot','destroyRepeater'].includes(action))return null
 if(spent(a)&&!['formation','idle'].includes(action))return null
 if(action==='suppressive'&&(!canHold(a)||path.length!==1||engaged(a).length))return null
 if(action==='cautious'){
  if(!canCross(a)||path.at(-1).d>a.move+.0001||engaged(a).length)return null
  silent=lookout.safe(a,path[0])&&lookout.safe(a,a)
 }
 if(action==='finish'&&(!advanced||!canFinish(a,target)||!contact(a,target)||engaged(a).length))return null
 if(action==='cc'&&!engaged(a).includes(target))return null
 const combo=action==='discoverShot',marker=combo?job.marker:action==='discover'?target:null
 if(combo&&(!marker||!target||!advanced||a.moving||path.length!==1||!path.includes(muzzle)||engaged(a).length))return null
 const firing=action==='shot'||combo
 const pools=firing?allocation(a,target,job.bursts,v=>living(1-a.side).includes(v)&&shotInfo(muzzle,v,marker,!!job.risk)):new Map()
 if(firing&&(!path.includes(muzzle)||!pools))return null
 if(rescue&&(!path.includes(muzzle)||engaged(a).length||
   (action!=='medikit'&&muzzle!==path.at(-1))))return null
 const treatment=rescue&&medical.check(a,target,action,muzzle)
 if(rescue&&!treatment)return null
 if(['hack','discover'].includes(action)&&(!path.includes(muzzle)||engaged(a).length))return null
 const deviceOrder=action==='pitcher'||action==='destroyRepeater'
 const device=deviceOrder&&!engaged(a).length&&cyber.prepare(a,job,muzzle,path)
 if(deviceOrder&&!device)return null
 const hack=action==='hack'&&target&&cyber.check(a,target,job.program,muzzle,target,false,job.route)
 const discover=marker&&field.discover(a,marker,muzzle)
 if(combo&&!discover)return null
 const smoke=action==='smoke'&&job.point&&field.smoke(a,job.point,false,job.dcl?.speculative)
 if(action==='hack'&&!hack||action==='discover'&&!discover||action==='smoke'&&!smoke)return null
 if(smoke&&(engaged(a).length||smoke.dcl.speculative&&path.at(-1).d>.001))return null
 if(action==='camo'&&(!field.recamo(a)||path.at(-1).d>.001))return null
 if(advanced&&a.camo&&(!movingOnly(action)||engaged(a).length||solo))field.show(a)
 if(combo)action='shot'
 const blast=firing&&a.primary?.template?area(a,target,muzzle,a.primary,troops,walls,job.blast?.offset||0):null
 if(blast&&(!blast.can||pools.size!==1))return null
 if(blast)job={...job,blast}
 const rows=list(action,target,job)
 for(const row of rows){
   const v=row.v
   const covered=blast?.hits.includes(v.id)||job.arrivals?.some(j=>j.hits?.includes(v.id))
   if(!covered||locked.has(v)||v.immB||v.wall||v.hidden)continue
   if(row.kind==='none'||row.kind==='delay'||row.kind==='dodge'){
    const blind=!records.get(v)?.get(row.prey)?.seen&&!v.traits.sixth&&!(v.ftLevel>=5)
    Object.assign(row,{kind:'dodge',sv:dodgeScore(v)-(blind?3:0),why:'模板闪避'+(blind?' · 无视线 −3':'')})
   }
 }
 if(discover){
   // Respond to the first short skill before the second is resolved.
   // Only the reacting marker is exempt from its own Discover roll.
   const i=rows.findIndex(r=>r.v===marker)
   if(i>=0&&!locked.has(marker))rows[i]=choose(marker,'probe',marker)
 }
 if(job.manual instanceof Map)for(const [i,r] of rows.entries()){
   const choice=job.manual.get(r.v)
   if(choice&&choice.v===r.v&&members.includes(choice.prey)&&(!locked.has(r.v)||released(r.v,action)))rows[i]={...choice}
 }
 // A warning takes the spotter's one reaction. Recipients make one
 // stationary Dodge roll, including when a shooter targeted their back arc.
 if(advanced&&action==='shot'&&!blast&&!job.manual?.size){
  const exposed=rows.filter(r=>r.kind==='none'&&pools.has(r.v)&&!r.v.hidden&&!r.v.camo&&!inArc(r.v,a)&&!locked.has(r.v))
  const spotter=exposed.length&&rows.find(r=>!pools.has(r.v)&&!r.v.immA&&!r.v.immB&&!r.v.camo&&!r.v.hidden&&!locked.has(r.v)&&
    (r.kind==='dodge'||r.kind==='shot'&&r.sv<=10)&&records.get(r.v)?.get(r.prey)?.seen&&!engaged(r.v).length)
  if(spotter){
   const recipients=exposed.filter(r=>alertable(spotter.v,r.v))
   if(recipients.length)Object.assign(spotter,{kind:'lookOut',info:{},sv:0,why:'保护背向射手的队友',recipients:recipients.map(r=>r.v.id)})
  }
 }
 for(const r of rows)if(r.kind==='lookOut'){
  const accepted=[]
  for(const id of new Set(r.recipients||[])){
   const idx=rows.findIndex(t=>t.v.id===id)
   if(idx<0)continue
   const row=rows[idx]
   if(!alertable(r.v,row.v)||locked.has(row.v)&&row.lookOutSource!==r.v.id||row.kind!=='none'&&!row.lookOut)continue
   rows[idx]=lookOutDodge(row.v,r,a,target,job)
   accepted.push(row.v)
  }
  r.recipients=accepted.map(v=>v.id)
  r.why='警告 '+accepted.map(v=>v.name).join('、')
  if(!accepted.length)r.kind='none'
 }
 for(const {r,v,prey,points,best} of shotWindows(action,target,job,rows)){
  const pick=job.intercepts?.get(v)
  const chosen=pick?.prey===prey&&points[pick.index]||best
  if(!chosen){r.kind='none';r.why='射击条件不满足 · 待机';continue}
  if(v.primary?.template){
   const splash=area(v,{...prey,...chosen.point},v,v.primary,troops,walls)
   if(!splash.can){r.kind='none';r.why='模板波及友军或未覆盖目标 · 取消';continue}
   r.blast=splash
  }
  Object.assign(r,chosen)
  r.why=chosen.why+' · '+(chosen.point.d||0).toFixed(2)+'″'+(chosen.info.c?' · 掩护':'')
 }
 for(const row of rows){
  const declared=locked.get(row.v)
  row.window=!firstDone?'':declared?.kind==='delay'&&row.kind!=='delay'?'延后 → 揭露':declared?'首段':'第二段'
 }
 const duel=rows.find(r=>r.v===target)
 const teamEvents=[]
 if(advanced){
  const events=squads.react(rows)
  if(Array.isArray(events))teamEvents.push(...events)
  for(const r of rows){
   if(r.kind==='none')continue
   if(r.kind!=='shot'||!r.info?.sf)clearFire(r.v)
   if(r.v.hidden)field.appearance(r.v,true)
   if(r.kind!=='delay'&&r.v.camo){field.show(r.v);orient(r.v,bearing(r.v,r.prey))}
   if(r.kind==='discover'&&!r.prey.camo){r.kind='none';r.why='目标自行揭露 · 发现转为待机'}
  }
 }
 done=true
 const changes=new Map(),shocks=new Set(),bound=new Set(),moves=[],details=[],rolls=[],saves=[],effects=[],notes=[]
 notes.push(...teamEvents)
 if(action==='shot'&&a.primary?.props)notes.push(a.name+' · '+(a.side&&a.weaponReason||a.gun+' · '+description(a.primary))+(blast?' · 覆盖 '+blast.hits.length+' 人':''))
 for(const r of rows)if(r.kind==='shot'&&r.v.ranged)notes.push(r.v.name+' ARO · '+(r.v.side&&r.v.weaponReason||r.v.gun+' · '+description(r.v.primary)))
 if(action==='cautious')notes.push(silent?'谨慎移动成功 · 沿途不触发反应':'起点或终点暴露 · 正常结算反应')
 if(action==='suppressive')notes.push('架枪警戒 · 24″ 内压制射击 B3')
 if(pools.size>1)notes.push('分配射击 · '+[...pools.values()].map(p=>(p.target.camo?'迷彩标记':p.target.name)+' B'+p.count+(p.sd?' +'+p.sd+'SD':'')).join(' ／ '))
 let discovery
 if(discover){
   const bypass=!marker.camo
   const die=bypass?null:roll(1)[0]
   const ok=bypass||field.detect(a,marker,discover,die)
   const cancelled=combo&&pools.has(marker)&&!ok
   const cancelledB=cancelled?pools.get(marker).count:0
   discovery={id:marker.id,sv:discover.sv,die,ok,bypass,cancelled,cancelledB,combo}
   if(!bypass)rolls.push({id:a.id,to:marker.id,kind:'discover',point:at(marker),origin:{...muzzle},sv:discover.sv,values:[die],discarded:[],kept:ok?[die]:[],opposed:false,precheck:true,cancelled})
   notes.push(bypass?'标记主动反应 · 揭露后免发现检定':'发现 ['+die+'] ≤ '+discover.sv+(ok?' 成功 · 目标显形':' 失败 · 本玩家回合不能重试该标记')+(cancelled?' · 取消对标记的 '+cancelledB+' 发':combo&&target!==marker?' · 对另一目标照常射击':''))
   if(cancelled){pools.delete(marker);if(!pools.size)action='discover'}
 }
 const A=device?.info||hack||discover||smoke?.info||{sv:action==='cc'?ccScore(a):action==='reset'?cyber.resetSV(a):dodgeScore(a)}
 const physical=k=>k==='shot'||k==='cc'
 const strike=physical(action)||action==='hack'
 const aimed=r=>action==='shot'?(pools.has(r.v)||blast?.hits.includes(r.v.id)):r===duel
 const clash=r=>r.prey===a&&aimed(r)&&(physical(action)&&(physical(r.kind)||['dodge','hack'].includes(r.kind))||
  action==='hack'&&['hack','reset','shot','cc'].includes(r.kind))
 const defendPenalty=r=>enemyMod(a,action,r.v,r.kind)-(r.info?.sf&&r.kind==='shot'?3:0)
 if(action!=='shot'&&duel&&clash(duel))A.sv+=defendPenalty(duel)
 for(const r of rows){
   if(action==='shot'&&clash(r)&&pools.has(r.v)&&!a.primary.direct)pools.get(r.v).info.sv+=defendPenalty(r)
   if(clash(r)||action==='dodge'&&physical(r.kind)){
    r.sv+=enemyMod(r.v,r.kind,a,action)
    if(aimed(r)&&startedMarker&&strike&&!r.v.traits.sixth&&!r.v.traits.instinct)r.sv+=a.traits.surprise
   }
 }
 const noRoll=rescue||['supply','finish','idle','jump','climb','formation','stairs','vault','cautious','suppressive','camo','discover'].includes(action)
 const groupDefense=['dodge','reset'].includes(action)
 const outlining=outline(blast?.shape)
 function cast(u,sv,part){
  const to=part?.target||target
  const n=part?.count??(device?device.info.burst:hack?hack.burst:action==='cc'&&advanced?1+(squads.ccSupport?.(u,target)||0):1)
  if(action==='cc'&&n>1)notes.push('近战支援 · B'+n)
  const direct=action==='shot'&&!!u.primary?.direct
  const pool=direct?{values:[],discarded:[]}:skillDice(roll,u,device&&!job.speculative?'shot':action,n,sv,part?.sd)
  const row={id:u.id,kind:action,values:pool.values,discarded:pool.discarded,sv,kept:pool.values.filter(v=>v<=sv),opposed:false,
    to:to?.id??null,point:smoke?smoke.point:to?at(to):null,why:hack?.name||job.reason||''}
  if(direct)Object.assign(row,{direct:true,kept:Array(n).fill(-1),count:n})
  if(blast&&action==='shot')Object.assign(row,{affected:blast.hits,outline:outlining})
  if(hack){row.origin={...muzzle};row.program=hack.program;row.route=hack.route?.kind||hack.route?.type;row.via=hack.route?.id;row.why=hack.name+(hack.via?' · 经 '+hack.via.name:'')}
  if(device)Object.assign(row,{origin:{...muzzle},point:at(device.point),nodeId:device.nodeId})
  if(u!==a)row.follower=true
  if(action==='shot')Object.assign(row,{origin:{...muzzle},cover:part.info.c,range:part.info.d,modifier:part.info.r})
  rolls.push(row)
  return row
 }
 if(aid)effects.push(aid.commit)
 if(action==='finish')effects.push(()=>{
   target.hp=0;target.state='dead'
   return a.name+' 补击 '+target.name+' · 昏迷转阵亡，免掷攻击骰和过保'
 })
 const active=new Map()
 if(action==='shot')for(const part of pools.values())part.row=cast(a,part.info.sv,part)
 else if(!noRoll)active.set(a,cast(a,A.sv))
 if(groupDefense)for(const m of members.slice(1))if(!spent(m))active.set(m,cast(m,action==='dodge'?dodgeScore(m):cyber.resetSV(m)))
 const main=active.get(a)
 if(device&&action!=='pitcher')effects.push(()=>cyber.resolveDevice(a,device,main,roll,saves))
 let care
 if(rescue){
  care=medical.resolve(a,target,treatment,muzzle,roll,limit)
  rolls.push(...care.rolls);details.push(...care.details)
  for(const r of care.rolls)observe?.(r.id===a.id?a:target,r.kind,false,!!r.cover)
 }
 function attack(u,t,kind,hits,info,reactive,source){
 const sourceRoll=rolls.indexOf(source)
 if(kind==='hack'){
  observe?.(u,kind,reactive,false)
  if(info.via)notes.push(u.name+' 经 '+info.via.name+' · '+info.name+(info.firewall?' · 防火墙 '+info.firewall:''))
  const save=cyber.save(u,t,info,hits,roll)
  if(!save)return info.name+' 未命中'
  saves.push({...save,sourceRoll})
  if(save.effect)effects.push(()=>cyber.commit(t,save.effect))
  return info.name+' · '+t.name+' BTS ['+save.values+']≤'+save.sv+(save.loss?' 未过':' 抵抗成功')
 }
 const melee=kind==='cc',w=melee?u.ccw:u.primary
 if(w.props){
  if(w.sepsitor&&!t.characteristics.includes('Cube'))return t.name+' 无记忆立方体 · 免疫'
  if(!hits.length)return '未命中'
  const out=resolveWeapon(u,t,w,hits,info,melee,roll)
  for(const g of out.groups)saves.push({...g,sourceRoll})
  if(out.damage)changes.set(t,(changes.get(t)||0)+out.damage)
  for(const k of out.effects){
   if(k==='shock'||k==='shockViral')shocks.add(t)
   else if(k==='immA')bound.add(t)
   else if(k==='isolated'||k==='immB')effects.push(()=>cyber.commit(t,k))
   else if(k==='stunned')effects.push(()=>{t.stunned=true;clearFire(t);return t.name+' 眩晕'})
   else if(k==='sepsitor')effects.push(()=>{t.sepsitorized=true;t.originalSide=t.side;t.side=u.side;t.combatGroup=u.combatGroup;t.lieutenant=false;t.ftId=null;t.ftLevel=0;return t.name+' 心控 · 控制权转移'})
  }
  if(t.camo)effects.push(()=>{field.show(t);return t.name+' 受模板影响显形'})
  return t.name+' '+out.groups.map(g=>(g.round>1?'持续 '+g.round+' · ':'')+g.stat+' ['+g.values+']≤'+g.sv).join(' ／ ')+(out.damage?' · 损失 '+out.damage:out.effects.length?' · 状态生效':' · 挡下')
 }
 const safe=shield(t)+(melee?closeSave(u,t):armorSave(u,t,info.c)+(u.bsSaveMod||0))
 const count=w.em&&t.traits.immuneBts?1:w.count
 const extra=t.traits.immuneCrit?0:hits.filter(d=>critical(d,info.sv)).length
 const values=roll(hits.length*count+extra)
 const loss=values.filter(d=>d>safe).length
 if(values.length)saves.push({id:t.id,from:u.id,sourceRoll,sv:safe,values,loss,criticalSaves:extra,friendly:info.friendly,weapon:melee?w.name:u.gun,para:w.para})
 if(loss&&(w.shock||!melee&&u.traits.shock))shocks.add(t)
 if(advanced&&w.em&&loss&&!t.traits.immuneBts)effects.push(()=>{
  const text=[cyber.commit(t,'isolated')]
  if(['HI','TAG','REM','VH'].includes(t.type))text.push(cyber.commit(t,'immB'))
  return text.join(' · ')
 })
 if(w.stun){if(loss)effects.push(()=>{t.stunned=true;clearFire(t);return t.name+' 眩晕'})}
 else if(w.para){if(loss)bound.add(t)}
 else changes.set(t,(changes.get(t)||0)+loss)
 observe?.(u,kind,reactive,!!info.c)
 return hits.length?t.name+' 保['+values.join(' ')+']≤'+safe+(loss?' 未过'+loss+'次':' 挡下'):'未命中'
 }
 if(target)a.root.rotation.y=-angle(action==='shot'||rescue?muzzle:a,target)
 for(let r of rows){
 const {v,kind,sv,prey:t}=r
 const secondary=action==='shot'&&v!==target&&blast?.hits.includes(v.id)
 const part=secondary?pools.get(target):pools.get(v)
 const acting=action==='shot'&&t===a?part?.row:active.get(t)
 const redDirect=kind==='shot'&&!!v.primary?.direct
 const autoHit=action==='shot'&&!!part?.row.direct
 if(kind==='lookOut'){r.result=r.why+' · 原地转向检定';notes.push(v.name+' '+r.result);continue}
 if(kind==='delay'){r.result='等待揭露，未获得第二次反应';continue}
 const opposed=!redDirect&&!autoHit&&!!acting&&(clash(r)||action==='dodge'&&physical(kind)||action==='reset'&&kind==='hack'||
   smoke&&kind==='shot'&&field.screens(smoke,v,a,r.point)||kind==='smoke'&&aimed(r)&&action==='shot'&&field.screens(r.job,{...a,...muzzle},v))
 const other=redDirect||kind==='none'?{values:[],discarded:[]}:skillDice(roll,v,kind,kind==='cc'?1+(r.ccSupport||0):kind==='shot'?reactiveBurst(v,r.info.sf):1,sv)
 const bd=other.values
 const activeSv=(acting?.sv||0)+(action==='dodge'&&opposed?enemyMod(t,action,v,kind)-(r.info.sf?3:0):0)
 const result=resolveDice(opposed?acting.values:[],activeSv,bd,sv,{aCritical:!secondary})
 if(redDirect)result.b=action==='dodge'&&acting?.kept.length?[]:Array(reactiveBurst(v)).fill(-1)
 const impact=secondary?(opposed?result.a:acting.values.filter(d=>d<=activeSv)):null
 if(secondary&&opposed){r.blastAgainst=true;r.secondaryKept=impact}
 if(opposed&&!secondary){
   acting.opposed=true
   if(groupDefense||smoke){
    if(!result.a.length)acting.kept=[]
   }else acting.kept=result.a
 }
 if(kind!=='none'){
 if(action==='dodge'&&opposed)r.againstDodge=activeSv
 v.root.rotation.y=-angle(v,r.point)
 rolls.push({id:v.id,kind,sv,direct:redDirect,count:redDirect?reactiveBurst(v):undefined,affected:r.blast?.hits,outline:outline(r.blast?.shape),blastAgainst:r.blastAgainst,secondaryKept:r.secondaryKept,lookOut:r.lookOut,lookOutSource:r.lookOutSource,sf:!!r.info.sf,values:bd,discarded:other.discarded,kept:result.b,opposed,to:kind==='smoke'?null:t.id,point:kind==='shot'?{...r.point,s:t.s??2,prone:r.point.prone??!!t.prone}:{...r.point},why:r.why,route:r.info.route?.kind,via:r.info.route?.id,cover:!!r.info.c,againstDodge:r.againstDodge})
 }
 let line=''
 if(action==='shot'&&part){
  const x=part.row
  const kept=autoHit?(kind==='dodge'&&result.b.length?[]:Array(part.count).fill(-1)):impact||x.kept
  if(autoHit&&!secondary)x.kept=kept
  details.push(a.name+(job.bursts?.length>1?' → '+v.name+' B'+x.values.length:secondary?' 波及':' 射击')+(autoHit?' 自动命中':' ['+x.values.join(' ')+']≤'+x.sv)+' · '+attack(a,v,action,kept,{...part.info,secondary},false,x))
  if(part.info.risk){
   const count=new Map(),ids=part.info.risk.ids
   for(const [i] of stray(a,part).entries()){
    const requested=job.risk[v.id]?.[i]
    const id=ids.includes(requested)?requested:ids[0]
    count.set(id,(count.get(id)||0)+1)
   }
   for(const [id,n] of count){
    const ally=living(a.side).find(t=>t.id===id)
    if(!ally)continue
    const loss=attack(a,ally,'shot',Array(n).fill(-1),{sv:1,c:cover(muzzle,ally),friendly:true},false,x)
    details.push('误伤 '+ally.name+' × '+n+' · '+loss)
   }
  }
 }else if(action!=='shot'&&r===duel&&strike)details.push(a.name+' '+labels[action]+' ['+main.values.join(' ')+']≤'+A.sv+' · '+attack(a,v,action,main.kept,A,false,main))
 if(physical(kind)||kind==='hack'){
  const src=rolls.at(-1)
  line=attack(v,t,kind,result.b,{...r.info,sv},true,src)
  for(const id of r.blast?.hits||[]){
    const u=troops[id]
    if(u===t)continue
    const response=active.get(u)
    const hits=redDirect?(action==='dodge'&&response?.kept.length?[]:Array(reactiveBurst(v)).fill(-1)):
     resolveDice(response?.values||[],response?.sv||0,bd,sv,{bCritical:false}).b
    line+=' ／ 波及 '+attack(v,u,kind,hits,{...r.info,sv,secondary:true},true,src)
  }
 }else if(kind==='dodge'){
  if(result.b.length){moves.push([v,t,r]);line='成功'}else line='失败'
  observe?.(v,'dodge',true,false)
 }else if(kind==='reset'){
  observe?.(v,kind,true,false)
  if(result.b.length)effects.push(()=>cyber.clear(v))
  line=result.b.length?'重启成功':'重启失败'
 }else if(kind==='discover'){
  effects.push(()=>field.detect(v,t,r.info,bd[0])?'发现成功 · '+t.name+' 显形':'')
  line=result.b.length?'发现成功':'发现失败'
 }else if(kind==='smoke'){
  if(result.b.length)effects.push(()=>{field.place(r.job,v);return v.name+' 投烟成功'})
  line=result.b.length?'布烟':'投烟失败'
 }
 r.result=kind==='none'?r.why:redDirect?'模板自动命中 · '+line:(opposed?'对抗':'普通')+' ['+bd+']≤'+sv+' '+line
 }
 if(groupDefense)for(const [m,row] of active){
 const ok=!!row.kept.length
 observe?.(m,action,false,false)
 details.push(m.name+' '+labels[action]+' ['+row.values+']≤'+row.sv+(ok?' 成功':' 失败'))
 if(ok&&action==='reset')effects.push(()=>cyber.clear(m)||m.name+' 重启成功')
 const threat=engaged(m)[0]||rows.find(r=>r.kind!=='none'&&r.prey===m)?.v||rows.find(r=>!r.v.hidden)?.v
 if(ok&&action==='dodge')moves.push([m,threat,null])
 }
 if(device)details.push(a.name+' '+labels[action]+' ['+main.values+']≤'+A.sv)
 if(smoke)effects.push(()=>{
   if(!main.kept.length)return '投烟失败 · 未形成烟区'
   field.place(smoke,a);return '布烟成功 · 本玩家回合结束时消散'
 })
 if(action==='suppressive')a.suppressive=true
 if(action==='camo'){field.enter(a);notes.push((a.side?'敌军':a.name)+' 重新进入迷彩')}
 if(formation)for(const m of members){
   const kind=squads.declared(m),route=m===a?path:squads.paths()[m.id]||[]
   const skill=({superjump:'超级跳跃',superlong:'超级跳跃',climbplus:'强化攀爬',move:'独立移动'})[kind]||labels[kind]||'移动'
   const d=route.at(-1)?.d||0,first=route[splitFrame]?.d||0
   const distance=splitFrame==null?d.toFixed(2)+'″':first.toFixed(2)+'″ + '+Math.max(0,d-first).toFixed(2)+'″'
   const label=kind==='idle'&&d>.001?'待机 → 独立移动':kind==='move'&&d<.001?'原地':skill
   notes.push(m.name+' '+label+' '+distance+(route.some(p=>p.vault)?' · 翻越':'')+(m.wall?' · 挂墙':m.z?' · 高度 '+m.z.toFixed(2)+'″':''))
 }
 if(travel&&!formation)notes.push(labels[travel]+' · '+path.at(-1).d.toFixed(2)+'″ · 高度 '+(a.z||0).toFixed(2)+'″'+(a.wall?' · 挂墙':''))
 if(startedMarker&&!a.camo&&strike&&a.traits.surprise)notes.push('突袭 '+a.traits.surprise)
 if(blast&&action==='shot')for(const id of blast.hits){
  if(rows.some(r=>r.v.id===id))continue
  const part=pools.get(target),x=part.row
  details.push('波及 '+attack(a,troops[id],action,x.direct?Array(part.count).fill(-1):x.values.filter(d=>d<=x.sv),{...part.info,secondary:true},false,x))
 }
 for(const j of job.arrivals||(job.arrival?[job.arrival]:[])){
  notes.push(j.label+(j.die?' · PH '+j.sv+' 掷出 '+j.die:' · 免投骰')+' · 本令无局部掩体')
  if(j.cancelled)notes.push('爆破波及友军，已取消')
  for(const id of j.hits||[]){
   const v=living(1-a.side).find(t=>t.id===id)||rows.find(r=>r.v.id===id)?.v
   if(!v)continue
   if(moves.some(([t])=>t===v)){notes.push(v.name+' 闪避爆破');continue}
   const sv=8+v.arm+shield(v),values=roll(1),loss=Number(values[0]>sv)
   saves.push({id:v.id,from:j.id??a.id,sv,values,loss,criticalSaves:0,weapon:'空降爆破'})
   changes.set(v,(changes.get(v)||0)+loss)
   notes.push(v.name+' 空降爆破 ARM ['+values+']≤'+sv)
  }
 }
 const damage=care?[care.commit()]:[]
 for(const fx of effects){const text=fx();if(text)notes.push(text)}
 for(let [v,n] of changes){
   const old={hp:v.hp}
   incapacitate(v,n,shocks.has(v))
   if(n)damage.push(lossLabel(old,v))
 }
 for(const row of rolls)if(row.discarded.length)details.push((row.id===a.id?a:rows.find(x=>x.v.id===row.id).v).name+' +1SD 弃骰 '+row.discarded.join(' '))
 const dodge=new Map(),dodgePaths={}
 const env={can,vertical:advanced?vertical:null,R,living,cover,blocked,engaged,contact}
 const queue=moves.filter(([v])=>ready(v)&&!v.immB)
   .sort(([a],[b])=>Number(a.side!==actor.side)-Number(b.side!==actor.side)||a.slot-b.slot)
 let index=0
 function advance(){
  while(index<queue.length){
   const [v,t,r]=queue[index++],stationary=!!r?.lookOut
   if(v.immA){v.immA=false;damage.push(v.name+' 解除束缚 A')}
   const suggest=()=>chooseDodge(env,v,t,stationary)
   function apply(plan){
    const path=dodgeRoute(env,v,plan.goals,stationary)
    if(path.error)return path
    const {end,cost,route}=path
    if(cost>0){
     v.slide={...at(v),start:now(),duration:.57}
     Object.assign(v,at(end));dodgePaths[v.id]=route
    }
    const facing=Number.isFinite(plan.facing)?plan.facing:v.facing
    dodge.set(v,facing)
    const text=' '+cost.toFixed(2)+'″'+(engaged(v).length?' 接敌':'')
    if(r){r.result+=text;r.facing=facing;r.dodgeTo=at(v)}
    else details.push(v.name+' 闪避移动'+text)
    return null
   }
   if(!v.side&&job.interactiveDodge){
    let consumed=false
    const pendingDodge={v,threat:t,roll:rolls.find(q=>q.id===v.id&&q.kind==='dodge'),stationary,index,total:queue.length,suggest,
     commit(plan){
      if(consumed)throw Error('该次闪避已结算')
      const invalid=apply(plan)
      if(invalid)return invalid
      consumed=true
      return advance()
     }}
    return {pendingDodge,rolls,saves,rows,damage,dodgePaths,followers:advanced?squads.paths():{},actionKey:combo?'discoverShot':action,
       discovery,device:device?{point:at(device.point),id:device.nodeId}:null,medical:care?.medical,notes:notes.join(' · ')}
   }
   if(apply(suggest()))apply({goals:[],facing:v.facing})
  }
  return finalize()
 }
 return advance()
 function finalize(){
 if(device&&action==='pitcher')notes.push(cyber.resolveDevice(a,device,main,roll,saves))
 for(const v of bound)if(ready(v)){v.immA=true;damage.push(v.name+' 束缚 A')}
 const followers=advanced?squads.paths():{}
 if(members.length>1)details.push((landing?'协同空降 · ':'火力组 · ')+members.map(m=>m.name).join('、'))
 if(advanced)notes.push(...squads.finish())
 if(directional){
   const attacks=rolls.filter(r=>physical(r.kind)||r.kind==='hack')
   const units=[...living(0),...living(1)]
   for(const m of members){
    if(m.moving&&m.side===1&&!formation&&ready(m))orient(m,watch(m,living(1-m.side),geometry,target))
    m.moving=false
   }
   const awake=new Set([...members,...rows.filter(r=>r.kind!=='none'&&r.kind!=='delay').map(r=>r.v)])
   for(const u of units){
    if(u.hidden||u.wall||u.immA||u.immB)continue
    if(dodge.has(u))orient(u,dodge.get(u))
    else if(!awake.has(u)&&!u.camo){
     const incoming=attacks.find(r=>{
      const victim=units.find(t=>t.id===r.to)||rows.find(t=>t.v.id===r.to)?.v||members.find(m=>m.id===r.to)
      return victim&&victim.side===u.side&&inZone(u,victim)
     })
     const source=incoming&&(incoming.origin||units.find(t=>t.id===incoming.id))
     if(source&&!inArc(u,source)){orient(u,bearing(u,source));notes.push(u.name+' 警戒转向')}
    }
    orient(u,u.facing)
   }
 }
 if(advanced)for(const m of [...members,...rows.map(r=>r.v)])if(m.suppressive&&(!canHold(m)||engaged(m).length))clearFire(m)
 if(main&&action==='smoke')details.push(a.name+' '+labels[action]+' ['+main.values+']≤'+A.sv)
 details.push(...notes)
 for(let r of rows)if(r.kind!=='none')log((r.v.side&&r.v.camo?'迷彩标记':r.v.name)+' '+labels[r.kind]+' '+r.result)
 for(let line of details)log(line)
 const title=job.arrival?.label||(formation&&action==='idle'?(split==null?'火力组行动':'火力组双移'):combo?labels.discoverShot:hack?.name||labels[action])
 return {dodgePaths,actionKey:combo?'discoverShot':action,discovery,device:device?{point:at(device.point),id:device.nodeId}:null,medical:care?.medical,rolls,saves,damage,actor:a.name,action:title,rows,details,followers,notes:notes.join(' · '),summary:actor.name+' '+title+' · '+rows.filter(r=>r.kind!=='none').length+' 人反应'}
 }

 }
 return {begin,prepareWeapons,setTravel,scan,refreshWeapon,shotWindows,declareFirst,get landing(){return landing},get firstDone(){return firstDone},declarations:()=>[...locked.values()],seal,settle,lookout,choices,get travel(){return travel},choose,list,approach,engaged,contact,labels,role,lanes,shotInfo,get split(){return split},get path(){return path},get actor(){return actor},get done(){return done}}
}
