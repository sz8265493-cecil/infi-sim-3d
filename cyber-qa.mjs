// node cyber-qa.mjs           Pure rule and planner checks.
// node cyber-qa.mjs --ui      Also exercise the real HTML panel in Chrome.
import assert from 'node:assert/strict'
import './cyber-qa-repeaters.mjs'
import {deployment} from './team.js'
import {createCyber} from './cyber.js'
import {ready} from './life.js'
import {resolveDice} from './rules2d/engine.js'

const R=12.5/25.4,reach=8+2*R
const units=deployment('').units.map((u,id)=>({...u,id,hp:u.max,z:0}))
const b=units.filter(t=>!t.side),r=units.filter(t=>t.side)
const blue=b[6],red=r[9]
const at=(u,x,y=0,z=0)=>Object.assign(u,{x,y,z})
function board(...troops){
 const living=s=>troops.filter(t=>t.side===s&&ready(t))
 return createCyber({troops,living,R,can:()=>true,blocked:()=>true,calc:()=>({sv:12})})
}
const c=board(...units)
assert.deepEqual(units.filter(c.capable),[blue,red])
for(const [actor,foes] of [[blue,r],[red,b]]){
 const count={}
 for(const t of foes)for(const k of ['spotlight','oblivion','carbonite','trinity','totalControl']){
  const info=c.check(actor,t,k,{x:0,y:0},{x:5,y:0})
  if(info)count[k]=(count[k]||0)+1
 }
 assert.deepEqual(count,{spotlight:10,oblivion:6,carbonite:6})
}
// Exercise the exact base-edge boundary, vertically disjoint cylinders and
// declaration-only visibility (the board fixture is a solid wall).
at(blue,0)
const knight=at(r[0],reach)
assert.equal(c.check(blue,knight,'carbonite').ps,6)
assert.equal(c.check(blue,knight,'carbonite').burst,2)
assert.equal(c.check(blue,knight,'carbonite',blue,knight,true).burst,1)
knight.x+=.001
assert.equal(c.check(blue,knight,'carbonite'),null)
knight.x-=.002
knight.z=10
assert.equal(c.check(blue,knight,'carbonite'),null)
at(knight,4)
at(red,5)
assert.equal(c.check(red,blue,'carbonite').ps,7)
assert.equal(c.check(blue,red,'oblivion').ammo,'AP')
assert.equal(c.check(blue,b[1],'spotlight'),null)
assert.equal(c.check(blue,blue,'spotlight'),null)
assert.equal(c.check(knight,blue,'spotlight'),null)
assert.equal(c.check(blue,red,'trinity'),null)
assert.equal(c.check(blue,red,'totalControl'),null)
for(const flag of ['hidden','camo']){
 knight[flag]=true
 assert.equal(c.check(blue,knight,'spotlight'),null)
 assert.deepEqual(board(blue,knight).plans(blue),[])
 assert.equal(c.defense(blue,knight,{zone:true}),null)
 knight[flag]=false
 blue[flag]=true
 assert.ok(c.check(blue,knight,'spotlight'))
 assert.equal(board(blue,knight).defense(blue,knight,{zone:true}).kind,'hack')
 assert.equal(blue[flag],true)
 blue[flag]=false
}
for(const flag of ['immA','immB','isolated']){
 blue[flag]=true
 assert.equal(c.capable(blue),false)
 assert.equal(c.check(blue,knight,'spotlight'),null)
 assert.deepEqual(c.plans(blue),[])
 assert.equal(c.canReset(blue),flag!=='immA')
 assert.equal(c.defense(blue,knight,{zone:true},true)?.kind,flag==='immA'?undefined:'reset')
 assert.equal(c.bestAI(blue)?.kind,flag==='immA'?undefined:'reset')
 blue[flag]=false
}
for(const state of ['unconscious','unconscious2','dead']){
 Object.assign(blue,{hp:0,state})
 assert.equal(c.capable(blue),false)
 assert.equal(c.canReset(blue),false)
 assert.equal(c.check(blue,red,'oblivion'),null)
 assert.equal(c.defense(blue,red,{zone:true},true),null)
}
blue.state='nwi'
assert.ok(c.capable(blue)&&c.canReset(blue))
assert.equal(c.check(blue,red,'carbonite').ps,6)
Object.assign(blue,{hp:blue.max,state:'normal'})

