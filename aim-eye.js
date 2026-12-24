// Presentation only. The legal shooter point, target, LoF, and dice always
// come from reaction.js. Camera coordinates are Y-up; table altitude is z.
import {visualHeight,freeCamera,screenBlock,clearLens} from './camera-clearance.js'
import {widthOf} from './scale.js'
import {rayBox,segmentRect} from './rules2d/engine.js'

const cache=new WeakMap()
function scenery(walls){
 let state=cache.get(walls)
 if(state&&state.stairs===walls.stairs&&state.count===walls.length)return state
 // Give the visual silhouette of railings, signage and crate trim a little
 // clearance. Never use these expanded solids for cover or rules checks.
 const solids=walls.concat((walls.stairs||[]).flatMap(s=>s.parts)).map(w=>{
   const margin=w.kind==='building'?.145:w.kind==='step'?.075:.09
   return {...w,x:w.x-margin,y:w.y-margin,w:w.w+2*margin,h:w.h+2*margin,
     height:w.height+(w.kind==='step'?.11:.07)}
 })
 state={solids,count:walls.length,stairs:walls.stairs}
 cache.set(walls,state)
 return state
}

export function chooseEye(eye,look,a,focus,walls,people=[]){
 const cache=scenery(walls),az=a.z||0,bz=focus.z||0
 const ha=visualHeight(a),hb=visualHeight(focus),wa=widthOf(a),wb=widthOf(focus)
 const key=[a.id,focus.id,a.x,a.y,az,ha,wa,focus.x,focus.y,bz,hb,wb,eye.x,eye.y,eye.z,...people.filter(u=>!u.hidden).map(u=>[u.x,u.y,u.z,u.s,u.prone,u.state].join('/'))].join(',')
 if(cache.key===key){eye.copy(cache.eye);look.copy(cache.look);return}
 const dx=focus.x-a.x,dy=focus.y-a.y,d=Math.hypot(dx,dy)
 if(d<.001)return
 const nx=dx/d,ny=dy/d
 const target=(height,across=0)=>({x:focus.x-ny*across,y:focus.y+nx*across,z:bz+height})
 const source={x:a.x,y:a.y,z:az+ha*.90}
 const sight=cache.solids.filter(w=>w.height>Math.min(az,bz)&&segmentRect(a,focus,w,4.8))
 const clear=(p,q)=>!sight.some(w=>rayBox(p,q,w))&&!screenBlock(p,q,q===source?a:focus,people)
 // A clear line to the reticle is insufficient when only a single pixel
 // peeks through. Keep a patch of the helmet and the torso in view.
 const chest=target(hb*.71),helmet=target(hb*.9),left=target(hb*.83,-wb*.29),right=target(hb*.83,wb*.29)
 const normal={x:eye.x,y:eye.z,z:eye.y}
 const open=p=>freeCamera(eye,walls)&&clear(p,source)&&clear(p,chest)&&clear(p,helmet)&&clear(p,left)&&clear(p,right)
 let best=normal,aim=chest
 if(!open(normal)){
   // Stay on the shooter's side of every obstacle. Try the two shoulders
   // and then a progressively higher view. No random search or camera drift
   // while holding an aim point. An elevated fallback is useful when the
   // target's body is hidden behind cover but their head is visible.
   let bestScore=-Infinity
   const shoulders=[[1.9,.61],[1.9,-.61],[1.32,1.05],[1.32,-1.05],[.16,0],[.38,.46],[.38,-.46]]
   for(const h of [1.70,1.95,2.25,2.65,3.1,3.7,4.5,5.55,6.8,8.5]){
     for(let i=0;i<shoulders.length;i++){
       const [back,offset]=shoulders[i]
       if(i>=4&&h<2.25)continue
       const p={x:a.x-nx*back-ny*offset*wa*2,y:a.y-ny*back+nx*offset*wa*2,z:az+Math.max(.46,h+ha-1.575)}
       if(!freeCamera({x:p.x,y:p.z,z:p.y},walls)||!clear(p,source))continue
       const head=clear(p,helmet),body=clear(p,chest)
       if(!head&&!body)continue
       const wide=Number(clear(p,left))+Number(clear(p,right))
       const score=(head?4:0)+(body?2.3:0)+wide*.65-(h-1.62)*.68-i*.026
       if(score>bestScore){best=p;aim=head?body?target(hb*.82):helmet:chest;bestScore=score}
     }
     if(bestScore>=7.6-(h-1.62)*.68)break
   }
   if(!Number.isFinite(bestScore)){
     // A legal shot can use the very edge of a silhouette. If there is no
     // usable over-the-shoulder framing, move the spectator above the lane,
     // keeping the shooter behind the camera and the target in front. Check
     // all solids since a side view can leave the original corridor.
     const radius=Math.min(18,Math.max(7,d*.68))
     const visible=(p,q)=>!cache.solids.some(w=>rayBox(p,q,w))&&!screenBlock(p,q,focus,people)
     for(const tilt of [.29,.49,.72,.95,1.24,1.49,1.56]){
       const along=radius*Math.cos(tilt),height=radius*Math.sin(tilt)
       for(const turn of [0,.16,-.16,.36,-.36,.61,-.61,.94,-.94,1.28,-1.28]){
         const back=along*Math.cos(turn),side=along*Math.sin(turn)
         const p={x:focus.x-nx*back-ny*side,y:focus.y-ny*back+nx*side,z:bz+hb*.78+height}
         if(Math.max(Math.abs(p.x),Math.abs(p.y))>24.5||!freeCamera({x:p.x,y:p.z,z:p.y},walls)||!visible(p,helmet))continue
         const body=visible(p,chest)
         const score=(body?2:0)+Number(visible(p,left))+Number(visible(p,right))-
           Math.abs(turn)*1.3-tilt*1.8
         if(score>bestScore){best=p;aim=body?target(hb*.82):helmet;bestScore=score}
       }
       if(bestScore>=4-tilt*1.8)break
     }
   }
 }
 if(best===normal&&!open(normal)){
  best={x:focus.x,y:focus.y+.01,z:bz+hb+Math.max(3,hb*1.5)}
  aim=chest
 }
 eye.set(best.x,best.z,best.y)
 look.set(aim.x,aim.z,aim.y)
 cache.key=key;cache.eye=eye.clone();cache.look=look.clone()
}

