// Presentation only. Map coordinates are (x,y,z up), camera vectors (x,y up,z).
import {Vector3} from 'three'
import {rayBox,pointRect,rayCylinder} from './rules2d/engine.js'
import {widthOf,bodyHeight} from './scale.js'
import {down} from './life.js'
const cache=new WeakMap()
const v=(...a)=>new Vector3(...a)
export const deck=u=>u.z||(Math.hypot(u.x,u.y)<2.82?.09:0)
export const visualHeight=u=>{
 if(u.point)return .52
 const h=bodyHeight(u),flat=u.prone||down(u)?1:Math.min(1,u.fall||0)
 return h*(1-flat)+Math.min(.59,h*.27)*flat
}
export const mark=(u,f=.53)=>v(u.x,deck(u)+visualHeight(u)*f,u.y)
export function cameraWalls(walls){
 const hit=cache.get(walls)
 if(hit&&hit.n===walls.length&&hit.stairs===walls.stairs)return hit.items
 const items=[...walls,...(walls.stairs||[]).flatMap(s=>s.parts)].map(w=>{
   const m=w.kind==='building'?.165:w.kind==='step'?.052:.086
   return {...w,x:w.x-m,y:w.y-m,w:w.w+m*2,h:w.h+m*2,height:w.height+Math.min(m,.086)}
 })
 if(walls.stairs)items.push({x:-.54,y:-.54,w:1.08,h:1.08,height:.64})
 cache.set(walls,{items,n:walls.length,stairs:walls.stairs})
 return items
}
const table=p=>({x:p.x,y:p.z,z:p.y})
export function freeCamera(eye,walls){
 if(!Number.isFinite(eye.x+eye.y+eye.z)||eye.y<.22)return false
 const p=table(eye)
 return !cameraWalls(walls).some(w=>p.z<w.height+.14&&p.z>(w.bottom||0)-.13&&pointRect(p,w)<.11)
}
const same=(u,t)=>u===t||u.id!=null&&u.id===t.id
// Models may obscure the view even when they do not block legal LoF, e.g.
// the shooter's own silhouette seen from a very low shoulder camera.
export function screenBlock(p,q,target,people){
 for(const u of people){
  if(!u||u.offTable||same(u,target)||u.point||u.hidden||u.state==='dead'||u.hp===0&&!down(u)&&u.state!=='nwi')continue
  const r=widthOf(u)*(u.camo?.99:.81)
  if(Math.max(p.x,q.x)<u.x-r||Math.min(p.x,q.x)>u.x+r||Math.max(p.y,q.y)<u.y-r||Math.min(p.y,q.y)>u.y+r)continue
  if(rayCylinder(p,q,{x:u.x,y:u.y,z:deck(u),s:u.s??2,baseRadius:r,prone:u.prone||down(u)||u.fall>.72}))return true
 }
 return false
}
export function clearLens(eye,actors,walls,people=[]){
 if(!freeCamera(eye,walls))return false
 const p=table(eye),objects=cameraWalls(walls)
 for(const u of actors){
  if(!u)continue
  const dx=u.x-p.x,dy=u.y-p.y,d=Math.hypot(dx,dy)||1
  const r=u.point?.09:widthOf(u)*.28,h=visualHeight(u),base=deck(u)
  const chest={x:u.x,y:u.y,z:base+h*.62}
  if(screenBlock(p,chest,u,people))return false
  for(const w of objects){
   if(w.height<Math.min(base+.46*h,p.z))continue
   if(rayBox(p,chest,w))return false
   for(const k of [-r,r]){
    if(rayBox(p,{x:u.x+dy*k/d,y:u.y-dx*k/d,z:base+.51*h},w))return false
   }
  }
 }
 return true
}
// Keep the entire near actor and both labels inside a usable part of the
// frame. The bottom is reserved for the timeline, the top for the controls.
export function fitsFrame(view,actors,aspect){
 const {eye,look,fov}=view
 const dir=look.clone().sub(eye).normalize(),side=v(-dir.z,0,dir.x).normalize()
 const up=side.clone().cross(dir),slope=Math.tan(fov*Math.PI/360)
 for(const u of actors){
  if(!u)continue
  const r=u.point?.11:widthOf(u)*.93
  for(const y of [.07,.96]){
   const delta=mark(u,y).sub(eye),half=delta.dot(dir)*slope
   if(half<=.16||Math.abs(delta.dot(side))+r>half*aspect*.925||Math.abs(delta.dot(up))>half*.69)return false
  }
 }
 return true
}
const turns=[0,Math.PI,.52,Math.PI-.52,-.52,Math.PI+.52,1.05,-1.05,2.09,4.19]
function rotateLook(center,yaw,back,side,height){
 return v(center.x+side*Math.cos(yaw)-back*Math.sin(yaw),height,center.z+side*Math.sin(yaw)+back*Math.cos(yaw))
}
// Distinct lens placements, in preference order. Every candidate must see
// both actors. High and overhead views are reserved for obstructed lanes.
export function frameOptions(a,b,walls,people,aspect,kind='',route=false){
 const actors=b?[a,b]:[a],views=[]
 const h=visualHeight(a),r=widthOf(a),h2=b?visualHeight(b):h
 const level=deck(a),sky=b?Math.max(level+h,deck(b)+h2):level+h
 const floor=b?Math.min(level,deck(b)):level
 const d=b?Math.hypot(a.x-b.x,a.y-b.y):0
 const yaw=b&&d>.01?Math.atan2(b.x-a.x,a.y-b.y):-(a.heading??a.rot??0)
 const low=Math.max(.36,Math.min(h,h2)*.29)
 const wide=kind==='smoke'||kind==='pitcher'||kind==='formation'||Math.abs(level-floor)>.95||b&&Math.abs(deck(b)-level)>.95
 const center=b?mark(a).lerp(mark(b),.5):mark(a,.52)
 const margin=kind==='outcome'?1.18:1
 const span=Math.max(2.5,1.12*r*2+1,(sky-floor)*2.22*margin,(d*.5+Math.max(r,b?widthOf(b):0)+.45)*2.74/aspect)
 const add=(eye,look,fov,name)=>{
  const view={eye,look,fov,name}
  if(Math.max(Math.abs(eye.x),Math.abs(eye.z))>25.4||!fitsFrame(view,actors,aspect)||!clearLens(eye,actors,walls,people))return false
  views.push(view);return true
 }
 const shoulder=(raised=false,reverse=false,tight=false)=>{
  if(!b||d<3.6||raised&&wide||reverse&&b.point)return
  const near=reverse?b:a,far=reverse?a:b
  const height=visualHeight(near),radius=widthOf(near)
  const distance=Math.max(2.45,height*2.29,2.25*radius,2.4*radius/aspect)*(tight?.79:1)
  const levels=raised?[[height*.88,'越肩'],[height*1.46,'高位越肩']]:
   [[low,reverse?'低位反拍':tight?'低位近拍':'低机位']]
  for(const [z,name] of levels){
   for(const side of [1,-1]){
    const width=Math.min(d*.59,Math.max(radius*(tight?1.53:2.12)+.31,distance*Math.min(aspect,.99)*(tight?.34:.435)))
    const eye=rotateLook(mark(near),yaw+(reverse?Math.PI:0),distance,width*side,deck(near)+z)
    const dirA=mark(near,.53).sub(eye).normalize(),dirB=mark(far,.60).sub(eye).normalize()
    const dir=dirA.lerp(dirB,.44).normalize()
    if(!raised&&dir.y<.018)continue
    if(add(eye,eye.clone().addScaledVector(dir,distance),tight?55:44,name+(side>0?' · 右':' · 左'))&&views.length>=5)return
   }
  }
 }
 const profile=(rise,name)=>{
  const above=rise>1
  const height=above?sky+span*(rise-1):floor+rise
  const look=center.clone()
  if(wide&&['smoke','pitcher'].includes(kind))look.y+=.44
  const sides=route?[.42,Math.PI-.42,-.35,Math.PI+.35,.98,-.98]:turns
  for(const phi of sides){
   const dist=span*(Math.abs(Math.sin(phi))>.3&&b?1.23:1)
   const eye=rotateLook(look,yaw,Math.sin(phi)*dist,Math.cos(phi)*dist,height)
   if(add(eye,look,43,name)&&views.length>=5)return
  }
 }
 if(!['smoke','pitcher','formation'].includes(kind)){
  if(d>5.8)shoulder()
  if(!views.length&&d>5.8)shoulder(false,false,true)
  if(views.length<3)profile(low,'低角度侧拍')
  if(d<=5.8&&views.length<3)shoulder()
  if(views.length<4)shoulder(false,true)
  if(!views.length)shoulder(false,true,true)
  if(views.length<4)shoulder(true)
 }
 if(views.length<4)profile(1.18,'斜侧')
 if(views.length<3)profile(1.76,'高侧')
 if(views.length<2)profile(2.6,'俯视')
 if(!views.length&&b){
  // On a long diagonal, rotate the lens so the shot spans the screen's
  // longer dimension. Check both roof edges before isolating the shooter.
  for(const side of [1,-1])for(const tilt of [.46,.16,.012]){
   const eye=rotateLook(center,yaw,0,span*tilt*side,sky+span*1.32)
   if(add(eye,center,40,'交火全景'))break
  }
 }
 if(!views.length){
  for(const k of [.36,-.36,.1,-.1,0]){
   if(add(center.clone().add(v(span*k,span*1.55,.04)),center,45,'顶视'))break
  }
 }
 return views
}
export function guardCamera(eye,look,actors,walls,people=[]){
 if(clearLens(eye,actors,walls,people))return false
 const origin=actors[0],distance=Math.max(3.4,look.distanceTo(eye))
 const angle=Math.atan2(eye.x-look.x,eye.z-look.z)
 for(const rise of [.15,.65,1.4,2.2])for(const k of [0,1,-1,2,-2,3,-3,4]){
   const phi=angle+k*Math.PI/4
   const next=eye.clone().set(look.x+Math.sin(phi)*distance,look.y+rise*distance,look.z+Math.cos(phi)*distance)
   if(clearLens(next,actors,walls,people)){eye.copy(next);return true}
 }
 look.copy(mark(origin))
 eye.copy(look);eye.y=Math.max(look.y+Math.max(4.4,bodyHeight(origin)*2.3),...cameraWalls(walls).filter(w=>pointRect(origin,w)<.3).map(w=>w.height+1))
 eye.z+=.012
 return true
}

