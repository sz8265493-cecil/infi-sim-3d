import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Group} from 'three'
import {clearLens,fitsFrame,frameOptions,mark} from './camera-clearance.js'
import {chooseView,muzzleWorld,aimMount} from './shot-director.js'
import {travelEye,chooseEye} from './aim-eye.js'
import {tracerOrigin,tracerTarget} from './volley-fx.js'
import {makeSight,stature} from './silhouette.js'
import {bodyHeight,widthOf,reach} from './scale.js'
import {lanes} from './manual-options.js'
import {inZone} from './rules2d/hacking.js'
import {reactiveBurst} from './combat.js'
import {readArmy,examples} from './army17.js'
import {d} from './roster-fixtures.mjs'

const vec=(...a)=>new Vector3(...a)
const unit=(s,id=0,x=id?5:-5,y=6)=>({x,y,z:0,s,id,hp:1,traits:{},side:id?1:0})
const eps=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y)
const aspect=16/9,actorSizes=[1,2,3,4,5,6,7,8]
const box=p=>({x:p.x-.24,y:p.z-.24,w:.48,h:.48,height:5,kind:'building'})
test('the mixed example has a S7 TAG, a S4 gun platform and two distinct S3 responses',()=>{
 const army=readArmy(examples.find(e=>e.id==='mech').code,d)
 assert.deepEqual([army.cost,army.swc,army.units.length],[300,5.5,10])
 assert.deepEqual(army.units.slice(1,5).map(u=>[u.s,u.primary.b,reactiveBurst(u)]),[[3,4,4],[4,4,1],[7,4,1],[3,3,1]])
 assert.equal(reactiveBurst(army.units[3],true),3)
})
test('independent diameter and elevation checks for walls, a narrow edge, and vertical ZoC',()=>{
 for(const [s,mm,h] of [[3,40,32],[4,55,32],[7,55,67]]){
  const a=unit(s),b=unit(s,1)
  eps(widthOf(a)*50.8,mm);eps(bodyHeight(a)*25.4,h)
  const sight=(height,depth)=>makeSight([{x:-.3,y:3,w:.6,h:depth,height}],[])(a,b)
  assert.equal(sight(1.57,6),s!==7)
  assert.equal(sight(4,3.825),s===3)
  assert.equal(inZone(a,{...b,x:0,z:9.67}),s===7)
  eps(stature({...a,prone:true})*25.4,3)
 }
})
test('manual ARO reconstructs the actual S and elevation at every point of both skills',()=>{
 const aro={contact:()=>false,engaged:()=>[]}
 for(const s of actorSizes){
  const v=unit(3),prey=unit(s,1)
  const route=[0,1,2,3].map(d=>({x:5-d,y:6,z:d*.2,d}))
  const record={best:{sv:8},point:route[0]}
  let checked=0
  const ctx={blocked:(_u,p)=>{assert.equal(p.s,s);checked++;return false},
    calc:(u,p)=>({d:p.x-u.x-reach(u,p),sv:8})}
  const rows=lanes(ctx,aro,v,prey,record,route,false)
  assert.equal(checked,4);assert.equal(rows.length,4)
  assert.equal(rows.at(-1).point.s,s)
  eps(rows.at(-1).info.d,7-widthOf(v)-widthOf(prey))
  eps(rows.at(-1).point.z,.6)
 }
})
test('64 open pairs use a low upward angle, refit on resize, and cut around blocking scenery',()=>{
 for(const s of actorSizes)for(const size of actorSizes){
  const a=unit(s),b=unit(size,1),both=[a,b],step={key:'reaction',r:{kind:'shot'}}
  const first=chooseView(step,a,b,both,[],aspect)
  assert(first.eye.y<first.look.y&&first.eye.y<stature(a),[s,size,first.name])
  assert(clearLens(first.eye,both,[],both))
  const solid=box(first.eye.clone().lerp(mark(a),.39)),walls=[solid]
  assert(!clearLens(first.eye,both,walls,both))
  const next=chooseView(step,a,b,both,walls,aspect)
  assert(next.eye.distanceTo(first.eye)>1&&clearLens(next.eye,both,walls,both))
  assert(fitsFrame(next,both,aspect))
  const hold=chooseView(step,a,b,both,walls,aspect)
  eps(hold.eye.distanceTo(next.eye),0)
  for(const ar of [4/3,9/16,21/9]){
   const view=chooseView(step,a,b,both,walls,ar)
   assert(fitsFrame(view,both,ar),[s,size,ar,view.name])
   assert(clearLens(view.eye,both,walls,both))
  }
 }
})
test('a bystander, staircase, or trailing wall can force a second angle without moving models',()=>{
 for(const s of [3,4,7]){
  const a=unit(s),b=unit(2,1),both=[a,b]
  const first=frameOptions(a,b,[],both,aspect)[0],p=first.eye.clone().lerp(mark(a),.24)
  const blocker=unit(7,2,p.x,p.z),people=[...both,blocker]
  assert(!clearLens(first.eye,both,[],people))
  const next=frameOptions(a,b,[],people,aspect)[0]
  assert(clearLens(next.eye,both,[],people))
  const stairs=Object.assign([],{stairs:[{parts:[{...box(p),kind:'step'}]}]})
  assert(!clearLens(first.eye,both,stairs,both))
  const eye=vec(),look=vec(),walls=[]
  travelEye(eye,look,a,.6,walls,both,true)
  walls.push(box(eye))
  assert(travelEye(eye,look,a,.6,walls,both))
  assert(clearLens(eye,[a],walls,both))
  chooseEye(eye,look,a,b,walls,both)
  eps(look.x,b.x);eps(look.z,b.y)
 }
})
test('a barrel socket follows parent scale, yaw and recoil and impacts track target height',()=>{
 const root=new Group(),gun=new Group()
 root.position.set(-5,.12,6);root.rotation.y=-Math.PI/2
 root.scale.set(.8,1.2,.8);root.add(gun)
 gun.rotation.x=.09;gun.userData.muzzles=[[.25,.95,-1]]
 const forward=vec(1,0,0),right=vec(0,0,1)
 for(const s of [3,4,7]){
  const from=unit(s),to=unit(s,1),muzzles=muzzleWorld(gun,from)
  const hit=tracerTarget({from,to},forward,right,0,true)
  eps(hit.y,bodyHeight(to)*.673)
  const src=tracerOrigin({from,to,muzzles},forward,right,10)
  eps(src.distanceTo(gun.localToWorld(vec(.25,.95,-1))),0)
  assert.equal(muzzleWorld(gun,{...from,prone:true}),null)
 }
})