// Explicit save plans for the whole Army profile, including AP rounding,
// extra critical saves, and the owner's actual TinBot Firewall (-6).
const shang=at(b[0],2)
assert.equal(c.firewall(shang),-6)
const direct=c.check(red,shang,'oblivion')
assert.equal(direct.sv,7)
assert.equal(direct.saveSV,10)
assert.equal(c.check(red,shang,'carbonite').saveSV,16)
const friend=at(b[2],2,3)
assert.equal(c.check(red,friend,'spotlight').sv,13)
shang.ftId=friend.ftId='ft-1'
const shared=c.check(red,friend,'spotlight')
assert.equal(shared.sv,7)
assert.equal(shared.saveSV,8)
assert.equal(c.check(red,blue,'spotlight').sv,13)
shang.ftId='ft-2'
assert.equal(c.firewall(friend),0)
assert.equal(c.save(red,friend,shared,[7],n=>Array(n).fill(8)).loss,0)
shang.ftId=friend.ftId
shang.isolated=true
assert.equal(c.firewall(friend),0)
shang.isolated=false
friend.isolated=true
assert.equal(c.firewall(friend),0)
friend.isolated=false
Object.assign(shang,{state:'unconscious',hp:0})
assert.equal(c.firewall(friend),0)
Object.assign(shang,{state:'normal',hp:shang.max})
const extra={...shang,id:111,equip:[{name:'TinBot: Firewall',mod:['-3']}]}
assert.equal(board(extra,friend,shang).firewall(friend),-6)
assert.equal(board({...extra,side:1},friend).firewall(friend),0)
delete shang.ftId;delete friend.ftId
{
 const troops=deployment('').units.map((u,id)=>({...u,hp:u.max,id,z:0}))
 const squads=createSquads({troops,can:()=>true})
 const owner=troops[0],haidao=troops[8],enemy=troops[19],cyber=board(...troops)
 squads.deploy()
 assert.ok(owner.ftId&&owner.ftId===haidao.ftId)
 at(enemy,haidao.x+3,haidao.y)
 const supported=cyber.check(enemy,haidao,'carbonite')
 assert.equal(supported.sv,7)
 assert.equal(supported.saveSV,13)
 squads.cancel(owner)
 const solo=cyber.check(enemy,haidao,'carbonite')
 assert.equal(solo.sv,13)
 assert.equal(solo.saveSV,10)
}
const rolls={spotlight:0,carbonite:0,oblivion:0}
for(const [program,sv,effect,n] of [['carbonite',9,'immB',2],['oblivion',6,'isolated',1],['spotlight',7,'targeted',1]]){
 const info=c.check(blue,red,program)
 assert.equal(info.saveSV,sv)
 assert.equal(c.save(blue,red,info,[],()=>assert.fail('miss should not roll saves')),null)
 // Enumerate all 400 ordered pairs of active dice per program, then all
 // independent results for one save at its threshold.
 for(let a=1;a<=20;a++)for(let b=1;b<=20;b++){
  const hits=[a,b].filter(x=>x<=13)
  const plan=c.save(blue,red,info,hits,m=>Array(m).fill(sv))
  assert.equal(plan?.values.length??0,hits.length*n+hits.filter(x=>x===13).length)
  assert.equal(plan?.loss??0,0)
  assert.equal(plan?.effect??null,null)
  rolls[program]++
 }
 for(let die=1;die<=20;die++){
  const group=c.save(blue,red,info,[13],m=>[die,...Array(m-1).fill(sv)])
  assert.equal(group.values.length,n+1)
  assert.equal(group.effect,die>sv?effect:null)
  assert.equal(group.loss,die>sv?1:0)
  assert.equal(group.stat,'BTS')
  assert.equal(red.hp,red.max)
  assert.equal(!!red[effect],false)
 }
 assert.equal(c.commit(red,effect).length>0,true)
 assert.equal(red[effect],true)
 assert.equal(red.hp,red.max)
 assert.equal(c.resettable(red),true)
 assert.equal(c.resetSV(red),effect==='isolated'?4:10)
 if(effect==='targeted')assert.equal(c.check(blue,red,'carbonite').sv,16)
 c.clear(red)
 assert.equal(c.resettable(red),false)
}
Object.assign(red,{targeted:true,isolated:true,immB:true})
assert.equal(c.resetSV(red),1)
assert.equal(c.clear(red).includes('孤立'),true)
assert.equal(c.resetSV(red),13)
const sixth=b[9]
sixth.targeted=true
assert.equal(c.resetSV(sixth),13)
sixth.immB=true
assert.equal(c.resetSV(sixth),10)
c.clear(sixth)
friend.ftLevel=5;friend.targeted=true
assert.equal(c.resetSV(friend),13)
delete friend.ftLevel;c.clear(friend)
const nc=board(blue,knight)
assert.equal(nc.defense(knight,blue,{zone:true},true).sv,13)
assert.equal(nc.defense(blue,knight,{seen:false,zone:true}).kind,'hack')
assert.equal(nc.defense(blue,knight,{zone:false}),null)
assert.equal(nc.defense(knight,blue,{zone:true}),null)
assert.equal(nc.bestAI(blue).program,'carbonite')
assert.equal(board(blue,red).bestAI(red).program,'oblivion')
at(r[2],20)
assert.equal(board(blue,r[2]).bestAI(blue).kind,'pitcher')
at(r[2],1,3)
assert.equal(board(blue,r[2]).bestAI(blue).program,'spotlight')
const result=resolveDice([3,9],13,[10],nc.resetSV(knight))
assert.deepEqual(result.a,[])
assert.deepEqual(result.b,[10])
assert.equal(nc.save(blue,knight,nc.check(blue,knight,'carbonite'),result.a,()=>assert.fail()),null)
at(knight,reach+.1)
const step=nc.bestAI(blue)
assert.ok(Math.abs(step.d-.1)<1e-6)
assert.equal(step.path.length,1)
assert.equal(nc.plans(blue,.09).length,0)
at(knight,reach+2)
const previous={x:2.5,y:0,z:0,d:2.5}
assert.equal(nc.plans(blue,0,[previous])[0].origin,previous)
const ghost=at(b[1],1.1)
ghost.hidden=true
assert.equal(board(blue,ghost,knight).bestAI(blue).path.length,1)
ghost.hidden=false
for(const job of board(blue,ghost,knight).plans(blue)){
 assert.ok(job.d<=blue.move)
 assert.notEqual(job.path[0].y,0)
}
console.log('Army and status restrictions, shared TinBot, WIP, BTS, Reset, ARO, AI and routes passed',rolls)

