// Pitcher uses the same targetless BS tables as the 2D game. The terrain and
// units here are in centred board coordinates, including in the 2D sight test.
import * as E from './rules2d/engine.js'
import * as H from './rules2d/hacking.js'
import * as Z from './rules2d/targetless.js'
import {asCounter,present,ready} from './life.js'
import {renderNodes} from './repeater-ui.js'

const pos=p=>({x:p.x,y:p.y,z:p.z??0})
const base=E.radius({s:1}),height=E.height({s:1}),capacity=Z.WEAPONS.pitcher.capacity
const hasPitcher=u=>!!u?.weapons?.some(w=>w.id===154&&w.name==='Pitcher')
const overlaps=(n,p,h,r)=>E.dist(n,p)<r+base-1e-8&&(p.z||0)<n.z+height-1e-8&&n.z<(p.z||0)+h-1e-8
const copy=n=>({...n,states:[...n.states]})
const named=(side,n)=>(side?'红':'蓝')+'中继 '+String(n).padStart(2,'0')
const enemyHackers=(a,b)=>a.side!==b.side&&!!b.equip?.some(e=>e.name==='Hacking Device')

export function createRepeaters(ctx,capable,engaged){
 const {can,blocked,troops,walls=[],living}=ctx
 const nodes=[],spent=new Map(),used=new WeakSet()
 let serial=0
 const sync=renderNodes(ctx,nodes)
 const snapshot=()=>nodes.map(copy)
 const remaining=u=>hasPitcher(u)?Math.max(0,capacity-(spent.get(u.id)||0)):0
 const blocks=(u,p)=>nodes.length>0&&nodes.some(n=>n.id!==u.id&&overlaps(n,{...p,z:p.z??u.z},E.height(u),E.radius(u)||base))
 function resetBoard(){
  spent.clear();nodes.length=0;serial=0;sync()
 }
 // This roster has no Baggage. A future provider must be a real allied
 // non-Null trooper on the board, not a scenery crate or a relay.
 function canReload(u){
  return ready(u)&&hasPitcher(u)&&remaining(u)<capacity&&troops.some(v=>
   v.side===u.side&&ready(v)&&!v.offTable&&!v.hidden&&v.equip?.some(e=>e.name==='Baggage')&&H.inZone(asCounter(v),asCounter(u)))
 }
 function resupply(side){
  const names=[]
  for(const u of troops)if((side==null||u.side===side)&&canReload(u)){
   spent.delete(u.id);names.push(u.name)
  }
  return names
 }
 // Avoid pulling a live scene node into the event tape. Paths are explicitly
 // chosen by the declarer, and only the selected route is legal at resolution.
 function possible(u,v,origin=u,point=v){
  if(!nodes.length)return []
  const a={...pos(origin),team:u.side,s:u.s},b={...pos(point),team:v.side,s:v.s,hacker:enemyHackers(u,v)}
  const options=[]
  for(const n of nodes){
   const route={kind:n.side===u.side?'friendly':'enemy',id:n.id}
   if(H.hackingArea(a,b,{route,repeaters:[n]}).inArea)options.push(route)
  }
  return options.sort((x,y)=>Number(x.kind==='enemy')-Number(y.kind==='enemy'))
 }
 const inArea=(u,v,p=v)=>!!nodes.length&&capable(u)&&u.side!==v.side&&possible(u,v,u,p).length>0
 function floorAt(p){
  let z=0
  for(const w of walls)if(E.inside(p,w))z=Math.max(z,w.height||0)
  for(const s of walls.stairs||[])if(E.inside(p,s))for(const w of s.parts)if(E.inside(p,w))z=Math.max(z,w.height)
  return z
 }
 function free(u,p){
  if(!p||![p.x,p.y,p.z??0].every(Number.isFinite)||p.wall||Math.max(Math.abs(p.x),Math.abs(p.y))>24-base+1e-8)return false
  if(Math.abs(floorAt(p)-(p.z||0))>.00001||nodes.some(n=>overlaps(n,p,height,base)))return false
  // A trooper can traverse the incline. A token needs a horizontal surface.
  for(const s of walls.stairs||[])if(E.inside(p,s)){
   if(!s.parts.some(w=>!w.step&&E.inside(p,w,base)))return false
  }
  if(troops.some(v=>!v.hidden&&present(v)&&overlaps({...p,z:p.z||0},v,E.height(asCounter(v)),E.radius(v))))return false
  // Ask the board's real endpoint validator (roof support, objective, models).
  return can({id:'pending-node',side:u.side,s:1,z:p.z||0},p)
 }
 function legal(u){return ready(u)&&!u.wall&&!u.immA&&!u.immB&&!engaged(u)}
 function sight(a,b){
  return Object.assign([...walls,...(walls.stairs||[]).flatMap(s=>s.parts)].filter(w=>E.segmentRect(a,b,w,1)),
    {zones:walls.zones||[],memo:{},units:troops.filter(v=>!v.hidden&&present(v)&&!v.moving).map(v=>asCounter(v))})
 }
 function inspect(u,job,origin=u,path=[]){
  const bad=error=>({error})
  if(!legal(u))return bad('当前状态不能射击')
  if(!origin||path.length&&!path.includes(origin))return bad('发射点不在实际移动路线上')
  const moving=!!path.at(-1)?.d||path.some(p=>E.dist(p,origin)>.0001)
  const src={...u,...pos(origin),moving:moving||u.moving},speculative=!!job.speculative
  const arc=p=>moving||!ctx.inArc||ctx.inArc(src,p)
  if(job.kind==='pitcher'){
   if(!remaining(u))return bad(hasPitcher(u)?'投射器已用尽':'未携带投射器')
   if(speculative&&moving)return bad('推测射击须使用整令')
   const p=job.point
   if(!free(u,p))return bad('此处无法容纳完整底座')
   const target=Z.pointModel(p)
   if(!speculative&&(!arc(target)||blocked(src,target)))return bad('落点不在视野内，请换点或整令推测')
   const a={...asCounter(u,origin),loadout:['pitcher']}
   a.states=a.states.filter(k=>!['hiddenDeployment','camouflaged'].includes(k))
   const terrain=sight(a,p)
   // The local board uses -24..+24 and yawed roofs. free() above owns bounds
   // and support; spec() below owns the targetless LoF, bands and modifiers.
   const dcl={weapon:'pitcher',point:pos(p),burst:1,speculative,moving:true}
   const s=Z.spec(a,dcl,terrain,{measure:false})
   const range=E.edgeDistance(a,target)
   if(!s.can)return bad(s.reason)
   const rm=s.weapon.bands.find(([max])=>range<=max+1e-8)?.[1]
   if(rm===undefined)return bad('超过投射器最大射程 48″')
   const mods=s.mods.map(([label,m])=>[label,label==='距离'?rm:m])
   const sv=Math.max(0,s.base+E.clamp(mods.reduce((sum,[,m])=>sum+m,0),-12,12))
   if(!sv)return bad('修正后 BS 为 0，请换近一点的落点')
   const info={sv,range,burst:1,r:rm,modifier:rm,c:false,d:range,speculative,mods,name:speculative?'推测投射':'投射中继器'}
   return {kind:job.kind,point:pos(p),origin:pos(origin),info,speculative,nodeId:'relay-'+(serial+1),actorId:u.id}
  }
  if(job.kind==='destroyRepeater'){
   const node=nodes.find(n=>n.id===job.nodeId&&n.side!==u.side)
   if(!node||speculative)return bad('指定中继器不可攻击')
   if(!arc(node)||blocked(src,node))return bad('中继器不在视野内')
   const eye=asCounter(u,origin)
   if(!E.visibility(eye,node,sight(eye,node)).visible)return bad('看不到中继器的 S1 轮廓')
   const {d,r,c,sv}=ctx.calc(src,node)
   if(r===null||sv<=0)return bad('主武器无法命中中继器')
   const range=d??E.edgeDistance(asCounter(u,origin),node)
   return {kind:job.kind,point:pos(node),origin:pos(origin),nodeId:node.id,actorId:u.id,
    info:{d:range,range,r,modifier:r,c,sv,saveSV:u.shotPS+(c?3:0),burst:u.primary.b,name:'摧毁'+node.name}}
  }
  return bad('无法识别的设备行动')
 }
 function prepare(u,job,origin=u,path=[]){
  const device=inspect(u,job,origin,path)
  return device.error?null:device
 }
 function resolveDevice(u,device,main,roll,saves){
  if(!device||used.has(device)||device.actorId!==u.id)return ''
  used.add(device)
  const {info,point,nodeId}=device,hits=main.kept
  if(device.kind==='pitcher'){
   if(!remaining(u))return '投射器已用尽'
   const consume=()=>{
    spent.set(u.id,(spent.get(u.id)||0)+1)
    return ' · 余 '+remaining(u)+'/'+capacity
   }
   if(!hits.length)return '投射未命中'+consume()
   let landing=point
   // N5 FAQ: if another model occupies the landing point at Conclusion,
   // move to a nearby valid impact in the same or better range band.
   if(!free(u,point)){
    landing=null
    for(let i=1;i<=5&&!landing;i++)for(let j=0;j<16;j++){
     const a=Math.PI*j/8,p={x:point.x+.25*i*Math.cos(a),y:point.y+.25*i*Math.sin(a),z:point.z}
     const next=inspect(u,{...device,point:p},device.origin)
     if(!next.error&&next.info.sv>=info.sv){landing=p;break}
    }
    if(!landing)return '落点被占用 · 未能架设'+consume()
   }
   const id='relay-'+(++serial),name=named(u.side,serial)
   nodes.push({...pos(landing),id,name,team:u.side,side:u.side,s:1,hp:1,maxhp:1,attribute:'STR',
    states:[],type:'DEPLOYABLE',arm:0,bts:0,ownerId:u.id,repeater:true,isDeployable:true,
    deployableKind:'deployableRepeater',noOrders:true,noARO:true})
   sync()
   return name+' 已架设'+(landing!==point?'（调整落点）':'')+consume()
  }
  const index=nodes.findIndex(n=>n.id===nodeId)
  if(index<0)return ''
  const n=nodes[index]
  if(!hits.length)return n.name+' 未命中'
  const count=hits.length*(u.primary.count||1)+hits.filter(d=>E.critical(d,info.sv)).length
  const values=roll(count),loss=values.filter(d=>d>info.saveSV).length
  saves.push({id:null,nodeId:n.id,name:n.name,from:u.id,sv:info.saveSV,values,loss,weapon:u.gun,kind:'destroyRepeater',stat:'ARM'})
  if(loss){nodes.splice(index,1);sync()}
  return n.name+' ARM ['+values+']≤'+info.saveSV+(loss?' · 已摧毁':' · 仍运作')
 }
 function jobAt(u,request,origin=null,trail=[]){
  const dev=prepare(u,request,origin||trail.at(-1)||u,trail)
  if(!dev)return null
  return {...request,target:null,path:[],origin,point:dev.point,info:dev.info,d:0,reason:dev.info.name}
 }
 function clearJobs(u,trail=[]){
  if(!nodes.length||!legal(u))return []
  const jobs=[]
  for(const n of nodes){
   if(n.side===u.side)continue
   const request={kind:'destroyRepeater',nodeId:n.id}
   let job=jobAt(u,request,null,trail)
   for(const p of trail){
    const option=jobAt(u,request,p,trail)
    if(option&&(!job||job.info.sv<option.info.sv))job=option
   }
   if(job)jobs.push(job)
  }
  return jobs.sort((a,b)=>b.info.sv-a.info.sv)
 }
 function bestDevice(u,foes){
  if(!legal(u))return null
  const destroy=clearJobs(u).find(j=>j.info.sv>=6&&living(u.side).some(v=>!v.hidden&&H.inZone({...j.point,s:1},v)))
  if(destroy&&!capable(u))return destroy
  if(!capable(u)||!remaining(u))return destroy||null
  const targets=foes.filter(t=>!t.hidden&&!t.camo&&!inArea(u,t)&&!H.inZone(u,t)&&(!t.immB||!t.isolated))
  const value=t=>(enemyHackers(u,t)?15:t.characteristics?.includes('Hackable')||t.type==='HI'?10:3)+(t.points||0)/10
  targets.sort((a,b)=>value(b)-value(a))
  let best=destroy?{...destroy,score:6}:null
  // A node on a bare street draws fire before its owner can exploit it.
  // Estimate the number of immediate countershots using public positions;
  // preference goes to roof edges, corners and the far side of a building.
  const exposed=p=>foes.filter(v=>{
   if(v.hidden||v.camo||v.wall||v.immA||v.immB||engaged(v)||blocked(v,p))return false
   const shot=ctx.calc(v,p)
   return shot.r!==null&&shot.sv>=6
  }).length
  for(const t of targets.slice(0,6)){
   const angle=Math.atan2(u.y-t.y,u.x-t.x)
   for(const turn of [0,.28,-.28,.56,-.56,.92,-.92,1.7,-1.7,2.4,-2.4,Math.PI]){
    const a=angle+turn,d=Math.min(8+base+E.radius(t)-.45,E.dist(t,u)-2)
    const p={x:t.x+d*Math.cos(a),y:t.y+d*Math.sin(a)}
    p.z=floorAt(p)
    if(!free(u,p))continue
    const job=jobAt(u,{kind:'pitcher',point:p})||jobAt(u,{kind:'pitcher',point:p,speculative:true})
    if(!job||job.info.sv<3)continue
    const covered=targets.filter(v=>H.inZone({...p,s:1},v))
    if(!covered.length)continue
    const risk=exposed({...p,s:1}),quality=1/(1+.8*risk)
    const score=covered.reduce((sum,v)=>sum+value(v),0)*Math.min(1,job.info.sv/20)*quality
    if(!best||score>best.score)best={...job,score,reason:job.info.name+' · 覆盖 '+covered.length+' 个目标 · '+(risk?risk+' 条反制射线':'隐蔽落点')}
   }
  }
  return best
 }
 return {reloadItem:u=>spent.delete(u.id),nodes,blocks,resetBoard,snapshot,sync,remaining,hasPitcher,canReload,resupply,possible,inArea,
   inspect,prepare,resolveDevice,jobAt,clearJobs,bestDevice,floorAt}
}
