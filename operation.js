import * as pre from './faq-sim/pregame.js'
import {pointRect} from './legacy.js'
import {widthOf,bodyHeight,reach} from './scale.js'
import {ready} from './life.js'
import {opponent} from './army17.js'
import {rollD20} from './d20.js'
export let mission=null
export function installMatch(m){mission=m}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const clearFloor=(u,p,walls)=>{
 const r=widthOf(u),z=p.z||0
 if(!Number.isFinite(p.x+p.y+z)||z<0)return '坐标无效'
 if(Math.max(Math.abs(p.x),Math.abs(p.y))+r>24+.000001)return '底座超出桌边'
 if(Math.hypot(p.x,p.y)<.64+r)return '中柱占用'
 let support=!z
 for(const w of walls){
  if(w.height>z+.0001&&pointRect(p,w)<r-.00001)return '底座与建筑重叠'
  if(Math.abs(w.height-z)<.0001){
   const dx=p.x-w.cx,dy=p.y-w.cy
   if(Math.abs(dx*w.cs-dy*w.sn)+r<=w.w/2+.0001&&Math.abs(dx*w.sn+dy*w.cs)+r<=w.h/2+.0001)support=true
  }
 }
 if(!support)return '顶面不能容纳整个底座'
 if(walls.stairs?.some(s=>s.parts.some(w=>w.height>z+.001&&pointRect(p,w)<r-.001)))return '请避开楼梯边缘'
 return ''
}
export function placementError(u,p,s,walls){
 const r=widthOf(u),invalid=clearFloor(u,p,walls)
 if(invalid)return invalid
 if(u.infiltrationFailed&&Math.abs(p.y-(u.deploymentSide==='south'?1:-1)*(24-r))>.001)return '潜入失败，底座须接触己方桌边'
 if(!pre.inDeployment(u,{y:p.y+24},{attemptInfiltration:!!u.infiltrationAttempt}))return '整个底座必须在允许的部署区内'
 const h=u.prone?3/25.4:bodyHeight(u)
 if(s.units.some(v=>v!==u&&!v.offTable&&!v.deploymentPending&&v.placed&&!v.hidden&&!u.hidden&&Math.min(p.z+h,v.z+(v.prone?3/25.4:bodyHeight(v)))>Math.max(p.z,v.z)+.0001&&distance(p,v)<reach(u,v)+.0001))return '该位置已有其他单位'
 return ''
}
const homes=[[-11,12.6],[-1.1,13],[4,12.6],[18,15.1],[-16,14],[-5,13],[-10,17],[-4,17],[13.65,16],[21.5,12.9]]
export function stageArmy(list,walls,roller=rollD20){
 const units=[...list.units.map(v=>({...v})),...(list.red||opponent()).map(v=>({...v}))]
 for(const [id,u] of units.entries())Object.assign(u,{id,team:u.side,hp:u.max,z:0,x:0,y:0,placed:false,prone:false,camo:!!u.traits.camo,offTable:!!(u.parachutist||u.combatJump)&&!u.lieutenant})
 const state={units,list,commandTokens:[4,4]}
 pre.initialize(state,{requireImported:false})
 const p=state.pregame
 function roll(){
  let r=pre.rollInitiative(state,roller(2))
  if(r.winner===1)keep('initiative')
  return r
 }
 function keep(right){
  pre.chooseRight(state,p.winner,right)
  if(p.initiativeOwner===1)pre.chooseInitiative(state,1,1)
  else pre.chooseDeployment(state,1,{firstDeployment:0,side:'north'})
 }
 const editable=()=>units.filter(u=>pre.editable(state,u))
 function auto(u){
  if(!pre.editable(state,u))throw Error('此模型已确定部署')
  const sign=u.deploymentSide==='south'?1:-1
  if(u.offTable){
   Object.assign(u,{x:0,y:sign*27,z:0,placed:false,hidden:false,prone:false,camo:false,infiltrationAttempt:false,facing:-90*sign})
   return true
  }
  const [x,y]=homes[u.slot%10],start={x:x*sign,y:(u.slot>=10?20.4:y)*sign,z:0}
  const put=a=>{
   if(placementError(u,a,state,walls))return false
   Object.assign(u,a,{placed:true,facing:-90*sign});return true
  }
  if(u.infiltrationFailed){
   for(let i=0;i<92;i++)if(put({x:-22.75+i*.5,y:sign*(24-widthOf(u)),z:0}))return true
  }
  if(u.forwardDeployment&&!u.infiltrationFailed){
   const front=12-u.forwardDeployment+widthOf(u)+.14
   for(let back=0;back<u.forwardDeployment;back+=.55)for(const offset of [0,1.5,-1.5,3,-3,4.5,-4.5]){
    if(put({x:start.x+offset,y:sign*(front+back),z:0}))return true
   }
  }
  if(put(start))return true
  for(let i=1;i<42;i++)for(let j=0;j<32;j++){
   const t=Math.PI*2*j/32
   if(put({x:start.x+Math.cos(t)*.4*i,y:start.y+Math.sin(t)*.4*i,z:0}))return true
  }
  throw Error(u.name+' 没有可用默认位置')
 }
 function standby(u,enabled){
  if(!pre.editable(state,u)||!(u.parachutist||u.combatJump))throw Error('该单位不能选择空降待命')
  u.offTable=!!enabled
  u.camo=!enabled&&!!u.traits.camo
  auto(u)
 }
 function populate(){
  for(const v of editable())if(!v.placed||placementError(v,v,state,walls))auto(v)
 }
 function begin({first=0,deploy=1,side='south'}={}){
  if(p.initiativeOwner===0)pre.chooseInitiative(state,0,first)
  else pre.chooseDeployment(state,0,{firstDeployment:deploy,side})
  pre.beginDeployment(state)
  populate()
 }
 function reserve(ids){
  if(ids.some(id=>units[id]?.infiltrationResolved))throw Error('已做潜入检定的单位不能转入保留')
  pre.setReserves(state,0,ids)
  populate()
 }
 function place(u,x,y,z=0){
  if(!pre.editable(state,u))throw Error('此模型已固定')
  if(u.offTable)throw Error('请先选择常规部署')
  const spot={x,y,z},e=placementError(u,spot,state,walls)
  if(e)throw Error(e)
  Object.assign(u,spot,{placed:true})
 }
 function commit(){
  const moving=editable()
  for(const u of moving){
   if(u.offTable){
    if(!u.parachutist&&!u.combatJump)throw Error('单位不具备空降技能')
    continue
   }
   if(!u.placed)throw Error('请先放置 '+u.name)
   const err=placementError(u,u,state,walls)
   if(err)throw Error(u.name+' · '+err)
  }
  const results=[]
  for(const u of moving){
   if(u.offTable||!u.infiltrationAttempt||u.infiltrationResolved||!pre.needsInfiltrationRoll(u,{y:u.y+24}))continue
   const r=pre.resolveInfiltration(u,roller(1)[0])
   u.deploymentLocked=false
   results.push(u.name+' 潜入 '+r.die+' / '+r.sv+(r.success?' 成功':' 失败，返回部署区'))
   if(!r.success){
    u.camo=u.hidden=u.prone=false
    auto(u)
   }
  }
  for(const u of moving)if(u.hidden)u.hiddenRecord=Object.freeze({x:u.x,y:u.y,z:u.z,facing:u.facing,prone:u.prone})
  pre.finishDeploymentStep(state)
  if(p.stage==='deploy')populate()
  return results
 }
 return {state,p,list,units,editable,standby,side:()=>pre.deploymentTeam(state),limit:()=>pre.reserveLimit(state,0),reserve,begin,keep,roll,place,auto,commit}
}
export const tier=n=>n>250?4:n>=151?3:n>=75?1:0
export function standings(troops,final=false){
 const data=[0,1].map(side=>{
  const all=troops.filter(u=>(u.originalSide??u.side)===side&&!u.peripheral)
  const lost=u=>u.sepsitorized||!ready(u)||final&&(u.hidden||u.offTable)
  const sum=us=>us.reduce((n,u)=>n+u.points,0)
  return {lost:sum(all.filter(lost)),saved:sum(all.filter(u=>!lost(u)&&!u.hidden&&!u.offTable)),lt:all.some(u=>(u.lieutenant||u.formerLT)&&lost(u))}
 })
 return data.map(({saved},t)=>{
  const {lost:kills,lt}=data[1-t]
  return {kills,saved,lt,score:tier(kills)+tier(saved)+(lt?2:0)}
 })
}
export function reservesForTurn(units){
 const groups=[0,0,0]
 const lostLT=leaderMissing(units)
 for(const u of units){
  if(u.sepsitorized){u.privateOrder=false;u.extra=u.personal=u.tacticalLeft=0;continue}
  if(u.offTable){
   u.airborneOrderAvailable=ready(u)&&!!(u.combatJump||u.parachutist)
   u.privateOrder=u.airborneOrderAvailable
   u.personal=Number(u.privateOrder)
   u.extra=u.tacticalLeft=0
   continue
  }
  const solo=u.irregular||u.hidden||u.isolated||(lostLT&&!u.skills.some(x=>x.name==='Veteran'))
  u.personal=ready(u)?Number(!!solo):0
  u.tacticalLeft=ready(u)&&!u.isolated&&!u.hidden?(u.tactical||0):0
  u.extra=ready(u)&&!u.isolated&&!u.hidden?(u.tactical||0)+(!lostLT&&u.lieutenant?(u.ltOrders||1):0):0
  u.privateOrder=!!(u.personal+u.extra)
  if(ready(u)&&!solo)groups[u.combatGroup||1]++
 }
 return groups
}

