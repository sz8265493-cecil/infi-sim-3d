import assert from 'node:assert/strict'
import {test} from 'node:test'
import {d as db} from './roster-fixtures.mjs'
import {readArmy,examples,opponent} from './army17.js'
import {checkDrop,landing,enterTable,planAir,jumpPH} from './airborne19.js'
import {present,ready} from './life.js'
import {widthOf} from './scale.js'
import {stageArmy,reservesForTurn,placementError,standings} from './operation.js'
import {createVertical} from './vertical.js'
import {duels} from './duel.js'
import {readFileSync} from 'node:fs'
import {planStairs} from './stairs.js'
const igl=()=>readArmy(examples[1].code,db)
function deploy(side='south'){
 const m=stageArmy(igl(),[],()=>[1,20])
 m.roll();m.keep('deployment');m.begin({first:0,deploy:0,side})
 return m
}
const roster=()=>{const m=deploy();for(let i=0;i<4;i++)m.commit();reservesForTurn(m.units.filter(u=>!u.side));return m.units}
test('D1 front edge includes the whole footprint on either side',()=>{
 for(const side of ['south','north']){
  const m=deploy(side),sgn=side==='south'?1:-1
  for(const [i,n] of [[0,4],[3,8]]){
   const u=m.units[i]
   assert.equal(u.forwardDeployment,n)
   const y=sgn*(12-n+widthOf(u))
   assert.equal(placementError(u,{x:8,y,z:0},{units:[]},[]),'')
   assert.match(placementError(u,{x:8,y:y-sgn*.005,z:0},{units:[]},[]),/部署区/)
  }
 }
 const enemy=opponent()
 assert.ok(enemy.some(v=>v.forwardDeployment===4)&&enemy.some(v=>v.forwardDeployment===8))
})
test('D2 both deployment options, order bank and off-board scoring',()=>{
 const m=deploy(),u=m.units[4]
 assert.ok(u.offTable&&!u.placed&&!present(u))
 m.standby(u,false);assert.ok(u.placed&&present(u))
 m.standby(u,true);assert.ok(!present(u))
 const team=roster().filter(t=>!t.side)
 const bank=reservesForTurn(team)
 assert.deepEqual(bank,reservesForTurn(team.filter(v=>!v.offTable)))
 assert.ok(team[4].privateOrder&&team[13].privateOrder)
 assert.equal(standings(team,true)[1].kills,team[4].points+team[13].points)
})
test('D3 legal roof, unsupported roof edge, marker, enemy zone, PH failure and a single draw',()=>{
 const u=roster()[4],env={troops:[u],walls:[{x:3,y:3,cx:5,cy:5,w:4,h:4,height:4,sn:0,cs:1}]}
 const check=(x,y,a='combatJump')=>checkDrop(u,{x,y},a,env)
 assert.equal(check(5,5).p.z,4);assert.ok(check(5,5).can)
 assert.ok(!check(3.02,5).can&&!check(0,0).can)
 env.nodes=[{x:-6,y:6}]
 assert.ok(!check(-6,6).can)
 env.walls.zones=[{x:9,y:0,r:2.34}]
 assert.ok(!check(9,1).can)
 assert.ok(!check(3,-20,'parachutist').can)
 assert.ok(check(-22,5,'parachutist').can)
 assert.ok(check(2,-20).can)
 let count=0
 const drop=(y,prior)=>landing(u,{x:2,y},'combatJump',env,()=>{count++;return [20]},prior)
 const pending=drop(-20)
 assert.ok(pending.fallbackPending&&u.offTable)
 assert.ok(drop(-20,pending).error)
 const done=drop(20,pending);enterTable(u,done)
 assert.equal(count,1);assert.ok(present(u)&&!u.privateOrder&&!done.success)
 assert.ok(!check(5,5).can)
 assert.throws(()=>enterTable(u,done))
})
test('D4 AI chooses a legal drop and public targets, explosion save remains replayable',()=>{
 const team=roster(),r=team.find(t=>t.side&&t.offTable),u=team[13],v=team.find(t=>t.side&&!t.offTable)
 reservesForTurn(team.filter(t=>t.side))
 const air=planAir(r,{troops:team,walls:[]},()=>false,()=>[1])
 assert.ok(air.success&&air.p)
 assert.ok(u.combatJumpExplosion);assert.equal(jumpPH(u),14)
 Object.assign(v,{x:-3,y:5,z:0})
 const env={troops:[u,v],walls:[]}
 const hit=()=>landing(u,{x:-3,y:7},'combatJump',env,()=>[2])
 const j=hit();assert.deepEqual(j.hits,[v.id])
 const scenes=duels({actor:u.id,before:team,after:team,arrival:j},[],[{from:u.id,id:v.id,side:1,values:[18],loss:1,weapon:'空降爆破'}])
 assert.deepEqual(scenes.map(s=>s.key),['roll','save'])
 env.troops.push({...team[1],x:-1,y:7})
 assert.ok(hit().cancelled)
})
test('D5 hidden deployment records a position and contributes no order to its group',()=>{
 const m=deploy(),u=m.units[2];u.hidden=true;u.prone=true
 for(let i=0;i<4;i++)m.commit()
 assert.ok(Object.isFrozen(u.hiddenRecord)&&u.hiddenRecord.prone&&u.x===u.hiddenRecord.x)
 const team=m.units.filter(t=>!t.side)
 assert.deepEqual(reservesForTurn(team),reservesForTurn(team.filter(t=>t!==u)))
 assert.equal(u.personal,1)
})

const source=readFileSync(new URL('harbor.js',import.meta.url),'utf8')
const {walls}=Function("const pi=Math.PI,red=0,navy=0,brass=0,bronze=0,verdigris=0,geo={},group=()=>({rotation:{}}),build=()=>{},freight=()=>{},hedge=()=>{},vent=()=>{},hauler=()=>{},footprints=[],walls=[];"+source.slice(source.indexOf('function place('),source.indexOf('// Perimeter'))+source.slice(source.indexOf('for(let s of [-1,1]){\n   function item'),source.indexOf('pavement({'))+'return {walls}')()
walls.stairs=planStairs(walls)
test('M1 actual southern corner in both directions, minimum movement and no stopping inside',()=>{
 const u={...igl().units[0],id:0,x:14.55,y:23.22,z:0,hp:1}
 const api=createVertical({walls,troops:[u],present,ready})
 for(const sign of [1,-1]){
  u.x=sign>0?14.55:15.88
  const v={x:sign,y:0}
  const path=api.autoCross(u,v,4,.2)
  assert.ok(path&&path.kind==='passage')
  assert.ok(path.path.some(p=>!api.can(u,p)))
  assert.ok(api.can(u,path.end))
  assert.ok(!api.autoCross(u,v,.45,.2))
  assert.ok(path.cost<1.5)
 }
})
test('M2 all six stair routes have legal S2 and S3 standing room',()=>{
 for(const s of [2,3]){
  const u={...igl().units[0],id:0,s,hp:1}
  const api=createVertical({walls,troops:[u],present,ready})
  for(const stair of walls.stairs){
   Object.assign(u,stair.foot)
   const first=api.stairs(u,4).find(j=>j.level==='中层平台')
   assert.ok(first,stair.id+' S'+s)
   Object.assign(u,first.path.at(-1))
   const second=api.stairs(u,4).find(j=>j.level==='屋顶')
   assert.ok(second,stair.id+' S'+s)
   assert.equal(second.path.at(-1).z,stair.height)
   assert.ok(first.cost+second.cost>stair.height&&first.cost<=4&&second.cost<=4)
  }
 }
})
