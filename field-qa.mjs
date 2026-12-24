import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeCover,makeSight,radius as R,stature} from './silhouette.js'
import {createVertical} from './vertical.js'
import {clearLens,guardCamera} from './camera-clearance.js'
import {Vector3} from 'three'
import {dodgeRoute} from './dodge-route.js'
import {present,ready} from './life.js'
const H=40/25.4
const rect=(x,y,w,h,height,theta=0)=>({cx:x+w/2,cy:y+h/2,x,y,w,h,height,rot:theta,cs:Math.cos(theta),sn:Math.sin(theta)})
const figure=(id,x,y)=>({id,x,y,hp:1,state:'normal',side:id%2,s:2,z:0,evade:2})
const a=figure(0,-5,6),t=figure(1,5,6)
test('S2 cover and reciprocal visibility, prone, smoke-free solid, intervening models',()=>{
 const barrier=rect(t.x-R-.3,4,.3,4,.96)
 const solid={...barrier,height:2}
 assert.equal(stature(a),H)
 assert.equal(makeSight([barrier],[])(a,t),false)
 assert.equal(makeCover([barrier])(a,t),true)
 assert.equal(makeCover([barrier])(a,{...t,noCover:true}),false)
 assert.equal(makeCover([barrier])(a,{...t,x:5.01}),false)
 assert.equal(makeCover([rect(t.x+R,5,.5,2,1)])(a,t),false)
 assert.equal(makeSight([solid],[])(a,t),true)
 const lip=rect(0,4,.3,4,H-.13)
 assert.equal(makeSight([lip],[])(a,t),false)
 const screen=rect(0,4,.3,4,H)
 assert.equal(makeSight([screen],[])(a,t),true)
 const crouched={...t,prone:true}
 assert.equal(makeSight([barrier],[])(a,crouched),true)
 assert.equal(makeSight([barrier],[])(crouched,a),true)
 const v=figure(2,0,6)
 for(const props of [{moving:true},{camo:true},{hidden:true},{prone:true}]){
  assert.equal(makeSight([],[{...v,...props}])(a,t),false)
 }
 const roof=rect(3,4,4,4,3)
 assert.equal(makeCover([roof])(a,{...t,z:3}),true)
 assert.equal(makeCover([])(a,{...t,z:3}),false)
})
test('exact 12.50 mm transit, no 12.49 mm transit, no stop, rotated terrain, insufficient MOV and occupied exit',()=>{
 for(const gap of [12.49/25.4,R,.63,.9])for(const rot of [0,.61,Math.PI/2]){
  const x=7,y=6,v={x:Math.cos(rot),y:-Math.sin(rot)},p=(s,d=0)=>({x:x+v.x*s-v.y*d,y:y+v.y*s+v.x*d,z:0})
  const walls=[1,-1].map(k=>{
   const c=p(0,k*(1+gap/2))
   return rect(c.x-.45,c.y-1,.9,2,4,rot)
  })
  const u={...a,...p(-1.02)},troops=[u],api=createVertical({R,H,walls,troops,present,ready,blocked:()=>false})
  assert.equal(api.can(u,p(0)),false)
  assert.equal(api.alleys.allows(u,p(0)),gap>=R)
  const job=api.autoCross(u,v,3,.38)
  assert.equal(!!job,gap>=R)
  if(job)assert(api.can(u,job.end)&&job.cost<=2)
  if(gap===R){
   const off={...u,...p(-1.02,.055)}
   const snapped=api.autoCross(off,v,3,.38)
   assert(snapped?.path&&snapped.cost>job.cost&&api.can(off,snapped.end))
  }
  assert(!api.autoCross(u,v,1.2,.38))
  troops.push({...t,...p(1.36)})
  assert(!api.autoCross(u,v,3,.38))
 }
})
test('automatic vault measures horizontal movement, tall wall and occupied landing rejected',()=>{
 for(const h of [H-.1,H,H+.02]){
  const walls=[rect(-4.43,4,.25,4,h)],troops=[a]
  const api=createVertical({R,H,walls,troops,present,ready,blocked:()=>false})
  const v={x:1,y:0}
  const job=api.autoCross(a,v,3,.13)
  assert.equal(!!job,h<=H)
  if(job){
    assert(job.path.some(p=>p.z===h))
    assert(Math.abs(job.end.x-a.x-job.cost)<.00001)
    troops.push({...t,x:job.end.x})
    assert(!api.autoCross(a,v,3,.13))
  }
 }
})
test('dodge cannot finish in occupied base, exceed allowance or ghost through an enemy',()=>{
 const can=(u,p)=>Math.abs(p.x-1)>.98
 const ctx={can,R,living:()=>[]}
 const u={...a,x:0}
 assert(dodgeRoute(ctx,u,[{x:1,y:6}]).error)
 assert(dodgeRoute(ctx,u,[{x:2,y:6}]).error)
 assert(dodgeRoute(ctx,u,[{x:0,y:8.01}]).error)
 assert.equal(dodgeRoute(ctx,u,[{x:0,y:8}]).end.y,8)
})
test('prevent embedded camera, including dolly and formation',()=>{
 const wall=rect(-2,4,4,3,7)
 const walls=[wall],eye=new Vector3(0,2,6),look=new Vector3(-4,1,6)
 assert(!clearLens(eye,[a],walls))
 guardCamera(eye,look,[a],walls)
 assert(clearLens(eye,[a],walls))
})