// Keep the controls aligned with yaw when the normal trailing camera meets
// a wall. The current shoulder is held until a real obstruction forces a cut.
const trailing=new WeakMap()
export function travelEye(eye,look,a,yaw,walls,people,reset=false){
 const h=visualHeight(a),r=widthOf(a),s=Math.sin(yaw),c=Math.cos(yaw)
 const prev=reset?null:trailing.get(walls)
 const modes=[[1,1,0],[-1,1,0],[.6,.65,.28],[-.6,.65,.28],[0,.35,1.18],[0,.08,2.7]]
 // Retry normal following after clearing a tight corner. A wall fallback
 // must not keep the user looking straight down for the rest of the order.
 const hold=prev&&prev.id===a.id&&(prev.mode<2||
  Math.hypot(prev.x-a.x,prev.y-a.y,prev.z-(a.z||0))<.75&&Math.abs(prev.yaw-yaw)<.48)
 const options=hold?[prev.mode,...modes.map((_,n)=>n).filter(n=>n!==prev.mode)]:[0,1,2,3,4,5]
 const base=a.z||0
 for(const i of options){
  const [sign,range,lift]=modes[i],offset=sign*(r+.29),len=range*Math.max(3.12,h*2.23)
  eye.set(a.x-s*len+c*offset,base+h+.72+lift,a.y+c*len+s*offset)
  if(i!==5&&!clearLens(eye,[a],walls,people))continue
  look.set(a.x+s*5+c*offset*.7,base+h*.66,a.y-c*5+s*offset*.7)
  if(i>=4)look.set(a.x+s*(5-i),base+h*.51,a.y-c*(5-i))
  if(!hold||prev.mode!==i)trailing.set(walls,{id:a.id,mode:i,x:a.x,y:a.y,z:base,yaw})
  return !!prev&&prev.mode!==i
 }
}
