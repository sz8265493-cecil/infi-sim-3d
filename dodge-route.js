import {widthOf,reach,bodyHeight} from './scale.js'
import {dist,dist3} from './rules2d/engine.js'
import {bearing} from './vision.js'
const pos=p=>({x:p.x,y:p.y,z:p.z||0})
const bad=error=>({error})
// One route validator for manual movement, AI and commit-time checks. Rebuild
// from actual current positions, including earlier successful dodges.
export function dodgeRoute(ctx,u,goals=[],stationary=false){
 const {can,vertical,R,living}=ctx,route=[{...pos(u),d:0}]
 const max=stationary?0:u.evade/(u.prone?2:1)
 const foes=living(1-u.side).filter(v=>!v.hidden&&!v.camo)
 const touching=p=>foes.some(v=>Math.abs((v.z||0)-p.z)<.03&&dist(p,v)<=reach(u,v)+.0001)
 let cost=0
 for(const end of goals){
  const from=route.at(-1)
  if(!Number.isFinite(end?.x)||!Number.isFinite(end.y))return bad('请在地图上选择落点')
  const d=dist(from,end)
  if(d<.00001)continue
  if(cost+d>max+.00001)return bad('超出闪避距离，请选更近的位置')
  if(cost&&touching(from))return bad('已接敌，移动到此结束')
  const vault=vertical?.vaultSegment?.(u,from,end,max-cost,true)
  // A high wall may flank a legal alley. In that case validate transit below.
  if(vault?.path){
   for(const p of vault.path){
    cost+=dist(route.at(-1),p)
    route.push({...pos(p),d:cost,vault:true})
   }
   continue
  }
  const steps=Math.ceil(d/.04)
  for(let i=1;i<=steps;i++){
   const prev=route.at(-1),xy={x:from.x+(end.x-from.x)*i/steps,y:from.y+(end.y-from.y)*i/steps}
   const p=vertical?.stepPoint?vertical.stepPoint({...prev,s:u.s},xy,i<steps?u:null):{...xy,z:prev.z}
   if(!p||dist(p,xy)>.001||!can(u,p,i<steps))return bad('路线受阻或落点被占，请换点或分段绕行')
   cost+=dist3(prev,p)
   if(cost>max+.00001)return bad('计入高差后超出闪避距离')
   if(i<steps&&touching(p)&&!touching(prev))return bad('接敌后必须停步')
   route.push({...pos(p),d:cost})
  }
 }
 return {route,cost,end:route.at(-1)}
}
export function snapContact(ctx,u,from,p){
 for(const v of ctx.living(1-u.side)){
  if(v.camo||v.hidden||Math.abs((v.z||0)-from.z)>.03||dist(v,p)>reach(u,v))continue
  const d=dist(v,from)
  if(d>0)return {x:v.x+(from.x-v.x)*reach(u,v)/d,y:v.y+(from.y-v.y)*reach(u,v)/d}
 }
 return p
}
export function chooseDodge(ctx,u,threat,stationary){
 const foes=ctx.living(1-u.side).filter(t=>!t.hidden&&!t.camo)
 threat=threat&&!threat.hidden&&!threat.camo?threat:foes[0]
 if(!threat)return {goals:[],facing:u.facing}
 const start=pos(u),inMelee=ctx.engaged(u).length>0
 const assault=!inMelee&&u.i===1&&u.cc>=threat.cc&&foes.includes(threat)
 let best=-Infinity,goals=[]
 function tryPoint(p){
  if(p&&Math.max(Math.abs(p.x),Math.abs(p.y))>24-widthOf(u))return
  const plan=p?[p]:[],result=dodgeRoute(ctx,u,plan,stationary)
  if(result.error)return
  const b=result.end,melee=foes.some(t=>ctx.contact(b,t))
  const danger=foes.filter(t=>!ctx.blocked(t,{...b,id:u.id})).length
  const score=12*ctx.blocked(threat,b)+6*ctx.cover(threat,b)-danger*3+
   (Math.hypot(b.x,b.y)<2.8?5:0)+.64*result.cost+(melee?(assault?40:-35):0)+
   (u.i===1&&!inMelee?-dist(threat,b):dist(threat,b)*.48)
  if(score>best){best=score;goals=plan}
 }
 tryPoint(null)
 if(!stationary){
  if(assault)tryPoint(snapContact(ctx,u,start,threat))
  for(let k=0;k<24;k++)for(let d=u.evade;d>=.5;d-=.5)
   tryPoint({x:u.x+Math.cos(k*Math.PI/12)*d,y:u.y+Math.sin(k*Math.PI/12)*d})
 }
 return {goals,facing:bearing(goals.at(-1)||u,threat)}
}
