import assert from 'node:assert/strict'
import test from 'node:test'
import {d} from './roster-fixtures.mjs'
import {modes,readArmy,examples} from './army17.js'
import {resolveWeapon,pickWeapon,area} from './weapons20.js'
import {rangeMod} from './legacy.js'
import {restriction,draftAir,groupEffects,reserve,aiDrop} from './air-team20.js'
import {checkDrop,landing} from './airborne19.js'
import {resolveDice} from './rules2d/engine.js'
import pack from './v20-hac.json' with {type:'json'}
const equip=(id,index=0)=>{
 const {ranged,melee}=modes(d,[{id,name:d.weapons.find(m=>m.id===id).name,mod:[]}])
 return [...ranged,...melee][index]
}
const list=readArmy(examples[0].code,d)
function man(id,x=0,y=0,side=1){return {...list.units[2],id,x,y,z:0,s:2,side,max:2,hp:2,traits:{},skills:[],equip:[],arm:5,bts:3,ph:12,type:'HI',stat:'VITA'}}
const a=man(0,0,0,0),v=man(1,5)
const resolve=(w,hits=[6],t=v,info={},values=[])=>resolveWeapon(a,t,w,hits,{sv:12,...info},false,()=>[values.shift()??20])
test('Rocket and missile hit/blast modes stay distinct',()=>{
 for(const id of [89,58]){assert.equal(equip(id,0).template,null);assert.equal(equip(id,1).template,'circle')}
 assert.equal(equip(72).attr,'wip');assert.equal(equip(44).attr,'ph')
 assert.equal(equip(18).direct,true)
})
test('AP + EXP uses half ARM rounded up. Impact ignores save cover, secondary 12 is ordinary',()=>{
 const p=resolve(equip(58),[12],v,{c:true})
 assert.equal(p.saves.length,4);assert.equal(p.saves[0].sv,12)
 const blast=resolve(equip(58,1),[12],v,{secondary:true,c:true})
 assert.equal(blast.saves.length,3);assert.equal(blast.saves[0].sv,11)
 assert.deepEqual(resolveDice([12],12,[13],14,{aCritical:false}).b,[13])
})
test('E/M and N + E/M distinguish state and wounds. Immunity BTS and light infantry',()=>{
 const em=resolve(equip(175));assert.equal(em.damage,0);assert.equal(em.saves.length,2);assert.equal(em.saves[0].sv,9)
 assert.deepEqual(em.effects,['isolated','immB'])
 assert.equal(resolve(equip(7)).damage,2)
 assert.deepEqual(resolve(equip(213),[6],{...v,type:'LI'}).effects,['isolated'])
 assert.deepEqual(resolve(equip(175),[6],{...v,traits:{immuneBts:true}}).effects,[])
})
test('T2 extra critical save deals one wound, AP + T2, crit immunity',()=>{
 const p=resolve(equip(42),[12]);assert.equal(p.damage,3);assert.equal(p.groups[0].loss,3)
 assert.equal(resolve(equip(224),[12],{...v,traits:{immuneCrit:true}}).damage,2)
})
test('Viral, Plasma, Monofilament, PARA, Stun and Shock',()=>{
 const viral=resolve(equip(83));assert.equal(viral.damage,2);assert.deepEqual(viral.effects,['shock'])
 assert.equal(resolve(equip(83),[6],{...v,stat:'STR'}).damage,1)
 assert.deepEqual(resolve(equip(40),[12]).saves.map(x=>x.stat),['ARM','BTS','ARM'])
 assert.ok(resolve(equip(9)).damage>v.hp)
 const para=resolve(equip(187));assert.equal(para.saves[0].sv,6);assert.equal(para.damage,0);assert.deepEqual(para.effects,['immA'])
 assert.deepEqual(resolve(equip(72)).effects,['stunned']);assert.equal(resolve(equip(72)).damage,0)
 assert.equal(resolve(equip(211),[6],{...v,traits:{immuneShock:true}}).effects.length,0)
})
test('Continuous damage repeats only failed non-critical saves, stops at success or death',()=>{
 const p=resolve(equip(57),[-1],v,{},[20,20,1])
 assert.equal(p.damage,2);assert.equal(p.groups.length,3)
 assert.equal(resolve(equip(57),[-1]).saves.length,3)
 assert.equal(resolve(equip(89),[12],v,{},[1,20]).saves.length,2)
})
test('Direct template bounds and impact elevation, terrain obstruction, friend cancellation',()=>{
 const b=man(2,6),f=man(3,4,0,0),far=man(4,19),tall=man(5,5,0);tall.z=4
 assert.deepEqual(area(a,v,a,equip(65),[a,v,b,far,tall],[]).hits,[1,2])
 assert.equal(area(a,v,a,equip(65),[a,v,f],[]).can,false)
 assert.equal(area(a,v,a,equip(65),[a,v],[],45).can,false)
 assert.deepEqual(area(a,v,a,equip(58,1),[a,v,b,tall],[]).hits,[1,2])
 const wall={x:5.49,y:-5,w:.02,h:10,height:4}
 b.x=6.65
 assert.deepEqual(area(a,v,a,equip(58,1),[a,v,b],[wall]).hits,[1])
})
test('Distance, partial cover, weapon range and friendly models alter the AI choice',()=>{
 const calc=(u,t)=>{const r=rangeMod(u.key,t.x);return {d:t.x,r,sv:12+r-(t.c?3:0),c:t.c}}
 const pick=(guns,t=v,extras=[],reactive=false)=>pickWeapon({...a,ranged:guns},t,a,calc,[a,t,...extras],[],reactive)?.w
 assert.equal(pick([equip(2),equip(69)],v,[],true).id,69)
 assert.equal(pick([equip(2),equip(69)],{...v,x:28}).id,2)
 assert.equal(pick([equip(89),equip(89,1)]).template,null)
 assert.equal(pick([equip(89),equip(89,1)],{...v,c:true}).template,'circle')
 assert.equal(pick([equip(18)],v,[man(3,4,0,0)]),undefined)
})
function air(){
 const p=readArmy(examples[5].code,d).units.filter(u=>u.combatJump)
 p.forEach((u,id)=>Object.assign(u,{id,offTable:true,hp:u.max,airborneOrderAvailable:true,deploymentSide:'south'}))
 return {p,env:{troops:p,walls:[],tokens:1,regular:1}}
}
test('Air party requires one group, command token, regular order, matching training and common skill',()=>{
 const {p:[x,y],env}=air()
 for(const c of [{combatGroup:2},{irregular:true},{combatJump:false},{isolated:true}])assert.ok(restriction(x,{...y,...c},'combatJump',env))
 for(const c of [{tokens:0},{regular:0}])assert.ok(restriction(x,y,'combatJump',{...env,...c}))
 assert.equal(restriction(x,y,'combatJump',env),'')
})
test('No rolls before full validation. Reserve successful bases while choosing fallback, no rerolls',()=>{
 const {p,env}=air(),spots=[{p:{x:2,y:5}},{p:{x:6,y:5}}]
 let n=0
 const dice=()=>[++n===1?1:20]
 assert.throws(()=>draftAir(p,'combatJump',[spots[0],spots[0]],env,dice));assert.equal(n,0)
 const jobs=draftAir(p,'combatJump',spots,env,dice)
 assert.ok(jobs[1].fallbackPending)
 assert.equal(checkDrop(p[1],spots[0].p,'combatJump',reserve(env,jobs)).can,false)
 jobs[1]=landing(p[1],{x:1,y:24},'combatJump',reserve(env,jobs),dice,jobs[1])
 assert.equal(n,2);assert.equal(jobs[1].die,20);assert.ok(jobs[1].p.y>23)
 assert.ok(p.every(u=>u.offTable))
})
test('Friendly explosion cancellation, simultaneous coordinated parachutists and AI landings',()=>{
 const {p,env}=air()
 const jobs=draftAir(p,'combatJump',[{p:{x:2,y:5}},{p:{x:4,y:5}}],env,()=>[1])
 assert.ok(groupEffects(p,jobs,env)[1].cancelled)
 const edge=draftAir(p,'parachutist',[{p:{x:-24,y:5}},{p:{x:24,y:5}}],env,()=>assert.fail())
 assert.ok(edge.every(j=>!j.die))
 const ai=aiDrop(p[0],env,()=>false,()=>[1])
 assert.equal(ai.length,2);assert.equal(ai[0].action,ai[1].action)
})
test('Hac Tao uses the real G1 slot, rigid leg joints and exactly 37 mm above its base',()=>{
 assert.equal(list.units[3].unitId,131);assert.equal(list.units[3].s,2)
 const xyz=Object.values(pack.geo.Chest).flatMap(([ar])=>ar.filter((_,i)=>i%3===1))
 assert.equal(Math.max(...xyz),145.416)
 assert.equal(Object.keys(pack.geo).length,7)
})
