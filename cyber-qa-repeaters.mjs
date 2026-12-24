import assert from 'node:assert/strict'
import * as T from 'three'
import {deployment} from './team.js'
import {ready} from './life.js'
import {createCyber} from './cyber.js'
import {inArc} from './vision.js'
import {inZone} from './rules2d/hacking.js'

const point=(x,y=0,z=0)=>({x,y,z})
const B=12.5/25.4
const pitch=(x,speculative=false)=>({kind:'pitcher',point:point(x),speculative})
const fixture=(options={})=>{
 const troops=deployment('').units.map((u,id)=>({...u,id,hp:u.max,z:0,x:u.slot*2-10,y:u.side?-18:18}))
 const b=troops.filter(t=>!t.side),r=troops.filter(t=>t.side)
 const u=b[6],v=r[9]
 Object.assign(u,point(-16));Object.assign(v,point(16))
 const living=s=>troops.filter(t=>ready(t)&&t.side===s)
 const scene=new T.Scene()
 const ctx={troops,living,R:B,T,scene,can:()=>true,blocked:(a,b)=>!!b.traits,
    calc:()=>({sv:12,c:false,r:0}),...options}
 const c=createCyber(ctx)
 const resolve=(u,d,hits=[1],values=[])=>{
  const saves=[]
  const result=c.resolveDevice(u,d,{kept:hits},n=>{assert.equal(values.length,n);return values},saves)
  return {saves,result}
 }
 return {b,r,troops,c,u,v,scene,resolve}
}
{
 const {b,r,c,u,v,troops,resolve,scene}=fixture()
 assert.deepEqual(troops.filter(c.hasPitcher),[u,v])
 assert.equal(c.remaining(u),2)
 assert.equal(c.remaining(v),2)
 assert.equal(c.remaining(r[2]),0)
 assert.equal(c.prepare(r[2],pitch(1)),null)
 for(const [d,rm] of [[16,0],[16.0001,-3],[24,-3],[24.0001,-6]]){
  const req=pitch(u.x+B+d)
  const p=c.prepare(u,req)
  assert.ok(p)
  assert.equal(p.info.sv,u.bs+rm)
  assert.equal(p.info.r,rm)
  assert.equal(p.info.burst,1)
  assert.ok(Math.abs(p.info.range-d)<1e-6)
 }
 assert.equal(c.remaining(u),2)
 assert.equal(c.prepare(u,pitch(24)),null)
 assert.equal(c.prepare(u,pitch(16)),null)
 assert.equal(c.prepare(u,pitch(-16)),null)
 assert.equal(c.prepare(u,{...pitch(0),point:point(1,0,4)}),null)
 assert.equal(c.prepare(u,{...pitch(0),point:point(NaN)}),null)
 assert.equal(c.prepare(u,pitch(0),point(-16),[point(-16)]),null)
 const trail=[{...point(-17),d:0},{...point(-16),d:1}]
 assert.equal(c.prepare(u,pitch(0,true),trail[0],trail),null)
 assert.equal(c.prepare(u,pitch(0),trail[0],trail).info.r,-3)
 assert.equal(c.prepare(u,pitch(0),trail[1],trail).info.r,0)
 const miss=c.prepare(u,pitch(1))
 assert.match(resolve(u,miss,[]).result,/未命中/)
 assert.equal(resolve(u,miss).result,'')
 assert.equal(c.nodes.length,0)
 assert.equal(c.remaining(u),1)
 const d=c.prepare(u,pitch(9))
 assert.match(resolve(u,d).result,/已架设/)
 assert.equal(c.remaining(u),0)
 assert.equal(c.prepare(u,pitch(5)),null)
 assert.equal(c.remaining(v),2)
 assert.equal(c.nodes.length,1)
 const node=c.nodes[0]
 assert.equal(node.id,d.nodeId)
 assert.equal(node.hp,1)
 assert.equal(node.s,1)
 assert.equal(node.arm+node.bts,0)
 assert.ok(c.blocks(u,node))
 assert.ok(!c.blocks(u,point(9+2*B)))
 assert.ok(!c.blocks(u,point(9,0,2)))
 assert.equal(c.prepare(v,pitch(9)),null)
 assert.ok(c.inArea(u,v))
 assert.ok(c.inArea(v,u))
 assert.equal(c.inArea(v,b[0]),false)
 assert.equal(c.inArea(b[0],v),false)
 // Enemy equipment may only target the network owner's actual hacker.
 assert.equal(c.check(v,b[0],'spotlight'),null)
 const attack=c.check(u,v,'oblivion'),back=c.check(v,u,'oblivion')
 assert.deepEqual(attack.route,{kind:'friendly',id:node.id})
 assert.deepEqual(back.route,{kind:'enemy',id:node.id})
 assert.equal(attack.sv,13)
 assert.equal(back.sv,10)
 assert.equal(back.firewall,-3)
 assert.equal(back.saveSV,4+Math.ceil(u.bts/2)+3)
 assert.equal(c.check(v,u,'oblivion',v,u,false,attack.route),null)
 assert.equal(c.check(v,u,'oblivion',v,u,false,{kind:'direct'}),null)
 assert.equal(c.check(v,u,'oblivion',v,u,false,{kind:'enemy',id:'other'}),null)
 assert.equal(c.check(u,v,'oblivion',u,v,true).burst,1)
 assert.equal(c.defense(v,u,{network:true,netPoint:u}).info.sv,10)
 assert.equal(c.bestAI(u).route.id,node.id)
 assert.equal(c.bestAI(v).route.id,node.id)
 u.ftId=b[0].ftId='shared'
 assert.equal(c.check(v,u,'oblivion').sv,7)
 assert.equal(c.check(v,u,'oblivion').saveSV,back.saveSV)
 u.ftId=b[0].ftId=undefined
 // Enter an opposing zone, then walk back out of range before declaring.
 v.x=20
 const previous={...point(17),d:1}
 assert.equal(c.check(v,u,'oblivion'),null)
 const old=c.plans(v,0,[previous])[0]
 assert.equal(old.origin,previous)
 assert.equal(old.route.id,node.id)
 assert.ok(c.defense(u,v,{network:true,netPoint:previous,point:v}))
 assert.equal(c.inArea(u,v),false)
 assert.ok(c.inArea(u,v,previous))
 assert.equal(c.inArea(u,v,point(17,0,10)),false)
 v.hidden=true
 assert.equal(c.check(u,v,'oblivion',u,previous),null)
 v.hidden=false
 v.camo=true
 assert.equal(c.check(u,v,'oblivion',u,previous),null)
 v.camo=false
 v.x=16
 const sceneNode=scene.children.find(t=>t.userData.nodeId===node.id)
 assert.ok(sceneNode?.visible)
 const snapshot=c.snapshot()
 assert.notEqual(snapshot[0],node)
 c.sync([])
 assert.equal(sceneNode.visible,false)
 c.sync()
 assert.equal(sceneNode.visible,true)
 const req={kind:'destroyRepeater',nodeId:node.id}
 assert.equal(c.prepare(u,req),null)
 const strike=c.prepare(v,req)
 assert.equal(strike.info.burst,v.primary.b)
 assert.equal(resolve(v,strike,[1],[v.shotPS]).saves[0].loss,0)
 assert.equal(c.nodes.length,1)
 const shot=c.prepare(v,req)
 const broken=resolve(v,shot,[12],[1,v.shotPS+1])
 assert.equal(broken.saves[0].nodeId,node.id)
 assert.equal(broken.saves[0].loss,1)
 assert.equal(c.nodes.length,0)
 assert.equal(c.check(v,u,'oblivion'),null)
 assert.equal(c.prepare(v,req),null)
 assert.ok(!sceneNode.visible)
 c.sync(snapshot)
 assert.ok(sceneNode.visible)
 assert.equal(c.nodes.length,0)
 assert.equal(c.save(v,u,back,[1],n=>Array(n).fill(20)).effect,'isolated')
 assert.deepEqual(c.resupply(0),[])
 assert.equal(c.remaining(u),0)
 const helper=b[0]
 helper.equip=[{name:'Baggage'}]
 assert.deepEqual(c.resupply(0),[])
 Object.assign(helper,point(-13))
 helper.hp=0
 assert.deepEqual(c.resupply(0),[])
 helper.hp=helper.max
 assert.deepEqual(c.resupply(1),[])
 assert.deepEqual(c.resupply(0),[u.name])
 assert.equal(c.remaining(u),2)
 c.resetBoard()
 assert.equal(sceneNode.visible,false)
 assert.equal(c.nodes.length,0)
 assert.equal(c.remaining(u),2)
}
{
 const {u,v,c,resolve,b,r}=fixture({blocked:()=>true})
 assert.equal(c.prepare(u,pitch(-10)),null)
 const full=c.prepare(u,pitch(-10,true))
 assert.equal(full.info.sv,u.bs-6)
 assert.equal(c.prepare({...u,x:-23,y:-23},{...pitch(-10,true),point:point(23.45,23.45,0)}),null)
 for(const actor of [u,v]){
  const job=c.bestAI(actor)
  assert.equal(job.kind,'pitcher')
  assert.ok(job.speculative)
  assert.ok(job.info.sv>0)
  assert.ok((actor.side?b:r).some(t=>inZone({...job.point,s:1},t)))
 }
 const job=c.bestAI(v)
 resolve(v,c.prepare(v,job))
 assert.ok(c.plans(v).some(j=>j.route.kind==='friendly'))
 assert.equal(c.prepare(u,{kind:'destroyRepeater',nodeId:c.nodes[0].id}),null)
}
{
 const {u,c}=fixture({inArc})
 u.facing=180
 assert.equal(c.prepare(u,pitch(-10)),null)
 const path=[{...point(-17),d:0},{...point(-16),d:1}]
 assert.ok(c.prepare(u,pitch(-10),path[0],path))
 assert.ok(c.prepare(u,pitch(-10,true)))
 u.facing=0
 assert.ok(c.prepare(u,pitch(-10)))
 u.immB=true
 assert.equal(c.prepare(u,pitch(-10,true)),null)
}
{
 const walls=[{x:5,y:-2,cx:7,cy:0,w:4,h:4,rot:Math.PI/4,cs:Math.SQRT1_2,sn:Math.SQRT1_2,height:3}]
 const {u,c}=fixture({walls})
 assert.equal(c.prepare(u,pitch(7)),null)
 assert.equal(c.floorAt(point(7)),3)
 assert.ok(c.prepare(u,{kind:'pitcher',point:point(7,0,3),speculative:true}))
}
{
 const {b,r,u,c,resolve}=fixture()
 Object.assign(r[2],point(13))
 const landing=c.prepare(u,pitch(10))
 Object.assign(r[1],point(10))
 assert.match(resolve(u,landing).result,/调整落点/)
 assert.equal(c.nodes.length,1)
 assert.equal(c.bestAI(r[2]).kind,'destroyRepeater')
 assert.equal(c.prepare(b[2],{kind:'destroyRepeater',nodeId:c.nodes[0].id}),null)
}
console.log('Pitcher: Army, bands, LoF, ammo, Baggage, placement, both networks, TinBot, ARO, AI, destruction, replay passed')
