// The step geometry is shared with solo movement. A synchronized frame may
// be stationary, so keep traversal cost separate from the sampled position.
import {widthOf,bodyHeight,reach} from './scale.js'
import * as JM from './rules2d/joint-movement.js'
import {budget} from './rules2d/movement.js'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const metric=(a,b)=>Math.hypot(dist(a,b),(a.z||0)-(b.z||0))
const skill=(u,k)=>u.skills?.find(v=>v.name===k)
const bonus=(u,k)=>Number(skill(u,k)?.mod?.[0])/2.5||undefined
const profile=u=>({...u,mov:u.move,mov2:u.second,superJump:!!u.superJump||!!skill(u,'Super-Jump'),climbingPlus:!!skill(u,'Climbing Plus'),
  jumpBonus:bonus(u,'Jump'),climbBonus:bonus(u,'Climb'),superJumpBonus:bonus(u,'Super-Jump')})
export const capacity=(u,kind='move',firstKind='move',second=false)=>budget(profile(u),{moveKind:kind,firstKind,secondMove:second})
export const motionOptions=(u,kind,spent)=>JM.choices(profile(u),kind,{spent})
export const canContinue=(modes)=>JM.hasSecond({memberFirst:modes},Object.keys(modes))
export const fullAction=k=>JM.whole(k)

export function resample(ctx,u,from,job,foes,motion){
 const start={x:from.x,y:from.y,z:from.z||0}
 const out=[],r=widthOf(u),H=bodyHeight(u)
 let cost=0,a=start
 for(const [i,b] of job.path.entries()){
   const count=Math.max(1,Math.ceil(metric(a,b)/.0499))
   const vault=!!b.vault||motion==='vault'&&job.kind==='vault'&&b.vault!==false
   const payment=(vault?dist(a,b):metric(a,b))/count
   for(let j=1;j<=count;j++){
     const k=j/count
     const p={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,z:(a.z||0)+((b.z||0)-(a.z||0))*k,
       wall:b.wall||null,wallSide:b.wallSide||null,motion:vault?'vault':motion,cost:payment}
     if(vault)p.vault=true
     if(Math.max(Math.abs(p.x),Math.abs(p.y))>24-r+.000001||Math.hypot(p.x,p.y)<.64+r-.000001&&p.z<1.91||
       ctx.cyber?.blocks?.(u,p))return {error:'中继柱、中继器或桌边阻挡了轨迹',at:p}
     const last=i===job.path.length-1&&j===count
     for(const v of foes)if(p.z<(v.z||0)+(v.prone?3/25.4:bodyHeight(v))-.000001&&(v.z||0)<p.z+H-.000001&&dist(p,v)<reach(u,v)+(last&&!v.camo?-.000001:.000001)){
       return {error:'轨迹穿过敌方轮廓，需调整落点',at:p}
     }
     out.push(p);cost+=payment
   }
   a=b
 }
 const end=out.at(-1)
 return !end?{error:'没有可执行的移动'}:{out,cost,end}
}

export function verticalPlan(ctx,row,settings,kind,foes){
 const {u,origin}=row
 const v=ctx.vertical
 const mode=settings?.kind||kind
 const options=motionOptions(u,kind)
 const point=settings?.points?.at(-1)
 row.budget=capacity(u,kind)
 row.kind='idle'
 if(mode!=='idle'&&!options.includes(mode)){row.error='必须与队长声明同类移动，或待机';return row}
 if(mode==='idle'||row.fixed){
   if(row.fixed&&mode!=='idle'&&point)row.error=row.fixed+' · 只能待机'
   return row
 }
 if(kind==='climb')row.choices=v?.climbs?.(u,true)
 if(!point&&settings?.choice==null)return row
 if(kind==='jump'&&settings.points.length!==1){row.error='跳跃只能指定一个落点';return row}
 const variants=kind==='climb'&&settings.hang!=null?v.climbs(u,true,settings.hang):row.choices
 const job=kind==='climb'?variants?.jobs?.[settings.choice??0]:v?.jump?.(u,point,mode==='superjump',true)
 if(!job||job.error){
   row.error=job?.error||variants?.issue||'该位置不能执行此动作';row.invalid=point
   return row
 }
 const route=resample(ctx,u,origin,job,foes,kind)
 if(route.error){row.error=route.error;row.invalid=route.at;return row}
 row.end=route.end;row.route.push(...route.out)
 row.distance=route.cost;row.budget=job.max;row.kind=kind==='jump'&&job.short?'superjump':mode
 if(row.distance>row.budget+.001)row.error='轨迹超过移动上限'
 row.points=[row.end]
 if(!row.end.wall)row.facing=settings.facing??(dist(row.end,u)>.0001?Math.atan2(row.end.y-u.y,row.end.x-u.x)*180/Math.PI:row.facing)
 if(!Number.isFinite(row.facing))row.error='朝向无效'
 return row
}

// Snap an ordinary endpoint to a valid Climb contact, with no change to
// the order itself. This avoids trying to hit a 0.002" tolerance by hand.
export function wallContact(ctx,u,p){
 const R=widthOf(u)
 let best=null,gap=.22
 for(const t of ctx.walls||[]){
   const top=Math.abs((u.z||0)-t.height)<.002
   const dx=p.x-t.cx,dy=p.y-t.cy,x=dx*t.cs-dy*t.sn,y=dx*t.sn+dy*t.cs
   const X=t.w/2-R,Y=t.h/2-R,B=top?0:2*R+.00001
   if(X<0||Y<0)continue
   const bound=(n,h)=>Math.min(h,Math.max(-h,n))
   for(const [a,b] of [[Math.sign(x)*(X+B),bound(y,Y)],[bound(x,X),Math.sign(y)*(Y+B)]]){
     const d=Math.hypot(a-x,b-y)
     if(d>=gap)continue
     const q={x:t.cx+a*t.cs+b*t.sn,y:t.cy-a*t.sn+b*t.cs,z:u.z||0}
     if(!ctx.vertical?.can?.(u,q))continue
     if(!ctx.vertical.climbs({...u,...q},true).jobs.length)continue
     best=q;gap=d
   }
 }
 return best||p
}