// Local -Z is the front of each preset. Test the optical head separately
// from the hull, as a narrow parapet can hide one but not the other.
export function faceVisible(view,u,people,walls){
 const rem=u.s===3||u.s===4,r=widthOf(u),h=visualHeight(u)
 const point={x:u.x-Math.sin(u.heading)*r*.49,y:u.y-Math.cos(u.heading)*r*.49,z:deck(u)+h*(rem?.68:.86)}
 const origin=table(view.eye)
 return !screenBlock(origin,point,u,people)&&!cameraWalls(walls).some(w=>rayBox(origin,point,w))
}
export function portraits(u,people,walls,aspect){
 if(!(u.s>=3&&u.s<=6)||!Number.isFinite(u.heading)||u.prone||u.fall>.2||down(u)||u.camo)return []
 const looks=[],h=visualHeight(u),r=widthOf(u),rem=u.s<=4
 const look=mark(u,rem?.53:.545)
 for(const yaw of [.52,-.52,.25,-.25,.88,-.88,1.19,-1.19]){
  for(const [factor,fov] of [[2.62,38],[1.94,51]]){
   const d=Math.max(h,1.21*r/aspect)*factor
   const eye=rotateLook(look,-u.heading+yaw,-d,0,deck(u)+h*(rem?.435:.46))
   const view={look,eye,fov,portrait:true,name:rem?'传感器近景':'正面低机位'}
   if(!fitsFrame(view,[u],aspect)||!clearLens(eye,[u],walls,people)||!faceVisible(view,u,people,walls))continue
   looks.push(view);break
  }
 }
 return looks
}
