// Value-only previews. This module never consumes dice, reveals a counter,
// spends an order, or calls a state-changing rules function.
import {ccScore,dodgeScore} from './combat.js'
import {asCounter,ready} from './life.js'
import {dist,dist3} from './rules2d/engine.js'
import {dodgeSV} from './rules2d/skills.js'


export const at=p=>({...(p.s!=null?{s:p.s}:{}),prone:!!p.prone,x:p.x,y:p.y,z:p.z??0,...(Number.isFinite(p.d)?{d:p.d}:{})})
export const shotAt=(u,target,job)=>target===u||job?.blast?.hits.includes(u.id)||job?.bursts?.some(b=>b.target===u)
export const movingOnly=kind=>['idle','formation','stairs','vault','cautious'].includes(kind)
const physical=kind=>['shot','discoverShot','cc'].includes(kind)
export function opposed(row,kind,target,job,actor){
 if(!row||['none','delay','discover','lookOut'].includes(row.kind))return false
 if(row.kind==='shot'&&row.v.primary?.direct||['shot','discoverShot'].includes(kind)&&actor?.primary?.direct)return false
 if(kind==='dodge')return physical(row.kind)
 if(kind==='reset')return row.kind==='hack'
 if(row.prey!==actor||!shotAt(row.v,target,job))return false
 if(kind==='hack')return ['hack','reset','shot','cc'].includes(row.kind)
 if(physical(kind))return ['hack','dodge','shot','cc'].includes(row.kind)||row.kind==='smoke'&&row.screens
 return false
}

export function lookOutDodge(v,source,actor,target,job){
 const prey=shotAt(v,target,job)?actor:source.prey
 const sv=dodgeSV({...asCounter(v),dodgeBonus:v.traits.dodge},{noLof:true})

 return {v,prey,kind:'dodge',sv,point:at(prey),info:{},lookOut:true,lookOutSource:source.v.id,
  why:'警告闪避 · 原地转向'+(v.traits.sixth||v.ftLevel>=5?' · 第六感':' · PH −3'),
  stationary:true}
}
export const alertable=(source,v)=>v!==source&&v.side===source.side&&ready(v)&&!v.hidden&&!v.immB&&!v.wall&&!v.noARO

export function validateDodge(ctx,v,end){
 if(!end||![end.x,end.y,end.z??0].every(Number.isFinite))return false
 if(Math.abs((end.z??v.z??0)-(v.z||0))>.00001||dist3(v,end)>(v.evade||2)+.00001)return false
 if(dist(v,end)<1e-7)return true
 const n=Math.ceil(dist(v,end)/.04)
 for(let i=1;i<=n;i++){
  if(!ctx.can(v,{x:v.x+(end.x-v.x)*i/n,y:v.y+(end.y-v.y)*i/n,z:v.z||0}))return false
 }
 return true
}

// Preserve each actual point so the chosen fire lane includes its cover,
// firearm range, smoke modifier and current position on a follower's path.
export function lanes(ctx,aro,v,prey,record,route,targeted,plain=false){
 if(!record.best||!record.point)return []
 const points=[]
 const add=(p,info,reason)=>{
  if(info?.r===null||!Number.isFinite(info?.sv))return
  const saved=points.findIndex(o=>!!o.point.prone===!!p.prone&&dist3(o.point,p)<1e-6&&Math.abs((o.point.d||0)-(p.d||0))<1e-5)
  const sample={point:{...at(p),s:prey.s??2,prone:p.prone??!!prey.prone},info:{...info},sv:info.sv,why:reason}
  if(saved<0)points.push(sample)
  else points[saved]=sample
 }
 const label=record.returnFire?'穿烟还击':record.sixth?'第六感还击':'沿途射击'
 for(const p of route){
  const dst={...at(p),s:prey.s??2,prone:p.prone??!!prey.prone,id:prey.id,traits:prey.traits,targeted:prey.targeted,wall:prey.wall,
   noCover:!!ctx.squads?.noCover?.(prey)||aro.landing||prey===aro.actor&&['jump','climb'].includes(aro.travel)}
  if(aro.contact(v,dst)||aro.engaged(prey).some(t=>t!==v&&aro.contact(t,dst)))continue
  let smoke=false,sixth=false
  if(ctx.blocked(v,dst)){
   if(!targeted)continue
   sixth=!!(v.traits.sixth&&!ctx.geometry?.(v,dst))
   smoke=!!(ctx.field?.obscured(v,dst)&&!ctx.geometry?.({...v,msv:2},dst)&&(ctx.inArc(v,dst)||v.traits.sixth))
   if(!smoke&&!sixth)continue
  }
  const info=ctx.calc(plain?{...v,suppressive:false}:v,dst)
  if(smoke&&!v.traits.sixth)info.sv-=6
  add(p,info,smoke?'穿烟还击':sixth?'第六感还击':'沿途射击')
 }
 if((!points.length||Number.isFinite(record.point.d))&&(!plain||!record.best.sf))add(record.point,record.best,label)
 points.sort((a,b)=>(a.point.d||0)-(b.point.d||0))
 return points
}

