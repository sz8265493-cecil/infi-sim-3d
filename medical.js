import {widthOf,reach,bodyHeight} from './scale.js'
// Bridge the 3D scene to the 2D game's declarations, rolls and health transitions.
// Only serializable rule data crosses the boundary. Meshes never enter a roll.
import {skillDice} from './combat.js'
import * as doctor from './rules2d/support-actions.js'
import * as kit from './rules2d/extra-actions.js'
import {captureRecoveryTargets,attackContext} from './rules2d/recovery-resolution.js'
import {dist,edgeDistance,segmentRect,segmentDistance} from './rules2d/engine.js'
import {ready,present,asCounter,commitHealth} from './life.js'

const at=p=>({x:p.x,y:p.y,z:p.z||0})
const odds=sv=>Math.min(20,Math.max(0,sv))/20
export const treatmentNames={doctor:'医生救治',contactKit:'接触医疗包',medikit:'医疗枪'}
export function createMedicine({troops,living,R,can,blocked,calc,walls,footprints}){
 const tokens=[4,4],diameter=2*R
 const terrain=walls.map((w,i)=>({...w,height:footprints[i].h,kind:w.tall?'building':'cover'}))
 const nearEnemy=(u,p)=>living(1-u.side).some(v=>!v.hidden&&!v.camo&&Math.abs((p.z||0)-(v.z||0))<.01&&dist(p,v)<=reach(u,v)+.0001)
 const capable=u=>ready(u)&&!u.immA&&!u.immB&&!u.wall&&(u.traits.doctor||u.traits.medikit)
 function eligible(u,t){
  if(!capable(u)||!t||u===t||u.side!==t.side||t.hp!==0||t.str||!present(t))return false
  const a=asCounter(u),b=asCounter(t)
  return doctor.validate(a,b,'doctor','heal',{measure:false}).can||
   kit.validate(a,b,'medikit',{mode:'contact',measure:false}).can
 }
 const patients=u=>troops.filter(t=>eligible(u,t))
 function available(u,t){
  if(!eligible(u,t))return 0
  return doctor.rerollOptions(asCounter(u),asCounter(t),'doctor',{commandTokens:tokens[u.side]}).length?tokens[u.side]:0
 }
 function check(u,t,kind,p=u){
  const diameter=reach(u,t),R=Math.max(widthOf(u),widthOf(t))
  if(!eligible(u,t)||!Object.hasOwn(treatmentNames,kind)||nearEnemy(u,p))return null
  const a=asCounter(u,p),b=asCounter(t),range=edgeDistance(a,b),remote=kind==='medikit'
  // Mimetism only penalizes enemies. A friendly MediKit is unaffected.
  b.mim=0
  if(dist(p,t)<diameter-.0001||remote!==(range>.0001)||range>24+1e-8)return null
  if(Math.abs(range-24)<1e-8||Math.abs(range-8)<1e-8||Math.abs(range-16)<1e-8){
   const k=(Math.round(range)+diameter-1e-10)/dist(p,t)
   a.x=t.x+(p.x-t.x)*k;a.y=t.y+(p.y-t.y)*k
  }
  const opts={mode:remote?'ranged':'contact'}
  if(remote){
   a.visor360=true // the medic declares Move + MediKit, including a 0-inch Move
   // Broad phase only. The old 3 mm LoF sampler handles actual occlusion,
   // including low boxes, upright models and the prone patient's silhouette.
   const objects=terrain.filter(w=>segmentRect(a,b,w,R+.001))
   if(!a.z&&!b.z&&objects.some(w=>w.tall&&w.w>diameter&&w.h>diameter&&segmentRect(a,b,w,-R)))return null
   objects.zones=walls.zones||[]
   objects.units=troops.filter(v=>!v.hidden&&v!==u&&v!==t&&present(v)&&segmentDistance(v,a,b)<=diameter+.001).map(v=>asCounter(v))
   objects.memo={}
   opts.terrain=objects
  }
  const info=kind==='doctor'?doctor.spec(a,b,'doctor','heal'):kit.spec(a,b,'medikit',opts)
  if(!info.can)return null
  const hit=remote?odds(info.sv):1,pass=odds(kind==='doctor'?info.sv:info.ph)
  return {kind,a,b,opts,range,modifier:info.rm||0,cover:!!info.cov,sv:kind==='contactKit'?info.ph:info.sv,
   ph:info.ph,success:hit*pass,lethal:hit*(1-pass),miss:1-hit}
 }
 function resolve(u,t,info,point,roll,limit=0){
  const {a,b,opts,kind,range,modifier,cover,sv}=info
  const origin={...at(point),d:point.d??0},rolls=[],details=[]
  const order={supports:[{kind:kind==='contactKit'?'medikit':kind,targetId:b.id}]}
  captureRecoveryTargets(order,[b])
  function test(unit,skill,threshold,label,reroll=false){
   const {values,discarded}=skillDice(roll,unit,skill==='medikit'?'shot':skill,1,threshold),ok=doctor.passed(values[0],threshold)
   rolls.push({medical:true,kind:skill,id:unit.id,to:t.id,origin,point:at(t),sv:threshold,values,
    kept:ok?values:[],discarded,opposed:false,reroll,range,modifier,cover:skill==='medikit'&&cover})
   details.push(unit.name+' '+label+' ['+values[0]+'] ≤ '+threshold+(ok?' 通过':skill==='medikit'?' 打偏，免投 PH':' 未通过'))
   return values[0]
  }
  let outcome,rerolls=0
  if(kind==='doctor'){
   const cap=Math.min(Math.max(0,Math.floor(limit)),available(u,t))
   do{
    const die=test(u,'doctor',sv,rerolls?'指挥令重掷 WIP':'救治 WIP',rerolls>0)
    outcome=doctor.resolve(a,b,'doctor','heal',{die})
    if(outcome.success||!(rerolls<cap))break
    rerolls++
   }while(true)
   tokens[u.side]-=rerolls
  }else{
   const attackDice=kind==='medikit'?[test(u,kind,sv,'医疗枪 BS')]:[]
   const drop=rolls[0]?.discarded||[]
   const options={...opts,attackDice:[...attackDice,...drop],discard:drop.map((_,i)=>i+attackDice.length)}
   outcome=kit.resolve(a,b,'medikit',options)
   if(outcome.needsPH){
    const phDice=[test(t,'patient',outcome.ph,'体质 PH')]
    outcome=kit.resolve(a,b,'medikit',{...options,phDice})
   }
  }
  if(!outcome.applied)throw Error('Invalid medical resolution: '+outcome.reason)
  const result=outcome.success?'revived':outcome.hits===0?'miss':'dead'
  const medical={kind,patient:t.id,origin,range,modifier,cover,result,rerolls}
  // Snapshot LoF/ARO before applying the positive effect, then commit it before damage.
  const next=attackContext(order,[outcome.target],[]).units[0].savingTarget
  function commit(){
   if(result==='miss')return t.name+' · 状态不变'
   commitHealth(t,next)
   t.slide=null;t.fall=null
   return t.name+(t.hp?' · VITA 0 → '+t.hp+' · 恢复行动':' · 救治失败，阵亡')
  }
  return {medical,rolls,details,commit}
 }
 // Routes use the normal movement budget and never cross an enemy's base.
 function plans(u,budget=u.move,trail=[],player=true){
  const targets=patients(u).filter(t=>dist(u,t)<=budget+24+reach(u,t)+.001||trail.some(p=>dist(p,t)<=24+reach(u,t)+.001))
  if(!targets.length||nearEnemy(u,u))return []
  const foes=living(1-u.side).filter(v=>!v.hidden&&!v.camo&&!v.immA&&!living(u.side).some(t=>t!==u&&dist(v,t)<=reach(v,t)+.0001))
  const threatCache=new WeakMap()
  function threats(p){
   if(threatCache.has(p))return threatCache.get(p)
   const threats=[]
   for(const v of foes){
    if(blocked(v,p))continue
    const shot=calc(v,{...at(p),traits:u.traits})
    if(shot.r!==null&&shot.sv>0)threats.push(v.id)
   }
   threatCache.set(p,threats);return threats
  }
  const exposed=ps=>new Set(ps.flatMap(threats))
  const prior=exposed(trail.length?trail:[u])
  const starts={x:u.x,y:u.y,path:[],d:0,risks:prior}
  function extend(prev,p){
   const n=dist(prev,p),d=prev.d+n
   if(d>budget+1e-6)return null
   if(n<.000001)return prev
   // Swept bases, not just the endpoints, must clear the lane. A short
   // grazing contact can otherwise fit between two route samples.
   if(troops.some(v=>v!==u&&present(v)&&segmentDistance(v,prev,p)<
     reach(u,v)+(v.side!==u.side&&ready(v) ? .0001 : -1e-8)))return null
   const steps=Math.ceil(n/.05),risks=new Set(prev.risks)
   for(let j=1;j<=steps;j++){
    const b={z:u.z||0,x:prev.x+(p.x-prev.x)*j/steps,y:prev.y+(p.y-prev.y)*j/steps}
    if(!can(u,b)||nearEnemy(u,b))return null
    if(risks.size<foes.length)for(let id of threats(b))risks.add(id)
   }
   p={...p,z:u.z||0};return {...at(p),path:[...prev.path,at(p)],d,risks}
  }
  // Shortest safe approaches, with alternative angles when a crate obstructs contact.
  const nodes=[starts]
  for(const r of new Set([1,2,3,4,budget]))if(r>.001&&r<=budget+.001){
   for(let i=0;i<16;i++){
    const p=extend(starts,{x:u.x+r*Math.cos(i*Math.PI/8),y:u.y+r*Math.sin(i*Math.PI/8)})
    if(p)nodes.push(p)
   }
  }
  nodes.sort((a,b)=>a.risks.size-b.risks.size||a.d-b.d)
  const choices=[]
  for(const t of targets){
   const diameter=reach(u,t)
   const best=new Map()
   function consider(node,kind,origin=null){
    const info=check(u,t,kind,origin||node)
    if(!info)return
    const risk=node.risks.size,limit=kind==='doctor'?Math.min(available(u,t),t.points>=32?2:1):0
    const chance=limit?1-(1-info.success)**(limit+1):info.success
    const value=t.points+(t.traits.lt?14:0)+(Math.hypot(t.x,t.y)<2.8?22:0)
    const score=chance*(value+8)-(limit?1-chance:info.lethal)*10-risk*14-node.d*.48-(t.state==='nwi'?value*.88+6:0)
    const rank=player?info.success*100-risk*13-node.d*.65:score
    if(best.has(kind)&&best.get(kind).rank>=rank)return
    const reason=(t.traits.lt?'中尉优先':Math.hypot(t.x,t.y)<2.8?'争夺中继站':t.points>=32?'优先救回主力':'恢复战力')+' · '+(risk?'预计暴露给 '+risk+' 人':'沿途无射击威胁')+' · '+(kind==='doctor'?'贴身 WIP':kind==='contactKit'?'伤员 PH 较高':'远程施救')
    best.set(kind,{target:t,kind,path:node.path,d:node.d,risk,score,rank,reason,limit,origin,info})
   }
   if(dist(u,t)<=budget+diameter+.0001){
    for(const node of nodes){
     const length=dist(t,node)
     if(length>budget-node.d+diameter+.0001)continue
     const theta=Math.atan2(node.y-t.y,node.x-t.x)
     for(const offset of [0,.42,-.42,.9,-.9,1.48,-1.48]){
      const end=length<=diameter+.0001?node:extend(node,{x:t.x+diameter*Math.cos(theta+offset),y:t.y+diameter*Math.sin(theta+offset)})
      if(!end)continue
      consider(end,'doctor');consider(end,'contactKit')
      if(!offset&&end.risks.size===prior.size)break
     }
     if(best.get('doctor')?.risk===prior.size)break
    }
   }
   // Already-declared firing points remain available even after the
   // medic returns behind a wall or ends outside the last range band.
   for(const p of trail)consider(starts,'medikit',p)
   const gap=dist(u,t)-diameter
   if(gap<=24+budget+.001){
    const ranged=nodes.slice()
    // Include the exact nearest crossing of each range band. Avoid moving a
    // full inch and exposing the medic for a 0.1 inch range adjustment.
    for(const band of [24,16,8])if(gap>band+1e-8&&gap-band<=budget+1e-8){
     const k=(gap-band)/dist(u,t)
     const point=extend(starts,{x:u.x+(t.x-u.x)*k,y:u.y+(t.y-u.y)*k})
     if(point)ranged.push(point)
    }
    ranged.sort((a,b)=>a.risks.size-b.risks.size||a.d-b.d)
    for(const n of ranged){
     consider(n,'medikit')
     const opt=best.get('medikit')
     if(opt?.info.sv>=u.bs+3&&opt.risk===prior.size)break
    }
   }
   choices.push(...best.values())
  }
  return choices
 }
 function bestAI(u){
  if(!capable(u))return null
  return plans(u,u.move,[],false).filter(p=>p.score>3&&p.target.state!=='nwi').sort((a,b)=>b.score-a.score)[0]||null
 }
 return {patients,check,resolve,plans,bestAI,tokens,available,capable}
}
