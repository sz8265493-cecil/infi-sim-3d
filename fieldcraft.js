import {widthOf,reach,bodyHeight} from './scale.js'
import {orient,bearing} from './vision.js'
import * as E from './rules2d/engine.js'
import * as K from './rules2d/skills.js'
import * as G from './rules2d/targetless.js'
import {position} from './rules2d/hidden-placement.js'
import {asCounter,ready,present} from './life.js'

const here=p=>({x:p.x,y:p.y,z:p.z||0})
const up=p=>({...here(p),z:(p.z||0)+(p.prone?.1:bodyHeight(p)*.975)})
const translate=p=>({...p,x:p.x+24,y:p.y+24})
const sight=(a,b,walls)=>walls.filter(t=>E.segmentRect(a,b,t,1.01))
export function createFieldcraft(ctx){
 const {walls,troops,living,dist,R,can,turn,log}=ctx
 const training=ctx.lab
 const zones=walls.zones=[]
 const hiddenMap=walls.map(w=>({...translate(w),cx:w.cx+24,cy:w.cy+24}))
 let serial=0
 function terrain(a,b){
  return Object.assign(sight(a,b,walls),{zones,memo:{}})
 }
 function deploy(){
  const team=s=>troops.filter(t=>t.side===s)
  const b=team(0),r=team(1)
  if(training){
   // Scenario-only devices. Never mutate the Army loadouts or the standard roster.
   b[7].smoke=r[7].smoke=true
   r[2].suitCamo=r[4].suitCamo=r[4].suitHidden=true
   for(const [u,x,y] of [[b[6],4.7,-1.85],[b[7],1.6,5.35],[r[9],5.6,-9.45],[r[6],-20.247327584069108,-18.83562854793938],[r[2],.6,-5.6],[r[7],-4.9,-1.65]]){
    if(!can(u,{x,y}))throw Error('非法演练位置 '+u.name)
    Object.assign(u,{x,y})
   }
   // Stand one model at a true wall contact, on the outward side of a low rooftop.
   for(const [u,i] of [[b[2],1],[r[8],6]]){
    const wall=walls[i]
    for(const k of [1,-1]){
     const dy=k*(wall.h/2+R+.00001)
     const p={x:wall.cx+dy*wall.sn,y:wall.cy+dy*wall.cs}
     if(can(u,p)){Object.assign(u,p);break}
    }
   }
  }
  for(const u of troops){
   if(!canHide(u))continue
   if(training&&hasHD(u))u.hidden=true
   else enter(u)
  }
  if(training)Object.assign(r[4],ambushSite(r[4]))
 }
 // The opponent evaluates public lanes, never the coordinates in an enemy's
 // hidden record. Reserve a clear interception lane with limited crossfire.
 function ambushSite(u){
  const candidates=[here(u)]
  for(const w of walls.filter(w=>w.kind==='building'&&w.cy<-12)){
   for(const sign of [-1,1]){
    const x=sign*(w.w/2-R-.02),y=w.h/2-R-.02
    candidates.push({x:w.cx+x*w.cs+y*w.sn,y:w.cy-x*w.sn+y*w.cs,z:w.height})
   }
  }
  for(let x=-21;x<=21;x+=3)candidates.push({x,y:-13,z:0})
  const valid=candidates.filter(p=>can(u,p)&&E.inDeployment(asCounter(u),translate(p)))
  const rivals=living(1-u.side).filter(t=>!t.hidden&&!t.camo)
  function value(p){
   const targets=rivals.filter(t=>!ctx.blocked(p,t))
   const pressure=targets.filter(t=>!ctx.blocked(t,p)).length
   const aim=targets.reduce((n,t)=>Math.max(n,ctx.calc({...u,...p},t).sv),0)
   return aim*.6-1.5*Math.abs(pressure-2)+(p.z?2:0)+(!ctx.blocked(p,{x:0,y:0})?4:0)
  }
  return valid.map(p=>({p,score:value(p)})).sort((a,b)=>b.score-a.score)[0]?.p
 }
 function hasHD(u){return !!(u.suitHidden||u.traits.hidden)}
 function canHide(u){return !!(u.suitCamo||u.traits.camo)}
 function enter(u){
  const c=asCounter(u)
  if(!K.enterCamo(c))return false
  u.camo=K.marker(c);u.markerGeneration=c.markerGeneration;u.hidden=false
  return true
 }
 function show(u){
  const c=asCounter(u)
  K.reveal(c);u.camo=K.marker(c);u.hidden=false
 }
 function appearance(u,apply=false){
  if(!u.hidden)return u
  const b=translate(asCounter(u)),others=troops.filter(present).map(t=>translate(asCounter(t)))
  const res=position(b,others,hiddenMap)
  if(res.error)return null
  if(apply){
   if(res.moved){Object.assign(u,{x:res.point.x-24,y:res.point.y-24});log(u.name+' 原位被占，移至最近合法位置')}
   u.hidden=false
   if(canHide(u))enter(u)
  }
  return res.moved?{x:res.point.x-24,y:res.point.y-24,z:u.z||0}:u
 }
 function recamo(u){
  if(!canHide(u)||u.hidden||u.camo||u.wall||u.immB||u.immA||u.ftId||!ready(u))return false
  const c={...asCounter(u),camouflage:true}
  const foes=living(1-u.side).filter(v=>!v.hidden)
  return !foes.some(v=>!ctx.blocked(v,u))&&K.canRecamo(c,foes.map(v=>asCounter(v)),walls)
 }
 function discover(u,v,p=u,q=v){
  if(!v.camo||v.hidden||!ready(v)||u.wall||u.immB||u.immA||ctx.blocked({...p,id:u.id,facing:u.facing,moving:u.moving,camo:u.camo,traits:u.traits},{...q,id:v.id}))return null
  const a=asCounter(u,p),b=asCounter(v,q)
  const spec=K.discoverSpec(a,b,terrain(a,b),{moving:!!u.moving,turn:turn()})
  if(!spec.can)return null
  spec.sv=Math.min(a.wip+12,spec.sv+u.traits.discover)
  return spec
 }
 function detect(u,v,spec,die){
  const a=asCounter(u),b=asCounter(v)
  const ok=K.discoverResult(a,b,spec,die,turn())
  u.discoverFailures=a.discoverFailures
  if(ok){show(v);orient(v,bearing(v,u))}
  return ok
 }
 function finds(u){
  return living(1-u.side).filter(v=>v.camo&&!v.hidden).map(target=>{
   const info=discover(u,target)
   return info&&{kind:'discover',target,info,reason:'尝试发现 · WIP ≤ '+info.sv}
  }).filter(Boolean).sort((a,b)=>b.info.sv-a.info.sv)
 }
 function combos(u,target){
  if(u.moving||u.hidden||u.immB||u.immA||!ready(u))return []
  const info=discover(u,target)
  if(!info)return []
  return living(1-u.side).filter(v=>!v.hidden&&(!v.camo||v===target)&&!ctx.blocked(u,v)&&
    !living(u.side).some(t=>!t.hidden&&!t.camo&&Math.abs(t.z-v.z)<.03&&dist(t,v)<=reach(t,v)+.0001))
   .map(v=>({kind:'discoverShot',marker:target,target:v,info,shot:ctx.calc(u,v),reason:'发现 + 射击'}))
   .filter(j=>j.shot.r!==null).sort((a,b)=>Number(b.target===target)-Number(a.target===target)||b.shot.sv-a.shot.sv)
 }
 function smoke(u,point,reactive=false,speculative=false){
  if(!u.smoke||u.stunned||u.immA||u.immB||u.wall||!ready(u)||Math.max(Math.abs(point.x),Math.abs(point.y))>24)return null
  const p=here(point)
  if(walls.some(w=>w.height>p.z+.001&&E.pointRect(p,w)<.001))return null
  if(!speculative&&dist(u,p)>.001&&!ctx.inArc(u,{...p,baseRadius:0}))return null
  const d={weapon:u.screen||'smokeGrenade',point:p,speculative,moving:!!u.moving}
  const a={...asCounter(u),loadout:[d.weapon]}
  const info=G.spec(a,d,terrain(u,p),{reactive,lof:true})
  return info.can?{kind:'smoke',point:p,info,dcl:d,reason:(speculative?'推测投掷':'烟雾掩护')+' · '+G.WEAPONS[d.weapon].attribute.toUpperCase()+' ≤ '+info.sv}:null
 }
 function screens(job,shooter,defender,p=defender){
  const a=asCounter(shooter),b=asCounter(defender,p)
  return G.opposes(job.dcl,a,b,{kind:'bs'},terrain(a,b))
 }
 function place(job,u){zones.push(G.zone(job.dcl,++serial,u.id))}
 function expire(){zones.splice(0,zones.length,...G.expire(zones,[]))}
 function obscured(a,b){
  if(!zones.length)return false
  return zones.some(z=>(z.kind==='eclipse'||!(a.traits?.msv||a.msv>=2))&&E.segmentDistance(z,a,b)<z.r&&E.zoneRay(up(a),up(b),z,walls))
 }
 function altitude(a,b){
  const from=up(a),to=up(b)
  // Elevated fire may originate at the lip of a base, or hit its outer edge.
  const len=dist(a,b)||1,dx=(b.x-a.x)*R*.98/len,dy=(b.y-a.y)*R*.98/len
  const front={x:a.x+dx,y:a.y+dy,z:from.z},back={x:b.x-dx,y:b.y-dy,z:to.z}
  if(!walls.some(w=>E.rayBox(front,back,w)))return false
  return ![-1,1].some(k=>!walls.some(w=>E.rayBox({x:from.x+dy*k,y:from.y-dx*k,z:from.z},{x:to.x+dy*k,y:to.y-dx*k,z:to.z},w)))
 }
 function bestAI(u,round){
  if(u.immA||u.immB||u.wall)return null
  const foes=living(1-u.side).filter(t=>!t.hidden)
  const seen=foes.filter(t=>!t.camo&&!ctx.blocked(t,u))
  if(u.smoke&&!zones.some(z=>dist(z,u)<4)&&seen.some(t=>u.screen?.startsWith('eclipse')||!t.traits.msv)){
   const d=Math.hypot(u.x,u.y)||1,k=1-Math.min(d,1.4)/d
   const job=smoke(u,{x:u.x*k,y:u.y*k,z:u.z})||smoke(u,u)
   if(job&&seen.some(t=>screens(job,t,u)))return job
  }
  if(!u.camo&&!u.hidden&&canHide(u)&&recamo(u)&&round<5)return {kind:'camo',reason:'脱离视野，重新进入迷彩'}
  if(!u.camo&&!u.hidden){
   const find=finds(u)[0]
   if(find&&(u.traits.msv||u.traits.discover||!seen.length||find.info.sv>=11)){
    const jobs=combos(u,find.target)
    const focus=jobs.find(j=>j.target===find.target)
    const clear=jobs.find(j=>j!==focus&&j.shot.sv>8)
    if(clear&&(!focus||focus.shot.sv*find.info.sv/20+4<clear.shot.sv))return clear
    return focus||clear||find
   }
  }
  return null
 }
 return {deploy,enter,show,canHide,hasHD,appearance,recamo,discover,detect,finds,combos,smoke,screens,place,expire,obscured,altitude,zones,bestAI}
}
