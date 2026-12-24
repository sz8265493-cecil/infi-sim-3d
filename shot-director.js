import {Vector3} from 'three'
import {bodyHeight,widthOf} from './scale.js'
import {portraits,faceVisible,clearLens,guardCamera,frameOptions,mark,visualHeight,fitsFrame} from './camera-clearance.js'

const vec=(...a)=>new Vector3(...a)
const angleName=(view,index)=>view.name+' · '+(index+1)
function rig(view,subject){
 const point=mark(subject)
 return {...view,eye:view.eye.clone().sub(point),look:view.look.clone().sub(point)}
}
function placed(lens,u){
 const center=mark(u)
 return {...lens,eye:lens.eye.clone().add(center),look:lens.look.clone().add(center)}
}
export function chooseView(s,a,b,people,walls,aspect){
 const moving=!!s.route,actors=b?[a,b]:[a]
 const kind=s.r?.kind||s.key
 const current=s.lens&&placed(s.lens,a)
 const usable=view=>view.portrait?fitsFrame(view,[a],aspect)&&clearLens(view.eye,[a],walls,people)&&faceVisible(view,a,people,walls):fitsFrame(view,actors,aspect)&&clearLens(view.eye,actors,walls,people)
 if(current&&s.ratio===aspect&&s.chosen===s.angle&&usable(current))return current
 const orient=moving?{...a,heading:-Math.atan2(s.route.at(-1).x-s.route[0].x,s.route[0].y-s.route.at(-1).y)}:a
 let options=frameOptions(orient,b,walls,people,aspect,kind,moving)
 if(!options.length&&b)options=frameOptions(orient,null,walls,people,aspect,kind,moving)
 if(!moving)options=[...portraits(a,people,walls,aspect),...options]
 if(!options.length){
  const look=mark(a),eye=look.clone().add(vec(.02,Math.max(4,visualHeight(a)*2.5),.04))
  guardCamera(eye,look,[a],walls,people)
  options.push({eye,look,name:'近景',fov:45})
 }
 // Favour one unobstructed tracking angle for an entire move. If a corner
 // forces a cut, stay on the new side until it is actually blocked again.
 if(moving&&options.length>1){
  const checks=s.route.filter((_,i)=>i%Math.max(1,Math.floor(s.route.length/20))===0||i===s.route.length-1)
  for(const opt of options){
   const lens=rig(opt,a)
   opt.score=0
   for(const p of checks){
    const who={...a,...p}
    if(clearLens(placed(lens,who).eye,[who],walls,people))opt.score++
   }
  }
  options.sort((x,y)=>y.score-x.score)
 }
 const n=(s.angle||0)%options.length,view=options[n]
 s.lens=rig(view,a);s.ratio=aspect;s.chosen=s.angle;s.count=options.length
 s.title=angleName(view,n)
 return view
}
export function directShot(cam,s,a,b,people,walls,progress){
 const group=s.route&&people.filter(v=>v!==a&&v.tracking)
 let view
 if(group?.length){
  const members=[a,...group],look=vec()
  for(const u of members)look.add(mark(u))
  look.multiplyScalar(1/members.length)
  const r=Math.max(3.1,...members.map(u=>look.distanceTo(mark(u))+Math.max(widthOf(u),bodyHeight(u)*.56)))
  const phi=(s.angle||0)*Math.PI/2+.15,wide=r/Math.min(1,cam.aspect)
  const eye=look.clone().add(vec(Math.sin(phi)*wide*1.65,wide*2.91,Math.cos(phi)*wide*1.65))
  const rest=people.filter(u=>!members.includes(u))
  guardCamera(eye,look,members,walls,rest)
  view={eye,look,name:'编队全景',fov:44};s.count=4;s.title=angleName(view,(s.angle||0)%4)
 }else{
  view=chooseView(s,a,b,people,walls,cam.aspect)
  const push=view.eye.clone().lerp(view.look,.034*progress)
  if(!s.route&&!view.portrait&&clearLens(push,[a,b],walls,people)&&fitsFrame({...view,eye:push},[a,b],cam.aspect))view.eye=push
 }
 cam.position.copy(view.eye)
 cam.fov=view.fov;cam.near=.055;cam.lookAt(view.look)
 cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*.038,innerWidth,innerHeight)
 cam.updateMatrixWorld()
 return view
}
// Named local coordinates are saved before mesh batching. They inherit
// the actual variant, root scale, recoil and lower-body animation.
export function muzzleWorld(body,unit){
 if(!body?.userData.muzzles?.length||unit.fall>.4||unit.prone)return null
 return body.userData.muzzles.map(p=>body.localToWorld(vec(...p)))
}
export function dronePose(u,body,left,right){
 const tank=u.s===4
 const ev=u.evadePose
 const k=ev?Math.sin(ev.k*Math.PI):0
 const stride=tank?0:(ev?.span?Math.sin(ev.k*Math.PI*6)*k*.15:u.walk*.22)
 left.rotation.x=stride;right.rotation.x=-stride
 body.rotation.set(u.pitch*.4,-(ev?.dir.x||0)*k*.28,u.lean*.35-(ev?.dir.x||0)*k*.09)
 body.position.y=-Math.abs(stride)*.09-.065*k
}
export function adjustFall(root,u){
 const fallen=u.fall||0
 if(!fallen)return
 const shift=(bodyHeight(u)-3/25.4)*.45*fallen
 root.position.x-=Math.sin(u.heading)*shift
 root.position.z-=Math.cos(u.heading)*shift
 root.position.y+=fallen*(Math.max(.14,widthOf(u)*.34)-.14)
}

// Non-human presets point down local -Z. Aim the arm or turret pivot at
// the target's center mass before projecting the muzzle into world space.
export function aimMount(root,body,u,target){
 const guns=body.userData.muzzles
 if(!guns?.length||u.prone||u.fall||![1,3,4,6,7,8].includes(u.s))return
 const sx=root.scale.x,sy=root.scale.y,sz=root.scale.z
 const d=Math.hypot(target.x-u.x,target.y-u.y)
 if(d<.01)return
 const [x,y]=guns[0],side=guns.length>1?0:x*sx
 const clamp=(v,m)=>Math.min(m,Math.max(-m,v))
 root.rotation.y+=Math.asin(clamp(side/d,.24))
 const dz=Math.sqrt(Math.max(.01,d*d-side*side))/sz
 const dy=(mark(target,.673).y-root.position.y)/sy-body.position.y-y
 const tilt=clamp(Math.atan2(dy,dz),.31)
 const pivot=vec(0,y,0),base=pivot.clone().applyQuaternion(body.quaternion)
 body.rotateX(tilt)
 body.position.add(base.sub(pivot.applyQuaternion(body.quaternion)))
}
