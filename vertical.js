import {widthOf,reach,bodyHeight} from './scale.js'
// Tabletop x,y are centred on the relay; z is base altitude, in inches.
// movement.js works on a 0..48 table. Its support and Climb routines expect
// axis-aligned tops. Rotate a small neighbourhood into the destination roof's
// frame before validating, keeping every other solid at its relative yaw.
import * as E from './rules2d/engine.js'
import * as M from './rules2d/movement.js'
import * as TR from './rules2d/terrain-rules.js'
import {passages} from './passages.js'
import {createSteps} from './stairs.js'
import {createVaults} from './vault.js'

const EPS=1e-7, O={x:0,y:0}, inch=x=>x.toFixed(2)+'″'
const point=(p,z=p.z||0)=>({x:p.x,y:p.y,z,wall:p.wall||null,wallSide:p.wallSide||null})
const local=(p,t)=>({x:(p.x-t.cx)*t.cs-(p.y-t.cy)*t.sn,y:(p.x-t.cx)*t.sn+(p.y-t.cy)*t.cs})
const world=(x,y,t,z=t.height)=>({x:t.cx+x*t.cs+y*t.sn,y:t.cy-x*t.sn+y*t.cs,z})
const name=t=>t?.name||(!t?'街面':t.kind==='building'?'楼顶':t.tall?'货柜':'低台')
const heading=(u,p)=>E.dist(u,p)<.03?'↕':['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(Math.atan2(p.y-u.y,p.x-u.x)*4/Math.PI)+8)%8]
function frame(t,end){
 const ref=t||{cx:end.x,cy:end.y,rot:0,cs:1,sn:0}
 const to=p=>{const q=local(p,ref);return {...point(p),x:q.x+24,y:q.y+24}}
 const from=p=>({...point(p),...world(p.x-24,p.y-24,ref,p.z||0)})
 const rect=w=>{
   const {x:cx,y:cy}=to({x:w.cx,y:w.cy}),rot=w.rot-ref.rot
   return {...w,cx,cy,x:cx-w.w/2,y:cy-w.h/2,rot,cs:Math.cos(rot),sn:Math.sin(rot)}
 }
 return {to,from,rect}
}
function inside(p,t,r){
 const halfW=t.w*.5-r+EPS,halfH=t.h*.5-r+EPS
 const x=p.x-t.cx,y=p.y-t.cy
 return Math.abs(x*t.cs-y*t.sn)<=halfW&&Math.abs(x*t.sn+y*t.cs)<=halfH
}
function rim(t,p,r){
 const a=local(p,t),x=t.w/2-r,y=t.h/2-r
 if(x<0||y<0)return null
 return world(E.clamp(a.x,-x,x),E.clamp(a.y,-y,y),t)
}
function nearestFaces(u,t,r){
 const p=local(u,t),insideTop=Math.abs((u.z||0)-t.height)<.002
 const x=t.w/2-r,y=t.h/2-r,b=insideTop?0:2*r
 if(x<0||y<0)return []
 return [['left',-x-b,E.clamp(p.y,-y,y)],['right',x+b,E.clamp(p.y,-y,y)],
   ['top',E.clamp(p.x,-x,x),-y-b],['bottom',E.clamp(p.x,-x,x),y+b]]
   .map(([side,a,b])=>({t,side,p:world(a,b,t,insideTop?t.height:0)}))
}
function adapter(u){
 const skill=k=>u.skills?.find(s=>s.name===k)
 const extra=k=>Number(skill(k)?.mod?.[0])/2.5||undefined
 const states=u.state==='normal'?[]:[u.state]
 if(u.camo)states.push('camouflaged')
 return {...point(u),id:u.id,team:u.side,hp:u.hp,s:u.s??2,type:u.type,states,
   prone:!!u.prone,mov:u.move,mov2:u.second,jumpBonus:extra('Jump'),climbBonus:extra('Climb'),
   superJump:!!u.superJump||!!skill('Super-Jump'),jetPropulsion:!!u.jetPropulsion||skill('Super-Jump')?.mod.includes('Jet Propulsion'),
   superJumpBonus:extra('Super-Jump'),terrainAreas:u.terrainAreas,terrainTypes:u.terrainTypes}
}
function jumpKind(a,short){return !a.superJump?'jump':short?'superjump':'superlong'}
const budget=(u,moveKind)=>M.budget(u,{moveKind})
const at=(p,a,b,t)=>a[p]+(b[p]-a[p])*t

export function createVertical(ctx){
 const cache=new Map()
 function forUnit(u){
  const s=u?.s??2
  if(!cache.has(s)){
   const settings=Object.create(ctx)
   settings.R=widthOf(u);settings.H=bodyHeight(u)
   cache.set(s,verticalFor(settings))
  }
  return cache.get(s)
 }
 const standard=forUnit({s:2})
 const api={}
 for(const k of Object.keys(standard))if(k!=='alleys')api[k]=(u,...args)=>forUnit(k==='stepPoint'&&args[1]?args[1]:u)[k](u,...args)
 api.alleys={lanes:standard.alleys.lanes}
 for(const k of ['cross','align','allows'])api.alleys[k]=(u,...args)=>forUnit(u).alleys[k](u,...args)
 return api
}
function verticalFor(ctx){
 const {R,walls,troops,present,ready}=ctx
 const steps=createSteps(ctx),alleys=passages(ctx)
 const wallAt=p=>walls.find(w=>inside(p,w,0))
 const nearby=u=>troops.filter(v=>v!==u&&v.id!==u.id&&!v.hidden&&present(v))
 const inBounds=p=>Math.max(Math.abs(p.x),Math.abs(p.y))<=24-R+EPS
 const onRelay=p=>Math.hypot(p.x,p.y)<.64+R-EPS
 // Does a floor support the entire base? This is called in the BFS hot path.
 function can(u,p){
   if(u.wall)return false
   const z=p.z??u.z??0
   const stair=steps.support(p,z)
   if(stair!==null)return stair
   let supported=z===0
   for(const w of walls){
     if(w.height<z-EPS)continue
     const dx=p.x-w.cx,dy=p.y-w.cy,r=w.w/2+w.h/2+R
     if(Math.abs(dx)>r||Math.abs(dy)>r)continue
     const x=Math.abs(dx*w.cs-dy*w.sn)-w.w/2,y=Math.abs(dx*w.sn+dy*w.cs)-w.h/2
     if(w.height>z+EPS){
       if(Math.max(x,0)**2+Math.max(y,0)**2<(R-EPS)**2)return false
     }else if(x<=-R+EPS&&y<=-R+EPS)supported=true
   }
   return supported
 }
 function stepPoint(u,p,transitUnit=null){
   const q=steps.stepPoint(u,p)
   return q&&(can(u,q)||transitUnit&&steps.support(q,q.z)===null&&alleys.allows(transitUnit,q))?q:null
 }
 function autoCross(u,v,max,advance,early=false){
   if(u.wall||max<=0||steps.locate(u))return null
   const ahead={x:u.x+v.x*advance,y:u.y+v.y*advance}
   if(!early&&inBounds(ahead)&&stepPoint(u,ahead))return null
   const floor=(u,p)=>can(u,p)&&steps.support(p,0)===null
   return alleys.cross(u,v,max,floor)||alleys.align(u,v,max,floor)||vaultToward(u,v,max)||alleys.corner(u,v,max,floor)
 }
 const stairs=(u,limit=budget(adapter(u),'move'))=>steps.routes(u,limit,can)
 const {vaultToward,vaultSegment,vaults}=createVaults(ctx,{steps,can,adapter,nearby,budget})
 const zone=(u,to,end,skipFriends=false,air=[])=>nearby(u)
   .filter(v=>(!skipFriends||v.side!==u.side)&&(air.length||E.segmentDistance(v,u,end)<=reach(u,v)+.03))
   .map(v=>({...adapter(v),...to(v)}))
 function finish(u,moveKind,path,max,reason,t){
   const last=path.at(-1)
   if(!last||!inBounds(last)||onRelay(last))return {error:'终点超出桌边或落在中继柱上'}
   if(path.some(p=>onRelay(p)&&p.z<1.91))return {error:'轨迹撞到中继柱，请更换方向'}
   if(ctx.cyber?.blocks&&path.some(p=>ctx.cyber.blocks(u,p)))return {error:'沿途有中继器占位，请换一条路线'}
   if(!last.wall&&!can({wall:null},last))return {error:'落点必须完整支撑底座'}
   const error=TR.pathError(adapter(u),[point(u),...path])
   if(error)return {error}
   const cost=E.pathLength([point(u),...path])
   if(cost>max+.001)return {error:'路线 '+inch(cost)+' 超过 '+inch(max)}
   if(cost<.001)return {error:'请选择不同的落点'}
   return {kind:M.isJump(moveKind)?'jump':'climb',path,cost,max,reason,short:!M.isLong(moveKind),surface:t?.id||null}
 }
 function climbs(u,skipFriends=false,requestedZ=null){
   if(!u.wall&&steps.locate(u)&&u.z&&u.z<steps.locate(u).s.height-EPS)
     return {jobs:[],issue:'楼梯可以直接步行，抵达平台后可继续射击。'}
   const a=adapter(u),max=budget(a,'climb'),jobs=[],issues=[]
   const faces=walls.filter(w=>u.wall?w.id===u.wall:E.pointRect(u,w)<=R+.002)
     .flatMap(t=>nearestFaces(u,t,R)).filter(f=>u.wall?u.wallSide===f.side:E.dist(f.p,u)<.002)
   for(const {t,side} of faces){
     const {to,from,rect}=frame(t,u),unit={...a,...to(u),wallSide:side},target=rect(t)
     const terrain=[target,...[...walls,...steps.parts].filter(w=>w!==t&&E.pointRect(u,w)<3*R+.05).map(rect)]
     for(const down of u.wall?[false,true]:[!!u.z]){
       let plan=M.climbPath(unit,target,max,down,terrain)
       // If there isn't enough MOV to transfer across the lip, stop where
       // the whole vertical base still fits. A second Climb can go either way.
       if(requestedZ!==null&&!plan.error){
         if(!Number.isFinite(requestedZ)||requestedZ<R-EPS||requestedZ>target.height-R+EPS){
           issues.push('挂墙位置上下各须留出半个底座');continue
         }
         if(Math.abs(requestedZ-unit.z)<EPS||(requestedZ<unit.z)!==down)continue
         const cap=E.dist3(unit,plan.points[1])+Math.abs(requestedZ-unit.z)
         if(cap>max+EPS){issues.push('所选挂墙高度超过攀爬距离');continue}
         plan=M.climbPath(unit,target,cap,down,terrain)
         if(!plan.end?.wall||Math.abs(plan.end.z-requestedZ)>EPS)continue
       }else if(plan.end?.wall){
         const remaining=down?unit.z-R:target.height-unit.z-R
         const cap=Math.min(max,E.dist3(unit,plan.points[1])+remaining)
         if(cap<=EPS)continue
         plan=M.climbPath(unit,target,cap,down,terrain)
       }
       if(plan.error){issues.push(plan.error);continue}
       const end=from(plan.end)
       const error=E.validPath(unit,plan.points,zone(u,to,end,skipFriends),terrain,max+.001,true)
       if(error){issues.push(error);continue}
       // The final ground contact may share coordinates with the last wall
       // point. Keep its cleared wall flags when deduplicating the animation.
       const route=plan.points.filter((p,i,x)=>i===x.length-1||E.dist3(p,x[i+1])>EPS)
       const path=E.samplePath(route,.10).slice(1).map(p=>({...from(p),wallSide:p.wall?side:null}))
       const label=(down?'下攀':'攀上')+' · '+name(t)+(end.wall?'（挂墙）':'')
       const job=finish(u,'climb',path,max,label,t)
       if(job.error)issues.push(job.error)
       else jobs.push(job)
     }
   }
   let issue=issues[0]
   if(!jobs.length&&!issue){
     const hint=walls.filter(w=>!u.z||Math.abs(w.height-u.z)<.002)
       .flatMap(t=>nearestFaces(u,t,R)).sort((a,b)=>E.dist(a.p,u)-E.dist(b.p,u))[0]
     issue=hint?'请先移动到'+name(hint.t)+(u.z?'边缘':'外墙')+'，还差 '+heading(u,hint.p)+' '+inch(E.dist(hint.p,u))+'。':'需要贴住有足够宽度的墙面。'
   }
   return {jobs,issue}
 }

 // A shallow arc makes a level jump leave the ground. For a raised obstacle
 // first try a parabola that clears it; fall back to the 2D solver's measured
 // straight segments at a tight lip. Never charge a chord for a curved route.
 function jump(u,p,short=false,skipFriends=false,via=p?.via||[]){
   if(u.wall)return {error:'挂在墙面时只能继续攀爬'}
   if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y))return {error:'请在平面图上选择落点'}
   const roof=wallAt(p),end={x:p.x,y:p.y,z:roof?.height||0}
   if(!inBounds(end)||onRelay(end))return {error:'落点超出桌边或位于中继柱内'}
   if(!can(u,end))return {error:'底座必须完整落在同一平面，试试靠内一点'}
   const {to,from,rect}=frame(roof||(u.z?wallAt(u):null),end),a=adapter(u),moveKind=jumpKind(a,short),max=budget(a,moveKind)
   if(E.dist3(u,end)>max+.001)return {error:'直线距离 '+inch(E.dist3(u,end))+' 已超过 '+inch(max)}
   const vertical=E.dist(u,end)<EPS
   if(vertical&&!via.length)via=[{x:u.x,y:u.y,z:(u.z||0)+max/2}]
   if(via.some(q=>![q.x,q.y,q.z].every(Number.isFinite)||q.z<=0||!inBounds(q)))return {error:'空中途经点位置或高度非法'}
   const start=to(u),goal=to(end),unit={...a,...start},units=zone(u,to,end,skipFriends,via)
   const stride=[u,...via,end]
   const terrain=[...walls,...steps.parts].filter(w=>stride.some((p,i)=>i&&E.segmentRect(stride[i-1],p,w,R+.01))).map(rect)
   const bad=E.validPosition(unit,goal,units,terrain)
   if(bad)return {error:bad}
   if(via.length){
     const route=[start,...via.map(to),goal]
     if(route.some((q,i)=>i&&E.dist3(q,route[i-1])<EPS))return {error:'空中途经点不能与相邻点重合'}
     const error=M.validJump(unit,route,units,terrain,max)
     if(error)return {error}
     const path=E.samplePath(route,.049).slice(1).map(from)
     path[path.length-1]=point(end)
     const straight=vertical&&via.every(q=>E.dist(q,u)<EPS)
     const reason=straight?'垂直跳 · 原地落回':a.jetPropulsion?'喷气推进 · 自选轨迹':'跳跃 · 自选轨迹'
     return {...finish(u,moveKind,path,max,reason,roof),via}
   }
   const d=E.dist(start,goal),n=Math.max(18,Math.ceil(d/.04))
   let rise=Math.min(.55,d*.16)
   for(let i=1;i<n;i++){
     const t=i/n,p={x:at('x',start,goal,t),y:at('y',start,goal,t)}
     for(const w of terrain)if(E.pointRect(p,w)<R+.025)
       rise=Math.max(rise,(w.height+.018-at('z',start,goal,t))/(4*t*(1-t)))
   }
   function arc(lift){
     const count=Math.max(18,Math.ceil(d/.17))
     return Array.from({length:count+1},(_,i)=>{
       const t=i/count
       return {x:at('x',start,goal,t),y:at('y',start,goal,t),z:at('z',start,goal,t)+4*t*(1-t)*lift,wall:null}
     })
   }
   let route=arc(rise)
   if(E.pathLength(route)>max+.001&&rise<=.55)route=arc(.04)
   if(E.pathLength(route)>max+.001||M.validJump(unit,route,units,terrain,max)){
     const auto=M.autoJump(unit,start,goal,units,terrain,max)
     if(auto.error)return {error:auto.error}
     if(E.dist3(auto.end,goal)>.001)return {error:'邻近建筑遮挡，请改变跳跃方向'}
     route=auto.waypoints
   }
   const error=M.validJump(unit,route,units,terrain,max)
   if(error)return {error}
   const path=E.samplePath(route,.115).slice(1).map(from)
   path[path.length-1]=point(end)
   return finish(u,moveKind,path,max,(a.superJump?'超级跳':'跳跃')+' · '+name(roof),roof)
 }
 // Suggestions do not grant exceptions. The UI, the AI and manual board
 // clicks all use the same jump and climb validators.
 function destinations(u,max){
   const spots=[],ground=[],near=[]
   const add=(p,t,group=near)=>{
     if(!p||E.dist(u,p)<.1||E.dist3(u,p)>max+.001||!inBounds(p)||onRelay(p)||!can(u,p))return
     if(!group.some(q=>E.dist(q.p,p)<.12))group.push({p,t})
   }
   for(const t of walls){
     if(E.pointRect(u,t)>max||Math.min(t.w,t.h)<2*R)continue
     if(u.z&&inside(u,t,R)){
       for(const f of nearestFaces({...u,z:0},t,R))add(f.p,null,ground)
       continue
     }
     add(rim(t,u,R),t)
     add(rim(t,O,R),t)
     add(world(0,0,t),t)
   }
   near.sort((a,b)=>Number(b.t.kind==='building')-Number(a.t.kind==='building')||
     Number(b.t.tall)-Number(a.t.tall)||E.dist3(u,a.p)-E.dist3(u,b.p))
   const bearing=Math.atan2(-u.y,-u.x)
   for(const diff of [0,.48,-.48,1,-1,1.57,-1.57,Math.PI]){
     for(const d of [max-.45,max*.72,max*.5,max*.33,1.13]){
       const p={x:u.x+d*Math.cos(bearing+diff),y:u.y+d*Math.sin(bearing+diff),z:0}
       add(p,null,ground)
     }
   }
   const first=new Set()
   for(const q of near)if(!first.has(q.t)){first.add(q.t);spots.push(q)}
   return spots.concat(ground,near.filter(q=>!spots.includes(q)))
 }
 function suggestions(u,short=false,climb=[]){
   if(u.wall)return []
   const a=adapter(u),max=budget(a,jumpKind(a,short)),list=[]
   const choices=destinations(u,max)
   let floors=0,roofs=0
   for(const {p,t} of choices){
     if(t?roofs>=3:floors>=3)continue
     if([...climb,...list].some(j=>E.dist(j.path.at(-1),p)<1.02))continue
     const job=jump(u,p,short)
     if(job.error)continue
     list.push(job)
     if(t)roofs++;else floors++
     if(list.length>=5)break
   }
   return list
 }
 function sight(u){
   const foes=nearby(u).filter(v=>v.side!==u.side&&ready(v)&&!v.camo&&!v.wall)
   const open=(a,b)=>!ctx.blocked(a,b)&&(!ctx.calc||ctx.calc(a,b).r!==null)
   const targets=p=>foes.filter(v=>open({...u,...p},v))
   return {
     targets,shots:p=>targets(p).length,
     threats:job=>foes.filter(v=>[point(u),...job.path].some((p,i)=>(
       i%3===0||i===job.path.length)&&open(v,{...u,...p})))
   }
 }
 // One full Order buys no immediate attack. Prefer a short, protected approach
 // that opens useful lanes for the next turn, with time left to descend.
 function highGround(u,jobs,eyes){
   const before=eyes.targets(u),count=before.length
   let top=null,threshold=1.5
   for(const j of jobs){
     const p=j.path.at(-1)
     if(p.wall||p.z<ctx.H+.05)continue
     const lanes=eyes.targets(p)
     if(!lanes.length)continue
     const gained=lanes.filter(v=>!before.includes(v)).length
     const sheltered=lanes.filter(v=>p.z>(v.z||0)+ctx.H&&!u.traits?.limited).length
     const watching=lanes.filter(v=>E.dist(v,O)<5).length
     const currentCover=before.filter(v=>ctx.cover?.(v,u)).length
     if(!gained&&(!sheltered||currentCover>=sheltered))continue
     const exposure=eyes.threats(j)
     const durable=u.hp>1||u.traits?.nwi
     if(exposure.length>(durable?4:3))continue
     const danger=exposure.reduce((n,v)=>{
       // Cover applies only after this Order, never during the climb itself.
       const sv=ctx.calc?.(v,{...u,...p,noCover:true})?.sv??12
       return n+Math.max(.45,Math.min(1.6,sv/12))
     },0)
     if(danger>(durable?4:3.1))continue
     const advantage=Math.min(3,gained)*1.7+Math.min(2,sheltered)*.9+
       Math.min(2,watching)*.8+(count===0?1:0)+Math.min(1,E.dist(u,O)-E.dist(p,O))
     const score=advantage-danger*(durable?.85:1.2)-.65*count-.1*j.cost
     if(score>threshold){
       threshold=score
       top={...j,reason:j.reason+' · 高位射界 '+count+' → '+lanes.length+' · 沿途暴露 '+exposure.length+' 人'}
     }
   }
   return top
 }
 function bestAI(u){
   if(!ready(u)||u.immA||u.immB||u.hidden)return null
   const climbing=climbs(u).jobs
   if(u.wall)return climbing.sort((a,b)=>a.cost-b.cost)[0]||null
   const d=E.dist(u,O),up=(u.z||0)>0
   if(d<2.8&&!up)return null
   const eyes=sight(u),now=eyes.shots(u),a=adapter(u),max=budget(a,jumpKind(a,false))
   const round=Number.parseInt(ctx.turn?.()??1,10)
   const walks=stairs(u),onStair=steps.locate(u)
   if(walks.length){
     // Once on a flight, keep the same destination unless it's time to get
     // back to the relay. Prefer the intermediate landing over an exposed
     // slope when it offers the same field of fire.
     const ascending=onStair&&u.z>0&&u.z<onStair.s.height-EPS?
       round<4&&u.stairWay!==-1:!up
     let chosen=null,score=-Infinity
     for(const job of walks){
       if(job.up!==ascending)continue
       const p=job.path.at(-1),views=eyes.shots(p)
       const progress=E.dist(u,O)-E.dist(p,O)
       const value=(views?2:0)+Math.min(2,views)*.5+progress*.3+
         (job.up?p.z:-p.z)+(job.level==='中层平台'?.74:0)-eyes.threats(job).length*.5
       if(value>score){chosen=job;score=value}
     }
     if(onStair&&u.z>0&&u.z<onStair.s.height-EPS)return chosen||walks[0]
     if(chosen&&((!up&&round<4&&(score>-.55||!now&&score>-1.4))||
       (up&&(!now||round>=4))))return chosen
   }
   if(!up&&round<=3&&climbing.length){
     const high=highGround(u,climbing,eyes)
     if(high)return high
   }
   // Unlike a full-order jump, a short Move over cover keeps the attack.
   // A stationary gun in good cover only crosses for a better lane or a
   // late objective push. A unit on a low platform can step down again.
   if((u.z||0)<=ctx.H+EPS){
     const options=vaults(u),durable=u.hp>1||u.traits?.nwi
     let choice=null,highest=0
     for(const job of options){
       const p=job.end,gain=d-E.dist(p,O)
       if(gain<.4&&(!up||gain<-.4))continue
       const lanes=eyes.shots(p)
       if(!up&&now&&lanes<=now&&round<4&&!(durable&&gain>1.4&&lanes))continue
       if(!up&&p.z&&!lanes)continue
       const risk=eyes.threats(job).length
       if(risk>(durable?3:2)&&round<4)continue
       const score=gain+(up&&!p.z?1:0)+Math.min(2,lanes-now)*1.5+
         (lanes?.9:0)-risk*(durable?.65:1.1)-job.cost*.07
       if(score>highest){choice=job;highest=score}
     }
     if(choice)return {...choice,reason:choice.reason+' · '+(eyes.shots(choice.end)?'移动后开火':'接近中继站')}
   }
   if(!up&&now&&!a.superJump)return null
   // Keep a useful firing lane from a roof, but leave it to contest the point.
   if(up&&now&&d>max+2.8&&round<4)return null
   const advance=p=>d-E.dist(p,O)
   const crosses=p=>walls.some(w=>E.segmentRect(u,p,w,R-.02))
   const score=p=>advance(p)+(p.z>0&&!up?1.2:0)+(up&&!p.z?3:0)
   let best=null,high=up?-Infinity:1
   function rank(job){
     if(job?.error)return
     const p=job.path.at(-1)
     if(p.wall)return
     if(!up&&p.z&&round>=4&&E.dist(p,O)>2.8)return
     if(!up&&job.kind==='climb'&&p.z>ctx.H)return
     const shot=eyes.shots(p)>0
     if(!up&&advance(p)<.35&&!shot)return
     if(!up&&p.z&&!shot){
       const w=walls.find(w=>w.id===job.surface)
       // A blind climb onto an impassable high roof can cause a two-turn
       // up/down loop. Only take it for an actual firing lane.
       if(w&&p.z+Math.min(w.w,w.h)+2*R>max+.001)return
       if(advance(p)<(job.kind==='climb'?.6:1.3))return
     }
     const risk=eyes.threats(job).length
     const n=score(p)+(shot?(job.short?4:1.2):0)+(job.kind==='climb'?.75:0)-risk*(job.short?.66:1.26)-job.cost*.04
     if(n>high){best=job;high=n}
   }
   for(const j of climbing)rank(j)
   const options=destinations(u,max).filter(({p})=>{
     if(up)return p.z<(u.z||0)-.05
     if(advance(p)<.3||(!p.z&&!crosses(p)))return false
     return p.z>1.5||advance(p)>u.move*.6
   }).sort((a,b)=>score(b.p)-score(a.p))
   for(const {p} of options.slice(0,7)){
     let job=jump(u,p,!!a.superJump)
     if(job.error&&a.superJump)job=jump(u,p)
     rank(job)
   }
   if(!best&&up)return climbing[0]||null
   if(best)best.reason+=' · '+(up?'下楼争夺中继站':best.path.at(-1).z?'抢占高位':'跃过路障')
   return best
 }
 function menu(u,submit){
   const {popup,$}=ctx,modal=$('modal'),a=adapter(u),climb=climbs(u),eyes=sight(u),walks=stairs(u)
   const vault=vaults(u),move=budget(a,'move')
   const through=vault.find(j=>!j.end.z),onto=vault.find(j=>j.end.z)
   const low=[through,onto].filter(Boolean)
   if(low.length===1&&vault.length>1)low.push(vault.find(j=>j!==low[0]))
   const max=budget(a,jumpKind(a,false)),extent=max+.85
   const sx=p=>(p.x-u.x)*180/extent+190,sy=p=>(p.y-u.y)*180/extent+190,scale=180/extent
   let candidate=null,choices=[],short=false,mode='jump',via=[]
   popup(`<section id="vertPlanner">
     <header><div><small>VERTICAL MOVEMENT　/　${u.name}</small><strong>翻越、楼梯、攀爬与跳跃</strong></div>
       <button id="vertClose">返回　Esc</button></header>
     ${u.ftId?'<div class="vertTeam">当前只移动所选成员，其余人留在原地。<button id="vertTeam">全组逐人规划</button></div>':''}
     <div class="vert-grid">
       <div><svg id="vertBoard" viewBox="0 0 380 380" aria-label="落点选择图，向上是泛大洋部署区" role="img"></svg>
         <div class="vert-legend"><span>● 己方</span><span>● 敌方</span><span>◎ 预选点</span><span>每格 1″</span></div>
         ${u.wall?'':`<div class="vert-tools">
           <button id="vertAuto">选落点</button><button id="vertVault">手选翻越</button>
           <button id="vertAir">空中途经点</button><button id="vertStraight">垂直跳</button>
           </div>
           <div id="vertControls" hidden>
             <label>离地高度 <input id="vertHeight" type="number" min="0.01" max="24" step="0.1" value="${+((u.z||0)+1.5).toFixed(2)}"> ″</label>
             <button id="vertUndo">撤销一点</button><button id="vertLand">选落点</button>
           </div>
           <p id="vertHelp"></p>`}
       </div>
       <section>
         ${walks.length?`<div class="vert-heading blue">走楼梯 · 短技能 <b>${inch(budget(a,'move'))}</b></div><div id="stairOptions"></div>`:''}
         ${low.length?`<div class="vert-heading blue">翻越 · 短技能 <b>${inch(move)}</b></div><div id="vaultOptions"></div>`:''}
         <div class="vert-heading">攀爬 · 整令 <b>${inch(budget(a,'climb'))}</b></div>
         <div id="climbOptions"></div>
         ${climb.jobs.some(j=>walls.find(w=>w.id===j.surface)?.height>2*R+.02)?`
           <div class="vert-hang"><label>停在离地 <input type="number" id="vertHang" min="${R}" step="0.1" value="1.5"> ″</label>
           <button id="vertHold">选择挂墙</button></div>`:''}
         ${u.wall?'<p>挂墙时不能反应或执行其他技能。请选择继续上攀或下攀。</p>':
           `<div class="vert-heading">${a.superJump?'超级跳':'跳跃'} · ${a.superJump?'<button id="vertLength"></button>':'整令'} <b id="vertBudget"></b></div>
            <div id="jumpOptions"></div>`}
         <div id="vertReading" aria-live="polite"></div>
       </section>
     </div>
     <footer><span id="vertNote">攀爬和跳跃期间均无部分掩护，可能触发 ARO。</span><button id="vertCommit" class="hot" disabled>确认</button></footer>
   </section>`)
   const board=$('vertBoard'),commit=$('vertCommit')
   $('vertClose').onclick=()=>modal.close()
   if($('vertTeam'))$('vertTeam').onclick=()=>ctx.squads.planMenu(u,submit)
   commit.onclick=()=>{if(!candidate?.path)return;modal.close();submit(candidate)}
   if($('vertHold'))$('vertHold').onclick=()=>{
     setMode('jump')
     const options=climbs(u,false,Number($('vertHang').value))
     choose(options.jobs[0]||{error:options.issue||'请选择新的挂墙高度'})
   }
   function setMode(next,keep=false){
     if(u.wall)return
     mode=next
     if(!keep)via=[]
     for(const [key,id] of [['jump','vertAuto'],['vault','vertVault'],['air','vertAir'],['vertical','vertStraight']])
       $(id).setAttribute('aria-pressed',String(mode===key))
     const air=mode==='air',vert=mode==='vertical'
     $('vertControls').hidden=!air&&!vert
     $('vertUndo').hidden=vert
     $('vertLand').hidden=vert
     $('vertUndo').disabled=!via.length
     $('vertLand').disabled=!via.length
     $('vertHelp').textContent=mode==='vault'?'点矮墙顶面站上去，点对侧街面翻越。只计平距，落脚需完整支撑。':
       vert?'调整离地高度，按上升和落回的总距离计算。':
       air?'第 '+(via.length+1)+' 个途经点，设好高度后点击地图。'+(a.jetPropulsion?'喷气推进可在空中转向。':'普通跳跃须保持平面方向。'):
       via.length?'已指定 '+via.length+' 个空中途经点。点地图确定落点。':'点青色台阶步行，点其他表面跳跃。黄圈为推荐路线。'
   }
   function verticalJump(){
     const z=Number($('vertHeight').value)
     if(z<=(u.z||0)+EPS){choose({error:'请指定高于当前位置的高度'});return}
     choose(jump(u,u,short,false,[{x:u.x,y:u.y,z}]))
   }
   function previewAir(){
     setMode('air',true)
     const d=E.pathLength([point(u),...via])
     choose({pending:via.length?'空中 '+via.length+' 点 · 已用 '+inch(d)+'，继续选点或点「选落点」。':'请点地图，指定第一个空中途经点。'})
   }
   // A regular jump may change its slope, never its horizontal heading.
   // Snap subsequent clicks to the ray to avoid sub-pixel alignment issues.
   function onHeading(p){
     const h=!a.jetPropulsion&&via.find(q=>E.dist(q,u)>.001)
     if(!h)return p
     const x=h.x-u.x,y=h.y-u.y,k=((p.x-u.x)*x+(p.y-u.y)*y)/(x*x+y*y)
     return {x:u.x+k*x,y:u.y+k*y}
   }
   if(!u.wall){
     $('vertAuto').onclick=()=>{setMode('jump');choose({pending:'请点地图选择跳跃落点或楼梯。'})}
     $('vertVault').onclick=()=>{setMode('vault');choose({pending:'选择本段落脚位置 · 移动 '+inch(move)})}
     $('vertStraight').onclick=()=>{
       setMode('vertical')
       $('vertHeight').value=+((u.z||0)+budget(a,jumpKind(a,short))/2).toFixed(4)
       verticalJump()
     }
     $('vertHeight').oninput=()=>{if(mode==='vertical')verticalJump()}
     $('vertAir').onclick=previewAir
     $('vertUndo').onclick=()=>{via.pop();previewAir()}
     $('vertLand').onclick=()=>{setMode('jump',true);choose({pending:'请点地图，选择完整支撑底座的落点。'})}
   }
   function refresh(){
     setMode('jump')
     const cap=budget(a,jumpKind(a,short))
     if(!u.wall)$('vertBudget').textContent=inch(cap)
     if(a.superJump&&!u.wall){
       const toggle=$('vertLength')
       toggle.textContent=short?'短技能 ⇄':'整令 ⇄'
       toggle.onclick=()=>{short=!short;refresh()}
     }
     const initial=[...walks,...low,...climb.jobs]
     choices=[...initial,...suggestions(u,short,initial).slice(0,Math.max(2,6-initial.length))]
     const items=kind=>choices.map((j,i)=>j.kind===kind?`<button data-vchoice="${i}">${i+1} · ${heading(u,j.path.at(-1))} ${j.kind==='jump'?name(walls.find(w=>w.id===j.surface)):j.reason}<b>${inch(j.cost)}</b></button>`:'').join('')
     $('climbOptions').innerHTML=items('climb')||'<p>'+climb.issue+'</p>'
     if(walks.length)$('stairOptions').innerHTML=items('stairs')
     if(low.length)$('vaultOptions').innerHTML=items('vault')
     if(!u.wall)$('jumpOptions').innerHTML=items('jump')||'<p>未找到推荐落点，还可以手选。</p>'
     for(const b of modal.querySelectorAll('[data-vchoice]'))b.onclick=()=>{setMode('jump');choose(choices[Number(b.dataset.vchoice)])}
     choose(choices[0]||{error:'请点地图选择落点'})
   }
   function draw(job,miss){
     const cap=budget(a,jumpKind(a,short))
     const coords=p=>sx(p)+','+sy(p)
     let svg=`<defs><pattern id="vGrid" x="190" y="190" width="${scale}" height="${scale}" patternUnits="userSpaceOnUse"><path d="M0 ${scale}V0H${scale}" fill="none" stroke="#87bbd33c"/></pattern></defs>
       <rect x="${sx({x:-24})}" y="${sy({y:-24})}" width="${scale*48}" height="${scale*48}" fill="#193945" stroke="#e9cb85"/>
       <rect width="380" height="380" fill="url(#vGrid)"/>
       <circle cx="${sx(O)}" cy="${sy(O)}" r="${2.8*scale}" fill="#deb85922" stroke="#ffca58"/>
       <circle cx="${sx(O)}" cy="${sy(O)}" r="${.64*scale}" fill="#cc964e"/>`
     for(const t of walls){
       const x=sx({x:t.cx}),y=sy({y:t.cy}),l=t.w*scale,h=t.h*scale
       if(Math.abs(x-190)>200+l+h||Math.abs(y-190)>200+l+h)continue
       svg+=`<rect x="${x-l/2}" y="${y-h/2}" width="${l}" height="${h}" fill="${t.kind==='building'?'#496578':'#344d57'}" stroke="${t.id===job.surface?'#ffce70':'#76919d'}" stroke-width="1.5" transform="rotate(${-t.rot*180/Math.PI},${x},${y})"/>
         <text x="${x}" y="${y-1}" fill="#eef8fa">${+t.height.toFixed(2)}″</text>`
       if(t.name)svg+=`<text x="${x}" y="${y+14}" fill="#cbdeed">${t.name}</text>`
     }
     for(const s of steps.all){
       const x=sx({x:s.cx}),y=sy({y:s.cy}),w=s.w*scale,h=s.h*scale
       if(Math.abs(x-190)>200+h||Math.abs(y-190)>200+h)continue
       svg+=`<g data-stair="${s.id}" transform="translate(${x},${y}) rotate(${-s.rot*180/Math.PI})">
         <rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" fill="#215761" stroke="${job.stairs===s.id?'#ffce70':'#5ff2e8'}" stroke-width="1.5"/>
         ${s.parts.map(p=>`<path d="M${-w/2} ${h/2-p.hi*scale}h${w}" stroke="#6ac0c1"/>`).join('')}
         <path d="M-7 0L0 -6L7 0M-7 7L0 1L7 7" fill="none" stroke="#8ffff6" stroke-width="2"/></g>`
     }
     if(!u.wall)svg+=`<circle cx="190" cy="190" r="${scale*(job.kind==='stairs'||job.kind==='vault'||mode==='vault'?move:cap)}" stroke="#5fcad3" stroke-dasharray="4 4" fill="none"/>`
     for(const v of [...nearby(u),u]){
       svg+=`<circle cx="${sx(v)}" cy="${sy(v)}" r="${widthOf(v)*scale}" fill="${v.side?'#d55145':'#26a5ba'}" stroke="${v===u?'#fff':'#afcbd3'}" opacity="${ready(v)?1:.5}"/><text x="${sx(v)}" y="${sy(v)+.5}" fill="white">${v.camo?'?':v.slot+1}</text>`
     }
     if(job.path){
       const end=job.path.at(-1)
       svg+=`<polyline points="${[u,...job.path].map(coords).join(' ')}" fill="none" stroke="#ffcf67" stroke-width="2.3"/>
         <circle cx="${sx(end)}" cy="${sy(end)}" r="${R*scale}" fill="#fad05b48" stroke="#ffcb62" stroke-width="2.6"/>`
     }
     if(miss)svg+=`<circle cx="${sx(miss)}" cy="${sy(miss)}" r="${R*scale}" stroke="#ff826b" fill="#fb655532"/>`
     if(via.length){
       const h=!a.jetPropulsion&&via.find(q=>E.dist(q,u)>.001)
       if(h)svg+=`<path d="M190 190 l${(h.x-u.x)*380/E.dist(h,u)} ${(h.y-u.y)*380/E.dist(h,u)}" stroke="#72f3fe" stroke-dasharray="4 4"/>`
       svg+=`<polyline points="${[u,...via].map(coords).join(' ')}" fill="none" stroke="#6fead8" stroke-width="2.2"/>`
       for(const p of via)svg+=`<circle cx="${sx(p)}" cy="${sy(p)}" r="5" stroke="#69f7e9" fill="#17628c"/><text x="${sx(p)}" y="${sy(p)-11}" fill="#fafbef">${inch(p.z)}</text>`
     }
     choices.forEach((j,i)=>{
       const p=j.path.at(-1),x=sx(p),y=sy(p)
       if(u.wall&&job!==j||mode!=='jump'||via.length)return
       if(job!==j&&choices.some((other,k)=>(other===job||k<i)&&E.dist(other.path.at(-1),p)*scale<10))return
       svg+=`<g data-vmarker="${i}"><circle cx="${x}" cy="${y}" r="8.6" fill="${job===j?'#ffce70':'#173440'}" stroke="#ffcb58"/><text x="${x}" y="${y+.4}" fill="${job===j?'#10252d':'#ffcb58'}">${i+1}</text></g>`
     })
     board.innerHTML=svg+'<text x="190" y="12" fill="#d5edee">↑　泛大洋</text>'
   }
   function choose(job,p=null){
     candidate=job
     draw(job,job.error?p:null)
     for(const b of modal.querySelectorAll('[data-vchoice]'))b.setAttribute('aria-pressed',choices[+b.dataset.vchoice]===job?'true':'false')
     commit.disabled=!job.path
     $('vertNote').textContent=job.kind==='stairs'?'楼梯按斜面计费，可在梯段或平台停留。移动后可按 F 瞄准。':
       mode==='vault'||job.kind==='vault'?'翻越不计升降距离。可按 F 沿途射击，敌人也可向高处的你反应。':'攀爬和跳跃期间均无部分掩护，可能触发 ARO。'
     const reading=$('vertReading')
     if(job.pending){
       reading.textContent=job.pending
       commit.textContent='待选落点'
       return
     }
     if(job.error){
       reading.innerHTML='<span class="red">'+job.error+'</span>'
       commit.textContent='确认落点'
       return
     }
     const end=job.path.at(-1),threats=eyes.threats(job),path=[point(u),...job.path]
     const top=Math.max(...path.map(p=>p.z))
     let d=0
     const along=path.map((p,i)=>d+=i?E.dist(p,path[i-1]):0)
     const trace=path.map((p,i)=>(9+236*(d>EPS?along[i]/d:.5))+','+(53-45*p.z/Math.max(1,top))).join(' ')
     reading.innerHTML=`<b class="gold">${job.reason}</b>　${inch(job.cost)} / ${inch(job.max)}
       <svg viewBox="0 0 255 58" role="img" aria-label="水平距离与高度剖面">
         <path d="M9 4V53H247" stroke="#4e7184" fill="none"/>
         <polyline points="${trace}" fill="none" stroke="#67e1df" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.25"/>
       </svg>
       高度 ${inch(u.z||0)} → ${inch(end.z)}　最高 ${inch(top)}
       <div class="${threats.length?'red':''}">沿途敌方射界预估　${threats.length} 人${end.wall?' · 终点挂墙':''}</div>`
     commit.textContent=job.kind==='vault'?'确认翻越':job.kind==='stairs'?'走楼梯':job.kind==='jump'?'确认跳跃':'确认攀爬'
   }
   board.onclick=e=>{
     const mark=e.target.closest('[data-vmarker]')
     if(mark){choose(choices[+mark.dataset.vmarker]);return}
     if(u.wall)return
     const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse())
     const click={x:u.x+(q.x-190)/scale,y:u.y+(q.y-190)/scale}
     const p=onHeading(E.dist(click,u)<.10?point(u):click)
     if(mode==='vertical')return
     if(mode==='air'){
       const z=Number($('vertHeight').value),next={...p,z}
       const cap=budget(a,jumpKind(a,short))
       if(!inBounds(p)||z<=0||E.pathLength([point(u),...via,next])>=cap-EPS){
         choose({error:'途经点出界、无高度或没有足够距离落地'},p)
         return
       }
       via.push(next);previewAir();return
     }
     const stair=steps.hit(p)
     if(stair&&!via.length&&mode!=='vault'){
       const walk=steps.route(u,stair.s,stair.t,budget(a,'move'),can)
       choose(walk||{error:'楼梯入口被挡或距离不足，先走到梯脚或屋顶入口。'},p)
       return
     }
     const t=wallAt(p)
     // Narrow cover is only a few pixels wider than a base. Clicking anywhere
     // on that top selects the nearest fully supported base centre.
     const hit=t?rim(t,p,R):p
     if(!hit){choose({error:'这里比底座更窄，不能落脚'},p);return}
     if(mode==='vault'){
       choose(vaultSegment(u,u,hit,move,true)||{error:'沿途没有可翻越的矮障碍，请换个落点。'},p)
       return
     }
     if(via.length&&E.dist(click,u)<.10){hit.x=u.x;hit.y=u.y}
     choose(jump(u,hit,short,false,via),p)
   }
   refresh()
 }
 return {alleys,autoCross,menu,bestAI,can,jump,climbs,suggestions,stepPoint,stairs,vaultToward,vaultSegment,vaults}
}