test('tracking around a corner retains a viable angle and abandons it if a model intervenes',()=>{
 const route=Array.from({length:21},(_,i)=>({x:i*.25-4,y:i<10?4:4+(i-10)*.24,z:0}))
 const walls=[{x:-2,y:5,w:.6,h:1,height:3,kind:'building'}]
 const step={key:'move',route},a=unit(3)
 let cuts=0
 for(const p of route){
  Object.assign(a,p)
  const lens=step.lens
  const view=chooseView(step,a,null,[a],walls,aspect)
  assert(clearLens(view.eye,[a],walls,[a]))
  if(lens&&step.lens!==lens)cuts++
 }
 assert(cuts<=1)
 const old=chooseView(step,a,null,[a],walls,aspect)
 const p=old.eye.clone().lerp(mark(a),.3),obstacle=unit(7,3,p.x,p.z)
 const moved=chooseView(step,a,null,[a,obstacle],walls,aspect)
 assert(moved.eye.distanceTo(old.eye)>.1)
 assert(clearLens(moved.eye,[a],walls,[a,obstacle]))
})

test('offset cannons aim down at drones and up at TAGs without shifting the base',()=>{
 for(const s of [3,4,7]){
  const a=unit(s),b=unit(s===7?3:7,1),root=new Group(),gun=new Group()
  root.position.set(a.x,.118,a.y);root.rotation.y=-Math.PI/2;root.scale.set(.82,1.14,.82)
  root.add(gun);gun.userData.muzzles=[[s===7?.58:0,s===7?1.23:.94,-1]]
  aimMount(root,gun,a,b)
  const muzzle=muzzleWorld(gun,a)[0],end=gun.localToWorld(vec(...gun.userData.muzzles[0]).add(vec(0,0,-1)))
  const angle=end.sub(muzzle).angleTo(mark(b,.673).sub(muzzle))
  assert(angle<.001)
  eps(root.position.distanceTo(vec(a.x,.118,a.y)),0)
 }
})
