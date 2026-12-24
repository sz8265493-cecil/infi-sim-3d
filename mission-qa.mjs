import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readArmy,examples,opponent} from './army17.js'
import {encodeArmyCode,decodeArmyCode} from './faq-sim/army-code.js'
import {orderSource,payOrder,leavesOnSpend,stageArmy,tier,standings,reservesForTurn,leaderMissing,appoint,successors,placementError} from './operation.js'
import {widthOf,bodyHeight,reach} from './scale.js'
import {createSquads} from './squads.js'
import * as SB from './faq-sim/speedball.js'
import {assist,shield} from './supply17.js'
const db=JSON.parse(gunzipSync(readFileSync('army17.gz')))
const read=i=>readArmy(examples[i].code,db)
const code=(fid,keys)=>encodeArmyCode({factionId:+fid,factionName:db.factions[fid].slug,name:'Index test',pointsLimit:300,groups:[{id:1,members:keys.map(k=>{
 const [unitId,groupId,optionId]=k.split('/').map(Number)
 return {unitId,groupId,optionId}
})}]})
test('46 catalogs, 45 with LT options plus a non-aligned unit catalog',()=>{
 const missing=[],bodies=new Set,paints=new Set
 for(const [fid,f] of Object.entries(db.factions)){
  const rows=Object.entries(f.rows),lts=rows.filter(([k,u])=>u.sk.some(v=>v[1]==='Lieutenant'))
  let leader
  for(const [k] of lts)try{const a=readArmy(code(fid,[k]),db);leader=k;paints.add(a.colors[0]);break}catch{}
  if(!leader){missing.push(fid);continue}
  for(const [k,v] of rows)if(!bodies.has(v.s)&&v.s>0&&v.s<=8){
   let a
   try{a=readArmy(code(fid,[leader,k]),db)}catch{continue}
   const u=a.units[1]
   assert.equal(u.s,v.s)
   assert([u.max,u.arm,u.ph,u.bs,u.move,u.second,u.traits.mim,u.bts,u.wip,u.primary.ps,u.primary.b].every(Number.isFinite),v.en)
   bodies.add(v.s)
  }
 }
 console.log('Catalog',Object.keys(db.factions).length,'missing',missing,'body types',[...bodies].sort(),'base paints',paints.size)
 assert.equal(Object.keys(db.factions).length,46);assert.deepEqual(missing,['901'])
 assert.equal(Object.values(db.factions[901].rows).filter(u=>u.orders.some(o=>o.type==='LIEUTENANT')).length,0)
 assert(paints.size>=10)
 assert.deepEqual([...bodies].sort(),[1,2,3,4,5,6,7,8])
})
test('old lists, team points, group order and official links',()=>{
 const a=read(0),b=read(1),c=read(2),other=opponent()
 assert.deepEqual([a.cost,a.swc,b.cost,b.swc,c.cost,c.swc,other.reduce((s,u)=>s+u.points,0),other.reduce((s,u)=>s+Number(u.swc),0)],[300,5.5,300,5.5,299,5,300,6])
 assert.deepEqual([a.units.length,b.units.length,c.units.length,other.length],[10,15,14,10])
 assert.equal(readArmy('https://infinityuniverse.com/army/list/'+examples[1].code,db).force,b.force)
 const list=decodeArmyCode(examples[0].code)
 assert.throws(()=>readArmy('abc',db))
 assert.throws(()=>readArmy(encodeArmyCode({...list,pointsLimit:200}),db),/300/)
 list.groups[0].members[0].optionId=32000
 assert.throws(()=>readArmy(encodeArmyCode(list),db),/配置/)
})
test('physical sizes, table edge and same floor do not use a fixed S2',()=>{
 for(const [i,[w,h]] of [[25,25],[25,40],[40,32],[55,32],[40,45],[40,55],[55,67],[70,70]].entries()){
  const u={s:i+1,team:0,deploymentSide:'south'}
  assert(Math.abs(widthOf(u)*50.8-w)<.00001&&Math.abs(bodyHeight(u)*25.4-h)<.00001)
  const p={x:6,y:12+widthOf(u),z:0}
  assert(!placementError(u,p,{units:[]},[]))
  assert(placementError(u,{...p,y:p.y-.001},{units:[]},[]))
  const v={...p,s:4,placed:true,x:p.x+reach(u,{s:4})-.01}
  assert(placementError(u,p,{units:[v]},[]))
 }
})
test('tie, both failures, opposite edges, locked wave, bonus reserve, zero-cost initial teams',()=>{
 let formed=0
 for(let j=0;j<6;j++){
  const rolls=[[7,7],[19,20],j%2?[19,3]:[3,19]]
  const game=stageArmy(read(j%3),[],()=>rolls.shift())
  assert(game.roll().reroll);assert(game.roll().reroll)
  assert.equal(game.roll().winner,j%2)
  if(!(j%2))game.keep('initiative')
  game.begin({side:'north',deploy:j%3===1?0:1})
  assert.equal(game.p.sides[0],j%2?'north':'south')
  for(let i=0;i<4;i++){
   assert.equal(game.side(),(game.p.firstDeployment+i)%2)
   if(!game.side()&&i<2&&!game.p.firstTurn){
    game.p.extraReserve=[1,0]
    game.reserve([0,1])
    assert(game.units[0].deploymentPending)
   }
   const v=game.editable()[0];game.commit()
   assert.throws(()=>game.place(v,2,15),/固定/)
  }
  assert(game.units.every(v=>(v.placed||v.offTable&&!v.placed&&(v.combatJump||v.parachutist))&&v.deploymentLocked&&!v.deploymentPending))
  const tokens=[4,4],sq=createSquads({troops:game.units,tokens})
  const f=sq.plans(game.units[0])[0]
  if(f){sq.initial([f]);assert.equal(sq.groups(0).length,1);formed++}
  assert.deepEqual(tokens,[4,4])
 }
 assert(formed>0)
})
test('failed infiltration goes to the back edge and loses marker',()=>{
 let i=0
 const g=stageArmy(read(0),[],()=>i++?[20]:[2,20])
 g.roll();g.keep('initiative');g.begin()
 const v=g.editable().find(u=>u.infiltration)
 assert(v);v.infiltrationAttempt=true;v.camo=true
 g.place(v,5,-3,0);g.commit()
 assert(v.infiltrationFailed&&!v.camo&&Math.abs(v.y+widthOf(v)-24)<.00001)
})
test('separate personal and regular orders, succession, mission OP boundaries',()=>{
 const a=read(1).units,b=opponent(),lt=a.find(v=>v.lieutenant)
 for(const v of [...a,...b])v.hp=v.max
 const bank=reservesForTurn(a);assert(bank[1]&&bank[2]&&bank[1]<=10&&bank[2]<=10)
 assert.deepEqual([0,74,75,150,151,250,251,300].map(tier),[0,0,1,1,3,3,4,4])
 assert.deepEqual(standings([...a,...b],true).map(v=>v.score),[4,4])
 lt.hp=0;lt.state='unconscious';assert(leaderMissing(a))
 assert(successors(a).every(v=>v.type!=='REM'&&!v.irregular))
 appoint(a);assert(!leaderMissing(a))
 for(const v of a)v.hidden=true
 assert.equal(standings([...a,...b],true)[1].score,10)
})
test('supply drop, edge fallback, pickup along actual path, heal / repair / reset',()=>{
 const state={phase:'play',team:0,pregame:{stage:'ready',firstTurn:0,sides:['south','north']},commandTokens:[3,4],units:[]}
 assert(SB.logistics(state,0,true).can&&SB.logistics(state,1,false).can)
 assert.equal(state.commandTokens[0],2)
 assert(SB.request(state).can)
 assert(SB.land(state,{x:20,y:12,z:0},20).failed)
 assert(!SB.land(state,{x:6,y:40,z:0},0).can)
 assert(SB.land(state,{x:6,y:48-SB.RADIUS,z:0},0).can)
 state.speedballDrop.pods[1].item=SB.chart(19)
 assert(SB.land(state,{x:8,y:7,z:0},15).can)
 const a={team:0,id:2,hp:1,s:2,states:[]}
 assert.equal(SB.pickup(state,a,[{x:3,y:7},{x:12,y:7}]).length,1);assert.equal(shield(a),2)
 const [u,v]=read(0).units;Object.assign(u,{id:0,x:2,y:7,hp:1});Object.assign(v,{id:1,x:2+reach(u,v),y:7,hp:0,state:'unconscious'})
 for(const [item,stat] of [['vita','VITA'],['repairs','STR'],['switch','STR']]){
  v.stat=stat;v.hp=item==='switch'?1:0;v.state=v.hp?'normal':'unconscious';v.isolated=item==='switch'
  u.speedballItem=item
  const check=assist(u,v);assert(check.can,check.reason);check.commit()
  assert(v.hp===1&&!v.isolated&&!u.speedballItem)
 }
})