// One selectable row per reactive unit, with independent legal targets.
// Delaying does not disclose whether or how a marker will act next.
export function manualChoices(ctx,aro,entries,kind,target,job={},second=false){
 const groups=new Map(),active=aro.actor
 const followers=ctx.squads?.paths?.()||{}
 const enabled=ctx.advanced!==false
 const committed=new Set(entries.filter(e=>e.locked).map(e=>e.v))
 const markerStart=entries.some(e=>e.startedMarker&&e.prey===active)||active.camo
 const revealed=!!markerStart&&(!movingOnly(kind)||aro.engaged(active).length>0)
 for(const e of entries){
  const {v,prey,record:r={},auto,locked}=e
  if(!ready(v)||v.side!==0||!ready(prey)||prey.hidden||v.wall||locked)continue
  const isActor=prey===active
  const marker=!!(isActor?markerStart&&!second:prey.camo)
  const cc=aro.contact(v,prey)
  const hit=isActor&&shotAt(v,target,job)
  const hackTarget=hit&&kind==='hack'
  const shotTarget=hit&&['shot','discoverShot'].includes(kind)
  const templated=job?.blast?.hits.includes(v.id)||job?.arrivals?.some(j=>j.hits?.includes(v.id))
  const basic=!!(templated||r.seen||r.zone||r.network||cc)
  if(!basic&&!hackTarget)continue
  if(v.hidden&&!ctx.field?.appearance(v))continue
  const silent=enabled&&!aro.landing&&!r.seen&&!cc&&prey.traits.stealth&&!v.traits.sixth&&!v.traits.instinct&&!prey.targeted
  if(silent&&movingOnly(kind)||marker&&!r.seen&&!cc)continue
  if(marker&&cc)continue
  if(aro.engaged(v).length&&!cc&&!(v.traits.sixth&&shotTarget)&&!hackTarget)continue
  const options=[]
  const path=(isActor?aro.path:followers[prey.id])||[prey]
  const focus=r.point||r.visiblePoint||r.near||r.netPoint||prey
  const add=(type,sv,why,point=focus,info={},extra={})=>{
   if(v.stunned&&['shot','cc','hack','smoke'].includes(type))return
   options.push({v,prey,kind:type,sv,why,point:at(point),info:{...info},...extra})
  }
  let shots=[]
  if(!v.immA&&!v.immB){
   if(marker){
    if(r.seen){
     const source=prey.camo?prey:{...prey,camo:true}
     const p=r.visiblePoint||r.point||prey,info=ctx.field?.discover(v,source,v,p)
     if(info)add('discover',info.sv,'尝试揭露标记',p,info)
     if(!aro.firstDone)add('delay',0,'等待第二技能')
    }
   }else if(cc){
    add('cc',ccScore(v),v.ccw?.name||'近战武器')
   }else if(!aro.engaged(v).length||v.traits.sixth&&shotTarget){
    if(r.seen){
     shots=lanes(ctx,aro,v,prey,r,path,shotTarget)
     const suppressive=shots.filter(s=>s.info.sf)
     if(suppressive.length)shots=[...suppressive,...lanes(ctx,aro,v,prey,r,path,shotTarget,true)]
     for(const sf of [true,false]){
      const s=shots.filter(p=>!!p.info.sf===sf).reduce((a,b)=>!a||b.sv>=a.sv?b:a,null)
      if(s)add('shot',s.sv,sf?'压制射击':s.why,s.point,s.info)
     }
    }
    if(enabled&&ctx.cyber?.capable(v)){
     const body=prey.camo?{...prey,camo:false}:prey
     const seen=new Set()
     for(const p of [r.near,r.netPoint,focus].filter(Boolean)){
      const links=[{kind:'direct'},...(ctx.cyber.possible?.(v,body,v,p)||[])]
      for(const route of links)for(const program of ['spotlight','carbonite','oblivion']){
       const key=program+'/'+(route.id||'direct')
       if(seen.has(key))continue
       const info=ctx.cyber.check(v,body,program,v,p,true,route)
       if(!info)continue
       seen.add(key)
       add('hack',info.sv,info.name+' · '+(info.via?.name||'直连'),p,info,{program})
      }
     }
    }
    if(enabled&&r.seen&&v.smoke){
     const smoke=ctx.field.smoke(v,v,true)
     if(smoke){
      const screens=!!(shotTarget&&ctx.field.screens(smoke,v,prey,focus))
      add('smoke',smoke.info.sv,screens?'遮蔽来袭射线':'在脚下布烟',focus,smoke.info,{job:smoke,screens})
     }
    }
   }
   if(enabled&&r.seen&&!cc&&!aro.engaged(v).length&&ctx.troops.some(u=>!committed.has(u)&&alertable(v,u))){
    add('lookOut',0,'警告队友',focus,{},{recipients:[],directions:{}})
   }
  }
  if(!v.immB){
   const blind=!r.seen&&!cc&&(r.zone||templated)&&!(ctx.directional!==false&&(v.traits.sixth||v.ftLevel>=5))
   const names=[v.immA?'束缚 A −6':'',blind?'无视线 −3':''].filter(Boolean)
   add('dodge',dodgeScore(v)-(blind?3:0),names.join(' · ')||'成功后可换位')
  }
  if(enabled&&!v.immA&&ctx.cyber?.canReset(v))add('reset',ctx.cyber.resetSV(v),hackTarget&&!marker?'对抗通讯攻击':'成功解除通讯状态')
  if(!options.length)continue
  add('none',0,'放弃本令反应')
  let group=groups.get(v)
  if(!group){group={v,targets:[],auto};groups.set(v,group)}
  group.targets.push({prey,record:r,path,options,shots,marker,cc,auto})
 }
 return {groups:[...groups.values()],marker:!!(markerStart&&!second),revealed}
}
