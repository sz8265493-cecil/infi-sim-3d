import * as T from 'three'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {d} from './roster-fixtures.mjs'
import {readArmy,examples} from './army17.js'
import {frameFor,frameLabel} from './loadouts18.js'
import {preset} from './presets17.js'
import {bodyHeight,widthOf} from './scale.js'

const group=(parent,...xyz)=>{
 const g=new T.Group()
 if(xyz.length)g.position.set(...xyz)
 parent.add(g);return g
}
const mesh=(parent,geo,color,x,y,z)=>{
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({color}));m.position.set(x,y,z);parent.add(m);return m
}
test('all equipment fits the same vertical scale, articulated legs stay on the base, firing sockets are finite',()=>{
 const rigs=new Map()
 for(const e of examples){
  for(const u of readArmy(e.code,d,{practice:true}).units)rigs.set(frameFor(u),u)
 }
 const seed=rigs.get('sentry')
 for(const s of [1,5,6,8])rigs.set('S'+s,{...seed,s})
 for(const id of Object.keys(frameLabel))assert(rigs.has(id))
 for(const [name,u] of rigs){
  const root=new T.Group(),body=group(root),legs=[]
  preset(u,{group,mesh,batch:()=>{},root,body,legs})
  const box=new T.Box3().setFromObject(root,true)
  const h=bodyHeight(u)-3/25.4
  assert(Math.abs(box.max.y-h)<.00005,name+' height '+box.max.y+' vs '+h)
  assert(legs.length>=2,name)
  assert(body.userData.muzzles.length>0&&body.userData.muzzles.flat().every(Number.isFinite),name)
  assert(Number.isFinite(root.scale.x+root.scale.y+root.scale.z))
  if(u.s===2||u.s===5)continue
  let r=0
  for(const leg of legs)leg.traverse(m=>{
   if(!m.isMesh)return
   const a=m.geometry.getAttribute('position'),v=new T.Vector3()
   for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld)
    if(v.y<.025)r=Math.max(r,Math.hypot(v.x,v.z))
   }
  })
  assert(r>0&&r<=widthOf(u)+.001,name+' support '+r+' radius '+widthOf(u))
 }
})
