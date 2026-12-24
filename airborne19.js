import * as AIR from './faq-sim/airborne.js'
import {passed} from './faq-sim/support-actions.js'
import {templateHits} from './rules2d/engine.js'
import {clearFloor,distance} from './operation.js'
import {pointRect} from './legacy.js'
import {widthOf} from './scale.js'
import {asCounter,present,ready} from './life.js'

export const jumpPH=u=>(u.combatJumpPH??u.ph)+(u.combatJumpMod||0)
export const modes=u=>Object.keys(AIR.LABELS).filter(k=>u[k])
const world=p=>({...p,x:p.x+24,y:p.y+24})
export function snap(u,p){
 const m=24-widthOf(u)-1e-7
 const clamp=t=>Math.min(m,Math.max(-m,t))
 return Math.abs(p.x)>Math.abs(p.y)?{x:Math.sign(p.x)*m,y:clamp(p.y)}:{y:(Math.sign(p.y)||1)*m,x:clamp(p.x)}
}
export const visibleUnits=troops=>troops.filter(t=>present(t)&&!t.hidden&&!t.deploymentPending)
export function checkDrop(u,point,action,{troops,walls,nodes=[]},failed=false){
 const p=failed||action==='parachutist'?snap(u,point):{x:point.x,y:point.y}
 p.z=Math.max(0,...walls.filter(t=>pointRect(p,t)<.00001).map(t=>t.height))
 let reason=clearFloor(u,p,walls)
 if(reason)return {p,can:false,reason}
 const translated=world(p),units=visibleUnits(troops).map(t=>world(asCounter(t)))
 // clearFloor checked the exact rotated roof. Project the supported footprint
 // into the axis-aligned rules engine, which also validates contacts and zones.
 const r=widthOf(u)
 const terrain=p.z?[{x:translated.x-r,y:translated.y-r,w:2*r,h:2*r,height:p.z}]:[]
 terrain.zones=(walls.zones||[]).map(world)
 const objectives=nodes.map(n=>world({...n,r:n.r??.5}))
 const {can,reason:issue}=AIR.validateLanding({...u,...asCounter(u)},translated,action,{units,terrain,objectives,failed})
 return {p,can,reason:issue}
}
export function landing(u,spot,action,env,roll,prior=null){
 if(prior&&(!prior.fallbackPending||prior.id!==u.id||action!=='combatJump'))throw Error('无效的回退记录')
 const check=checkDrop(u,spot,action,env,!!prior)
 if(!check.can)return {error:check.reason}
 const sv=jumpPH(u),die=action==='combatJump'?prior?.die??roll(1)[0]:null
 const success=die===null||passed(die,sv)
 if(!success&&!prior)return {id:u.id,die,sv,fallbackPending:true}
 const p=check.p,label=AIR.LABELS[action]+(!success?' · 回退':u.combatJumpExplosion&&die?' · 爆破':'')
 const result={id:u.id,action,label,p,die,sv,success}
 if(u.combatJumpExplosion&&die&&!u.combatJumpExplosionUsed){
  const shape={kind:'circle',origin:p,r:4.6833/2}
  const hit=visibleUnits(env.troops).filter(t=>t!==u&&templateHits(shape,asCounter(t),env.walls))
  result.cancelled=hit.some(t=>t.side===u.side||t.side===-1)
  result.hits=result.cancelled?[]:hit.map(t=>t.id)
 }
 return result
}
export function enterTable(u,result){
 if(!u.offTable||result.id!==u.id||!result.p||result.error||result.fallbackPending)throw Error('尚无合法落点或本次已入场')
 Object.assign(u,result.p,{offTable:false,placed:true,airborneOrderAvailable:false,privateOrder:false,personal:0,hidden:false,prone:false,camo:false,wall:null})
 if(result.hits)u.combatJumpExplosionUsed=true
}
export function planAir(u,env,blocked,roll){
 const units=visibleUnits(env.troops),foes=units.filter(t=>t.side!==u.side&&ready(t)&&!t.camo)
 const sign=u.deploymentSide==='south'?1:-1
 const fallback=[]
 for(let i=0;i<=90;i++)fallback.push({x:-22.5+i*.5,y:24*sign})
 const visit=(action,point,prior)=>{
  const {can,p}=checkDrop(u,point,action,env,!!prior)
  if(!can)return null
  const model={...u,...p,hidden:false,offTable:false}
  let target=null,d=Infinity,risk=0
  for(const v of foes){
   const range=distance(v,p)
   if(range<d){d=range;target=v}
   if(!blocked(v,model))risk++
  }
  const blast=u.combatJumpExplosion&&action==='combatJump'&&d<2.7&&!units.some(v=>v.side===u.side&&distance(v,p)<3.6)
  const cost=risk*7+Math.abs((target?d:Math.hypot(p.x,p.y))-7)+(action==='combatJump'&&!prior?(20-jumpPH(u))*.6:0)-(blast?14:0)
  return {action,p,cost,facing:target?Math.atan2(target.y-p.y,target.x-p.x)*180/Math.PI:-90*sign}
 }
 let best
 const consider=(a,p,f)=>{const t=visit(a,p,f);if(t&&(!best||t.cost<best.cost))best=t}
 if(u.parachutist)for(let i=-10;i<=20;i+=3)for(const x of [-24,24])consider('parachutist',{x,y:i*sign})
 if(u.combatJump)for(const v of (foes.length?foes.slice(0,5):[{x:0,y:0}]))for(const d of (u.combatJumpExplosion?[2,7]:[6,9]))for(let i=0;i<6;i++)consider('combatJump',{x:v.x+Math.cos(i*Math.PI/3)*d,y:v.y+Math.sin(i*Math.PI/3)*d})
 if(!best)for(const p of fallback)consider(modes(u)[0],p)
 if(!best)return null
 let res=landing(u,best.p,best.action,env,roll)
 if(res.fallbackPending){
  best=null
  for(const p of fallback)consider('combatJump',p,res)
  if(!best)return null
  res=landing(u,best.p,'combatJump',env,roll,res)
 }
 return res.error?null:{...res,facing:best.facing}
}