test('saved Military Orders rosters preserve all profiles, groups, limits and points',()=>{
 const a=readArmy(examples[4].code,db,{practice:true}),b=read(2)
 assert.throws(()=>read(4),/AVA 1/)
 assert.equal(a.limits.length,1)
 assert.equal(a.units.filter(u=>u.unitId===19).length,2)
 assert.deepEqual([a.force,a.cost,a.swc,a.units.length],['10月26日mo',300,4,15])
 assert.deepEqual([b.force,b.cost,b.swc,b.units.length],['5月月赛',299,5,14])
 for(const army of [a,b]){
  const groups=decodeArmyCode(examples[army===a?4:2].code).groups
  assert.deepEqual(army.units.map(u=>[u.combatGroup,u.unitId,u.groupId,u.optionId]),groups.flatMap(g=>g.members.map(m=>[g.id,m.unitId,m.groupId,m.optionId])))
 }
})
test('team leader reserves Lieutenant Order, tactical count and group banks remain independent',()=>{
 const team=readArmy(examples[4].code,db,{practice:true}).units
 for(const u of team)u.hp=u.max
 const bank=reservesForTurn(team),lt=team.find(u=>u.lieutenant)
 lt.ftId='active'
 const balance=bank.slice()
 assert.equal(orderSource(lt,bank),'regular')
 payOrder(lt,bank,orderSource(lt,bank))
 assert.equal(bank[1],balance[1]-1)
 assert.equal(bank[2],balance[2])
 assert.equal(lt.extra,1)
 bank[1]=0
 assert.equal(orderSource(lt,bank),'lieutenant')
 assert(leavesOnSpend(lt,orderSource(lt,bank)))
 payOrder(lt,bank,orderSource(lt,bank))
 assert.equal(orderSource(lt,bank),null)
 assert.equal(bank[2],balance[2])
 const captain={...lt,tactical:1,ltOrders:1}
 const next=reservesForTurn([captain])
 for(const k of ['tactical','regular','lieutenant']){
  assert.equal(orderSource(captain,next),k)
  payOrder(captain,next,k)
 }
 assert.equal(orderSource(captain,next),null)
})
test('combat groups restrict initial teams and personal activation removes a member',()=>{
 const game=stageArmy(readArmy(examples[4].code,db,{practice:true}),[],()=>[1,19])
 game.roll();game.keep('initiative');game.begin()
 for(let j=0;j<4;j++)game.commit()
 const us=game.units,lt=us.find(u=>u.lieutenant&&!u.side)
 const sq=createSquads({troops:us,battle:game})
 const f=sq.plans(lt).find(o=>o.ids.includes(lt.id)&&o.ids.length>=3)
 assert(f)
 us[f.ids.find(id=>id!==lt.id)].combatGroup=2
 assert(!sq.plans(lt).some(o=>o.ids.includes(lt.id)&&o.ids.some(id=>us[id].combatGroup===2)))
 for(const id of f.ids)us[id].combatGroup=1
 sq.initial([{...f,leaderId:f.leaders[0]}])
 assert(sq.find(lt))
 assert.deepEqual(sq.begin(lt,false,null,'lieutenant').map(u=>u.id),[lt.id])
 assert(!sq.find(lt))
})