if(process.argv.includes('--ui')){
 const {chromium}=await import('playwright-core')
 const {buildSync,stop}=await import('esbuild')
 const {readFileSync}=await import('node:fs')
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const stylesheet=readFileSync('shell.html','utf8').split('<style>')[1].split('</style>')[0]
  await page.setContent('<style>'+stylesheet+readFileSync('cyber.css','utf8')+'</style><dialog id="modal"></dialog>')
  const code=buildSync({stdin:{contents:`
   import {deployment} from './team.js'
   import {createCyber} from './cyber.js'
   const troops=deployment('').units.map((u,id)=>({...u,id,hp:u.max,z:0,x:u.side?3+u.slot*.5:-5,y:0}))
   const hero=troops.find(v=>!v.side&&v.slot===6)
   Object.assign(hero,{x:0,y:0})
   const modal=document.getElementById('modal')
   const cyber=createCyber({troops,living:s=>troops.filter(u=>u.side===s),R:12.5/25.4,blocked:()=>true,
    can:()=>true,$:id=>document.getElementById(id),popup:html=>{modal.innerHTML=html;if(!modal.open)modal.showModal()}})
   window.accepted=[]
   window.menu=()=>cyber.menu(hero,j=>window.accepted.push([j.kind,j.target?.name||null,j.program]))
   window.menu()
   `,resolveDir:process.cwd()},write:false,bundle:true}).outputFiles[0].text
  await page.addScriptTag({content:code})
  const select=s=>page.locator(s).click({timeout:2500})
  assert.equal(await page.locator('[data-cyber-target]').count(),10)
  await select('[data-cyber-target="6"]')
  assert.equal(await page.locator('[data-cyber-program]').count(),1)
  await select('#cyberBack')
  assert.deepEqual(await page.evaluate(()=>accepted),[])
  for(const [width,height] of [[1280,720],[960,540],[390,844]]){
   await page.setViewportSize({width,height})
   await page.evaluate(()=>menu())
   await select('[data-cyber-target="4"]')
   assert.equal(await page.locator('[data-cyber-program]').count(),3)
   assert.ok(await page.evaluate(()=>modal.scrollWidth<=modal.clientWidth))
   await select('[data-cyber-program=carbonite]')
   assert.match(await page.locator('[data-cyber-program=carbonite]').innerText(),/PS 6/)
   await select('#cyberGo')
   assert.deepEqual(await page.evaluate(()=>accepted.at(-1)),['hack','医院骑士','carbonite'])
  }
  await page.evaluate(()=>menu())
  await select('#cyberReset')
  await select('#cyberGo')
  assert.deepEqual(await page.evaluate(()=>accepted.at(-1)),['reset',null,null])
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Chrome: 10 targets, cancel, program, reset, 1280/960/390 layouts passed')
 }finally{await browser.close();stop()}
}

