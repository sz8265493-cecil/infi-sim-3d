import {widthOf,bodyHeight} from './scale.js'
import {segmentRect,rayBox,rayCylinder,pointRect} from './rules2d/engine.js'
import {down,present} from './life.js'

// Measurements in table inches. The visual mesh, gun, animation rig and
// camera position never enter the line-of-fire computation.
export const radius=12.5/25.4
const half=1.5/25.4, square=2*half, eps=.000001
export const stature=u=>down(u)||u.prone?square:bodyHeight(u)
const offsets=[[0,0],[0,1],[0,-1],[1,0],[-1,0],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707]]
const profiles=new Map()
function edgesFor(radius){
 if(profiles.has(radius))return profiles.get(radius)
 const edges=[0,1,-1,.5,-.5].map(t=>{
 const d=t*(radius-half)
 return [d,Math.sqrt(Math.max(0,radius*radius-(Math.abs(d)+half)**2))]
})
 profiles.set(radius,edges);return edges
}
const slices=walls=>[...walls,...(walls.stairs||[]).flatMap(s=>s.parts)]
export function makeSight(walls,troops){
 const all=slices(walls)
 return function obstructed(a,b){
  const radius=Math.max(widthOf(a),widthOf(b))
  const az=a.z||0,bz=b.z||0,at=az+stature(a),bt=bz+stature(b)
  const floor=Math.min(az,bz),top=Math.max(at,bt),clearance=Math.min(at,bt)-square
  const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1,ex=dx/l,ey=dy/l
  const solids=[],models=[]
  for(const w of all){
   if(w.height<=floor+eps||(w.bottom||0)>=top||!segmentRect(a,b,w,radius))continue
   if(!w.openings?.length&&!(w.bottom>floor)&&w.height>=top&&w.w>2*radius&&w.h>2*radius&&segmentRect(a,b,w,-radius))return true
   solids.push(w)
  }
  for(const v of troops){
   if(v===a||v===b||v.id!=null&&(v.id===a.id||v.id===b.id)||v.moving||v.hidden||v.camo||!present(v))continue
   const x=v.x-a.x,y=v.y-a.y,along=x*ex+y*ey
   if(along<=-.001||along>=l+.001||Math.abs(y*ex-x*ey)>radius+widthOf(v))continue
   const z=v.z||0
   if(z+stature(v)<=floor||z>=top)continue
   models.push({s:v.s??2,x:v.x,y:v.y,z,prone:!!v.prone||down(v)})
  }
  if(!solids.length&&!models.length)return false
  // Low obstacles can only be ignored when the highest complete patch
  // clears all of them and there is no other blocker above that patch.
  if(!models.length&&solids.every(w=>w.height<=clearance+eps))return false
  function open(src,x,y,z){
   const dst={x,y,z}
   return !solids.some(w=>rayBox(src,dst,w))&&!models.some(m=>rayCylinder(src,dst,m))
  }
  function lane(p,q,k){
   const radius=widthOf(p),edges=edgesFor(widthOf(q))
   const bottom=q.z||0,high=bottom+stature(q),px=-ey*k,py=ex*k
   // All four corners and centre must share one origin. Both lateral
   // edges fit inside the round base, including on the near-facing rim.
   const levels=[high-half]
   if(high-bottom>square+eps)levels.push(bottom+half,(bottom+high)/2)
   const heights=[(p.z||0)+stature(p)-eps]
   if(solids.some(w=>w.bottom>floor||w.openings?.length)||models.some(m=>m.z>floor))
     heights.push((p.z||0)+eps,(p.z||0)+stature(p)/2)
   for(const h of heights)for(const [f,t] of offsets){
    const src={x:p.x+radius*(ex*k*f+px*t),y:p.y+radius*(ey*k*f+py*t),z:h}
    for(const [d,n] of edges){
     const x=q.x+px*d-k*ex*n,y=q.y+py*d-k*ey*n
     for(const z of levels){
      if(open(src,x,y,z)&&open(src,x+px*half,y+py*half,z-half)&&open(src,x-px*half,y-py*half,z-half)&&
         open(src,x+px*half,y+py*half,z+half)&&open(src,x-px*half,y-py*half,z+half))return true
     }
    }
   }
   return false
  }
  return !lane(a,b,1)&&!lane(b,a,-1)
 }
}
// Partial cover only affects a valid shot. Test the part of the target
// obscured by scenery actually touching it, from the chosen firing point.
export function makeCover(walls){
 const all=slices(walls)
 return (a,b)=>{
  if(b.noCover||b.wall||b.skillNoCover)return false
  const radius=widthOf(b)
  const low=b.z||0,high=low+stature(b),eye=(a.z||0)+stature(a)
  const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1,ex=dx/l,ey=dy/l
  const src={x:a.x+ex*widthOf(a),y:a.y+ey*widthOf(a),z:eye-eps}
  for(const w of all){
   if(pointRect(b,w)>radius+.001)continue
   if(Math.abs(w.height-low)<.001&&low>eye+eps&&pointRect(b,w)<eps)return true
   if(w.height<=low+eps||(w.bottom||0)>=high-eps)continue
   for(const f of [0,1,-1,.707,-.707]){
    const d=radius*f,n=Math.sqrt(Math.max(0,radius*radius-d*d))
    const x=b.x-ey*d-ex*n,y=b.y+ex*d-ey*n
    if(rayBox(src,{x,y,z:low+eps},w)||w.bottom>low&&rayBox(src,{x,y,z:high-eps},w))return true
   }
  }
  return false
 }
}
