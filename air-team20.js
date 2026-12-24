import {checkDrop,landing,planAir,modes} from './airborne19.js'
import {ready,asCounter,present} from './life.js'
import {templateHits} from './rules2d/engine.js'
import templates from './faq-sim/templates.json' with {type:'json'}

export function restriction(a,v,action,env){
 if(!ready(v)||!v.offTable||!v.airborneOrderAvailable||v.side!==a.side)return '无法入场'
 if(a.combatGroup!==v.combatGroup)return '不同战斗组'
 if(!!a.irregular!==!!v.irregular)return '训练类别不同'
 if(!a[action]||!v[action])return '入场技能不同'
 if(a.isolated||v.isolated||a.ftId||v.ftId)return '孤立或火力组成员'
 if(!(env.tokens>0))return '指挥令不足'
 if(!(env.regular>0))return '本组常规令不足'
 return ''
}
export function reserve(env,moves){
 return {...env,troops:env.troops.map(t=>{
  const slot=moves.find(m=>m.id===t.id&&m.p)
  return slot?{...t,...slot.p,offTable:false,hidden:false,prone:false}:t
 })}
}
export function draftAir(party,action,spots,env,roll){
 if(!party.length||party.length>4||new Set(party.map(u=>u.id)).size!==party.length||spots.length!==party.length)throw Error('空降名单无效')
 const moves=[]
 for(const [i,u] of party.entries()){
  const reason=i&&restriction(party[0],u,action,env)
  if(reason)throw Error(reason)
  const c=checkDrop(u,spots[i].p,action,reserve(env,moves))
  if(!c.can)throw Error(c.reason)
  moves.push({id:u.id,p:c.p})
 }
 // No die is visible until all destinations are fixed.
 return party.map((u,i)=>({...landing(u,moves[i].p,action,env,roll),facing:spots[i].facing}))
}
export function groupEffects(party,moves,env){
 const all=reserve(env,moves).troops
 return moves.map((j,i)=>{
  if(j.fallbackPending||j.error||j.id!==party[i].id)throw Error('未完成落点选择')
  if(!party[i].combatJumpExplosion||party[i].combatJumpExplosionUsed||!j.die)return j
  const shape={kind:'circle',origin:j.p,r:templates.circle.diameter/2}
  const blocked=all.filter(t=>present(t)&&!t.hidden&&t.id!==j.id&&templateHits(shape,asCounter(t),env.walls))
  const cancelled=blocked.some(t=>t.side===party[i].side||t.side===-1)
  return {...j,cancelled,hits:cancelled?[]:blocked.map(t=>t.id)}
 })
}
export function aiDrop(a,env,blocked,roll){
 const options=modes(a).map(action=>({action,party:[a,...env.troops.filter(v=>v!==a&&!restriction(a,v,action,env)).slice(0,3)]})).sort((x,y)=>y.party.length-x.party.length)
 const group=options[0],moves=[]
 if(!group)return []
 for(const u of group.party){
  const pilot=group.party.length===1?u:{...u,combatJump:group.action==='combatJump',parachutist:group.action==='parachutist'}
  const j=planAir(pilot,reserve(env,moves),blocked,roll)
  if(!j)break
  moves.push(j)
 }
 return groupEffects(group.party,moves,env)
}