// Actual order resolution with the current squad and reaction systems.
// The fixture substitutes an empty lane or one solid wall for the 3D map.
import {reactions} from './reaction.js'
import {createSquads} from './squads.js'
import {createFieldcraft} from './fieldcraft.js'
import {dist,critical,WEAPONS} from './legacy.js'
function fight([blueSlot,redSlot],wall=true){
 const pair=[b[blueSlot],r[redSlot]].map((u,i)=>({...u,hp:u.max,state:'normal',
  x:i*4,y:0,z:0,hidden:false,camo:false,immA:false,immB:false,isolated:false,targeted:false,
  root:{rotation:{y:0}}}))
 const events=[]
 let tape=[]
 const base={troops:pair,living:s=>pair.filter(t=>ready(t)&&t.side===s),R,advanced:true,
   blocked:()=>wall,can:()=>true,calc:()=>({sv:12,r:0,c:false}),cover:()=>false,dist,
   WEAPONS,critical,angle:()=>0,resolveDice,armorSave:(u,t)=>u.shotPS+t.arm,
   now:()=>0,log:()=>{},walls:[],turn:()=>1,
   roll:n=>{assert.ok(n<=tape.length,'extra D20 '+n+' available '+tape);return tape.splice(0,n)},
   observe:(u,k,react)=>events.push([u.id,k,react])}
 const cyber=createCyber(base)
 const squads=createSquads(base),field=createFieldcraft(base)
 const aro=reactions({...base,cyber,squads,field})
 function run(actor,job,dice,move=null){
  tape=dice.slice()
  aro.begin(actor,job)
  if(move)move(aro,job)
  const rr=aro.settle(job.kind,job.target,job.origin,0,job)
  assert.ok(rr,'order not resolved '+job.kind)
  assert.deepEqual(tape,[])
  assert.equal(aro.settle(job.kind,job.target,job.origin,0,job),null)
  return rr
 }
 return {u:pair[0],v:pair[1],run,cyber,aro,events}
}
{
 const {u,v,run,cyber,aro,events}=fight([6,1])
 const rr=run(u,{kind:'hack',program:'carbonite',target:v},[7,13,8,8,10,20])
 assert.deepEqual(rr.rolls.map(x=>[x.kind,x.sv,x.opposed,x.kept]),[['hack',13,true,[13]],['reset',13,true,[]]])
 assert.equal(rr.saves[0].sv,9)
 assert.equal(rr.saves[0].loss,2)
 assert.deepEqual(events,[[u.id,'hack',false],[v.id,'reset',true]])
 assert.equal(v.immB,true)
 assert.equal(v.hp,v.max)
 aro.begin(v)
 assert.equal(aro.settle('shot',u),null)
 assert.equal(aro.settle('dodge'),null)
 at(u,20)
 assert.equal(run(v,cyber.bestAI(v),[10]).rolls[0].sv,10)
 assert.equal(v.immB,false)
}
{
 const {u,v,run,cyber,aro}=fight([6,1])
 const job={kind:'hack',program:'carbonite',target:v}
 aro.begin(u,job)
 assert.equal(aro.settle('hack',v,{...aro.path[0]},0,job),null)
 aro.seal()
 assert.equal(aro.settle('hack',v,aro.path[0],0,job),null)
 at(v,2*R)
 aro.begin(u,job)
 assert.equal(aro.settle('hack',v,null,0,job),null)
 at(v,6.5)
 const rr=run(u,job,[4,20,7],(a,j)=>{
  u.x=-3;a.scan()
  assert.equal(cyber.check(u,v,j.program),null)
  j.origin=a.path[0]
 })
 assert.equal(rr.rolls[0].origin.d,0)
 assert.equal(rr.rolls[0].program,'carbonite')
 assert.equal(u.x,-3)
 assert.equal(rr.saves.length,0)
}
{
 const {u,v,run,cyber}=fight([6,9])
 const attack=cyber.bestAI(u)
 assert.equal(attack.program,'oblivion')
 const rr=run(u,attack,[8,12,11,7])
 assert.deepEqual(rr.rolls.map(x=>[x.kind,x.opposed,x.kept]),[['hack',true,[12]],['hack',true,[]]])
 assert.equal(rr.saves[0].sv,6)
 assert.equal(v.isolated,true)
 const recover=run(v,cyber.bestAI(v),[3,2])
 assert.deepEqual(recover.rolls.map(x=>[x.kind,x.sv,x.opposed]),[['reset',4,true],['hack',13,true]])
 assert.equal(v.isolated,false)
}
{
 const {u,v,run}=fight([1,9],false)
 const rr=run(u,{kind:'shot',target:v},[4,5,6,7,8,11,2])
 assert.deepEqual(rr.rolls.map(x=>[x.kind,x.opposed,x.kept]),[['shot',true,[]],['hack',true,[8]]])
 assert.equal(u.immB,true)
}
{
 const {u,v,run}=fight([7,9],false)
 const rr=run(u,{kind:'shot',target:v},[20,20,20,10,10,10,11])
 assert.equal(rr.rolls[1].sv,10)
 assert.equal(rr.saves[0].values.length,3)
 assert.equal(u.immB,true)
}
{
 const {u,v,run}=fight([1,9],false)
 u.camo=true
 const rr=run(u,{kind:'shot',target:v},[20,20,20,20,5,1,1])
 assert.equal(u.camo,false)
 assert.equal(rr.rolls[1].kind,'hack')
 assert.equal(rr.rolls[1].sv,10)
}
{
 const {u,run}=fight([1,9])
 const rr=run(u,{kind:'dodge'},[7,8,11,2])
 assert.deepEqual(rr.rolls.map(x=>[x.kind,x.opposed]),[['dodge',false],['hack',false]])
 assert.equal(u.immB,true)
}
{
 const {u,run}=fight([2,0],false)
 u.targeted=true
 const rr=run(u,{kind:'reset'},[7,6,1])
 assert.deepEqual(rr.rolls.map(x=>[x.kind,x.opposed]),[['reset',false],['shot',false]])
 assert.equal(u.targeted,false)
}
{
 const {u,v,run}=fight([6,0])
 v.immA=true
 const rr=run(u,{kind:'hack',target:v,program:'spotlight'},[7,20,1,20])
 assert.deepEqual(rr.rolls.map(x=>[x.kind,x.opposed]),[['hack',false],['dodge',false]])
 assert.equal(v.targeted,true)
}
console.log('Integrated orders: hack vs reset, hack, shot, dodge and normal Reset passed')
