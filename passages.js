import {widthOf,reach,bodyHeight} from './scale.js'
// Clearance between facing terrain edges in world space. Endpoints,
// enemy bases, repeaters and the relay always require the full footprint.
import {pointRect,dist} from './rules2d/engine.js'
const eps=1e-6
const dot=(a,b)=>a.x*b.x+a.y*b.y
const add=(a,v,d)=>({x:a.x+v.x*d,y:a.y+v.y*d})
const diff=(a,b)=>({x:a.x-b.x,y:a.y-b.y})
export function passages(ctx){
 const {walls,R,troops,present,H}=ctx
 const faces=walls.flatMap(w=>{
  const c={x:w.cx,y:w.cy},a={x:w.cs,y:-w.sn},b={x:w.sn,y:w.cs}
  return [[a,w.w,w.h],[b,w.h,w.w]].flatMap(([v,d,l])=>[1,-1].map(sign=>{
   const n={x:v.x*sign,y:v.y*sign}
   return {c:add(c,n,d/2),n,t:{x:-n.y,y:n.x},r:l/2,w}
  }))
 })
 const lanes=[]
 for(const [i,a] of faces.entries())for(const b of faces.slice(i+1)){
  const product=dot(a.n,b.n)
  if(a.w===b.w||product>-.86)continue
  const v=diff(b.c,a.c),t=dot(v,a.t)
  const lo=Math.max(-a.r,t+product*b.r),hi=Math.min(a.r,t-product*b.r)
  if(hi<lo+eps)continue
  const width=s=>dot(diff(b.c,add(a.c,a.t,s)),b.n)/product
  if(Math.max(width(lo),width(hi))<R-eps||Math.min(width(lo),width(hi))>=2*R+eps)continue
  lanes.push({a,b,lo,hi,width})
 }
 function allows(u,p){
  const z=p.z??u.z??0
  if(z!==0||u.wall)return false
  for(const {a,b,lo,hi,width} of lanes){
   if(a.w.height<=z+eps||b.w.height<=z+eps)continue
   const d=diff(p,a.c),s=dot(d,a.t)
   if(s<lo-R||s>hi+R)continue
   const gap=width(Math.max(lo,Math.min(s,hi)))
   if(gap<R-eps||gap>=2*R+eps||dot(d,a.n)<R/2-eps||dot(diff(p,b.c),b.n)<R/2-eps)continue
   if(walls.some(w=>w!==a.w&&w!==b.w&&w.height>z+eps&&pointRect(p,w)<R-eps))continue
   if(troops.some(t=>!t.hidden&&t.side!==u.side&&present(t)&&Math.abs((t.z||0)-z)<H&&dist(t,p)<reach(u,t)+eps))continue
   return true
  }
  return false
 }
 function cross(u,v,max,canStop){
  if(!lanes.length||u.z||u.wall)return null
  const isClear=p=>Math.max(Math.abs(p.x),Math.abs(p.y))<=24-R+eps&&Math.hypot(p.x,p.y)>=.64+R-eps&&
   !ctx.cyber?.blocks?.(u,p)&&!troops.some(t=>!t.hidden&&present(t)&&t.side!==u.side&&Math.abs(t.z||0)<H&&dist(t,p)<=reach(u,t)+eps)
  const path=[]
  let entered=false
  const steps=Math.ceil(max/.025)
  for(let i=1;i<=steps;i++){
   const d=Math.min(i*.025,max),p={...add(u,v,d),z:0,narrow:true}
   if(!isClear(p))return null
   path.push(p)
   if(canStop(u,p)){
    if(entered){
     if(troops.some(t=>!t.hidden&&t.id!==u.id&&present(t)&&Math.abs(t.z||0)<H&&dist(t,p)<reach(u,t)-eps))return null
     return {kind:'passage',path,cost:d,end:p}
    }
    if(d>.5)return null
   }else if(allows(u,p))entered=true
   else return null
  }
  return null
 }
 // A half-base slot has zero lateral tolerance at exactly 12.50 mm.
 // Charge the small centering displacement and check its whole segment.
 function align(u,v,max,canStop){
  for(const {a,b,lo,hi,width} of lanes){
   const k=dot(v,a.t)
   if(Math.abs(k)<.97)continue
   const sign=Math.sign(k),entry=sign>0?lo:hi
   const d=diff(u,a.c),s=dot(d,a.t),lead=sign*(entry-s)
   if(lead<0||lead>R+.45)continue
   const gap=width(entry)
   if(gap<R-eps||gap>=2*R+eps)continue
   const drift=gap/2-dot(d,a.n)
   if(Math.abs(drift)>.24)continue
   const pre=[],n=Math.ceil(Math.abs(drift)/.025)
   for(let i=1;i<=n;i++){
    const p={...add(u,a.n,drift*i/n),z:0,narrow:true}
    if(!canStop(u,p)||ctx.cyber?.blocks?.(u,p)||Math.hypot(p.x,p.y)<.64+R||
       troops.some(t=>!t.hidden&&t.id!==u.id&&present(t)&&Math.abs(t.z||0)<H&&dist(t,p)<=reach(u,t)+eps))break
    pre.push(p)
   }
   if(pre.length!==n)continue
   const move=cross({...u,...pre.at(-1)},{x:a.t.x*sign,y:a.t.y*sign},max-Math.abs(drift),canStop)
   if(move)return {...move,path:pre.concat(move.path),cost:move.cost+Math.abs(drift)}
  }
  return null
 }
 // At a corner there need not be two parallel wall faces. Test a
 // half-width swept disk only in a real bottleneck. All intervening enemy
 // models, scenery outside the gap, and both end positions retain full size.
 function corner(u,v,max,canStop){
  if(u.z||u.wall||max<.1)return null
  const near=walls.filter(w=>w.height>0&&pointRect(u,w)<2.4*R+.75)
  if(!near.length)return null
  const rim=24-Math.max(Math.abs(u.x),Math.abs(u.y))
  if(near.length<2&&rim>2*R+.45)return null
  const others=troops.filter(t=>!t.hidden&&t.id!==u.id&&present(t)&&(t.z||0)<H)
  const safe=(p,stop)=>!ctx.cyber?.blocks?.(u,p)&&Math.hypot(p.x,p.y)>=.64+R&&
   !others.some(t=>(stop||t.side!==u.side)&&dist(t,p)<reach(u,t)+(t.side===u.side?-eps:eps))
  // A fan of small course corrections makes oblique WASD approaches usable.
  // Require forward progress; never route backwards or across a single wall.
  const directions=[0,.09,-.09,.21,-.21,.36,-.36,.53,-.53]
  for(const turn of directions){
   const dir={x:Math.cos(turn)*v.x-Math.sin(turn)*v.y,y:Math.sin(turn)*v.x+Math.cos(turn)*v.y}
   let entered=false
   const path=[]
   for(let i=1;i<=Math.ceil(max/.025);i++){
    const cost=Math.min(i*.025,max)
    const p={...add(u,dir,cost),z:0,narrow:true}
    if(!safe(p,false))break
    const edge=24-Math.max(Math.abs(p.x),Math.abs(p.y))
    if(edge<R/2-eps)break
    path.push(p)
    const full=edge>=R-eps&&canStop(u,p)
    if(full){
     if(entered){
      if(!safe(p,true))break
      return {kind:'passage',end:p,path,cost}
     }
     if(cost>.51)break
     continue
    }
    const gaps=walls.filter(w=>w.height>0&&pointRect(p,w)<2*R+eps)
    if(gaps.some(w=>pointRect(p,w)<R/2-eps)||!gaps.length)break
    // Require opposing normals, not two obstacles on the same side.
    const vectors=gaps.map(w=>{
     const dx=p.x-w.cx,dy=p.y-w.cy
     const outside=(x,r)=>Math.sign(x)*Math.max(0,Math.abs(x)-r)
     const x=outside(dx*w.cs-dy*w.sn,w.w/2),y=outside(dx*w.sn+dy*w.cs,w.h/2)
     return {x:w.cs*x+w.sn*y,y:-w.sn*x+w.cs*y}
    })
    for(const axis of ['x','y'])if(24-Math.abs(p[axis])<2*R)vectors.push({x:0,y:0,[axis]:-Math.sign(p[axis])*(24-Math.abs(p[axis]))})
    if(!vectors.some((a,i)=>vectors.slice(i+1).some(b=>dot(a,b)<-.22*Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y))))break
    entered=true
   }
  }
  return null
 }
 return {lanes,allows,cross,align,corner}
}