export const leaderMissing=team=>!team.some(u=>u.lieutenant&&ready(u)&&!u.isolated&&!u.hidden&&!u.offTable)
export const successors=team=>team.filter(u=>ready(u)&&!u.sepsitorized&&u.type!=='REM'&&!u.irregular&&!u.hidden&&!u.offTable&&!u.isolated).sort((a,b)=>b.wip-a.wip||b.hp-a.hp||a.id-b.id)
export function appoint(team,chosen){
 const candidates=successors(team)
 const u=candidates.includes(chosen)?chosen:candidates[0]
 if(!u)return
 for(const v of team)if(v.lieutenant){
  v.formerLT=true;v.lieutenant=false;v.traits.lt=false;v.ltOrders=0;v.strategos=0
 }
 u.lieutenant=true;u.traits.lt=true;u.ltOrders=1
 return u
}

// Keep Tactical Awareness and Lieutenant Orders distinct even on the same model.
// When a team can move together, reserve its leader's personal order for solo use.
export function orderSource(u,bank){
 if(u.offTable)return null
 const regular=!u.isolated&&!u.hidden&&bank[u.combatGroup||1]>0
 if(u.tacticalLeft>0)return 'tactical'
 if(u.ftId&&regular)return 'regular'
 if(u.personal>0)return 'personal'
 if(u.extra>0)return 'lieutenant'
 return regular?'regular':null
}
export function payOrder(u,bank,source){
 if(source==='regular')bank[u.combatGroup||1]--
 else if(source==='personal')u.personal--
 else if(source==='tactical'){u.tacticalLeft--;u.extra--}
 else if(source==='lieutenant')u.extra--
 else throw Error('没有可用命令')
 u.privateOrder=!!(u.personal+u.extra)
}
export function leavesOnSpend(u,source){
 return !!u.ftId&&(source==='personal'||source==='lieutenant'&&!u.skills?.some(s=>s.name==='NCO'))
}
