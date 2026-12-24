// node --test squads-qa.mjs
// Optional independent comparison: ARMY_SNAPSHOT=/path/to/201-and-103 node --test squads-qa.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createSquads} from './squads.js'
import {deployment,armyVersion} from './team.js'
import {CHARTS} from './rules2d/fireteam-data.js'
import {specialDice} from './rules2d/skills.js'
import {present} from './life.js'

const R=12.5/25.4
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
function fixture(hash='',wall=()=>false){
 const troops=deployment(hash).units.map((u,id)=>({...u,id,hp:u.max,z:0}))
 const tokens=[4,4],logs=[]
 const can=(u,p)=>!wall(p)&&troops.every(v=>v===u||!present(v)||Math.abs(v.z-p.z)>1.575||dist(v,p)>=2*R-1e-8)
 const ft=createSquads({troops,tokens,can,R,log:text=>logs.push(text)})
 const blue=troops.filter(v=>!v.side),red=troops.filter(v=>v.side)
 return {troops,tokens,logs,ft,blue,red,can}
}
const proposal=(models,tableIndex=0,type='DUO')=>({ids:models.map(u=>u.id),leaderId:models[0].id,tableIndex,type})
const slots=(troops,rows)=>rows.map(({ids})=>ids.map(id=>troops[id].slot+1).join('+')).sort()
const place=(u,x,y,z=0)=>Object.assign(u,{x,y,z})
const slotsMap=us=>us.map(u=>[u.x,u.y]).sort((a,b)=>a[0]-b[0])
const near=(actual,want)=>assert.ok(Math.abs(actual-want)<1e-5,actual+' ≠ '+want)

if(process.env.ARMY_SNAPSHOT)test('All relevant chart rows match the 7.26351.308 Army snapshot',()=>{
 const {troops}=fixture()
 for(const id of [103,201]){
   const army=JSON.parse(readFileSync(join(process.env.ARMY_SNAPSHOT,id+'.json')))
   assert.equal(army.version,armyVersion)
   const slugs=troops.filter(u=>u.factionId===id).map(u=>army.units.find(row=>row.id===u.unitId).slug)
   const filter=chart=>({...chart,teams:chart.teams.map(t=>({...t,units:t.units.filter(u=>slugs.includes(u.slug))}))})
   assert.deepEqual(filter(CHARTS[id].chart),filter(army.fireteamChart))
 }
})

test('The current lists allow four blue duos and no blue Haris, and only FTO-eligible red options',()=>{
 const {ft,blue,red,troops}=fixture()
 const b=ft.plans(blue[0],{loose:true}),r=ft.plans(red[0],{loose:true})
 assert.deepEqual(slots(troops,b),['1+10','1+5','5+10','7+8'])
 assert(b.every(p=>p.type==='DUO'&&p.level===1))
 assert.equal(ft.plans(blue[0]).length,0)
 assert.equal(r.length,147)
 assert(r.every(p=>!p.ids.includes(red[4].id)&&!p.ids.includes(red[8].id)&&p.level<=2))
 assert.deepEqual(slots(troops,r.filter(p=>p.type==='DUO'&&p.level===2)),['1+4','3+10','6+10'])
})

test('Free placement preserves all legal spawn locations and creates two blue L1 and one red L2',()=>{
 const {ft,tokens,blue,red}=fixture()
 const initial=[slotsMap(blue),slotsMap(red)]
 assert.equal(ft.deploy().length,3)
 assert.deepEqual([slotsMap(blue),slotsMap(red)],initial)
 assert.deepEqual(ft.deploy(),[])
 assert.deepEqual(ft.groups().map(f=>[f.team,f.type,f.level]),[[0,'DUO',1],[0,'DUO',1],[1,'DUO',2]])
 assert.deepEqual(tokens,[4,4])
 assert.equal(ft.find(blue[0]),ft.find(blue[4]))
 assert.equal(ft.find(blue[6]),ft.find(blue[7]))
 assert.equal(ft.find(red[0]),ft.find(red[3]))
 for(const u of [red[0],red[3]]){
   assert.equal(specialDice(u,{kind:'bs'}),1)
   assert.equal(specialDice(u,{kind:'cc'}),0)
 }
 assert.equal(specialDice(blue[0],{kind:'bs'}),0)
 assert.equal(CHARTS[103].chart.teams[2].units[0].name,'KNIGHT HOSPITALLER FTO')
 ft.reset()
 assert([...blue,...red].every(u=>!u.ftLevel&&!u.ftLeader&&!u.ftId))
})

test('Reform validates before spending the shared reroll pool or cancelling another team',()=>{
 const {ft,tokens,blue,red}=fixture()
 ft.deploy()
 const [a,b]=[blue[0],blue[4]],prev=ft.find(a)
 const invalid=[proposal([a,red[0]]),proposal([a,blue[1]]),proposal([a,blue[9]]),proposal([a,a])]
 for(const p of invalid)assert.throws(()=>ft.create(p))
 assert.equal(ft.find(a),prev)
 assert.deepEqual(tokens,[4,4])
 ft.begin(a)
 assert.throws(()=>ft.create(proposal([a,b])),/命令之间/)
 assert.deepEqual(ft.cancel(a),[])
 ft.finish()
 assert(ft.cancel(a).length)
 assert(!ft.find(b))
 ft.create(proposal([b,a]))
 assert(b.ftLeader&&!a.ftLeader)
 assert.deepEqual(tokens,[3,4])
 tokens[0]=0
 assert.throws(()=>ft.create(proposal([a,b])),/指挥令/)
 assert(b.ftLeader)
})

test('No implicit routes on either move, even when the leader changes',()=>{
 const {ft,blue}=fixture()
 ft.deploy()
 const a=place(blue[0],0,0),b=place(blue[4],2,0)
 assert.deepEqual(ft.begin(a),[a,b])
 a.y=6;ft.follow(a)
 near(b.y,0);near(ft.paths()[b.id].at(-1).d,0)
 a.y=8;ft.follow(a,true)
 near(b.y,0);near(ft.paths()[b.id].at(-1).d,0)
 ft.finish()
 assert.deepEqual(ft.begin(b),[b,a])
 assert(b.ftLeader&&!a.ftLeader)
 b.x+=1;ft.follow(b)
 near(a.x,0)
 ft.finish()
 ft.begin(b,true)
 b.x+=2;ft.follow(b)
 near(a.x,0)
 ft.finish()
})

test('Blocked followers stay on their own floor, never teleport or cross walls and bases',()=>{
 const wall=p=>p.y>1&&p.y<1.45
 const {ft,blue,can}=fixture('',wall)
 ft.deploy()
 const a=place(blue[0],0,0,4),b=place(blue[4],2,0)
 place(blue[1],2,1.7)
 ft.begin(a)
 a.y=5;ft.follow(a)
 const route=ft.paths()[b.id]
 assert.equal(route.length,1);near(b.y,0);near(b.x,2)
 for(const [i,p] of route.entries()){
   assert.equal(p.z,0);assert(can(b,p))
   if(i)assert(dist(p,route[i-1])<.050001)
 }
 ft.finish()
 b.immA=true
 ft.begin(a);a.x+=2;ft.follow(a)
 assert.equal(ft.paths()[b.id].length,1)
})

test('Coherency uses base edges, vertical distance, and order boundaries',()=>{
 const {ft,blue}=fixture()
 const a=place(blue[0],0,0),b=place(blue[4],8+2*R-1e-6,0)
 ft.create(proposal([a,b]))
 ft.begin(a,true)
 a.x=-1;ft.follow(a)
 assert(ft.find(b))
 a.x=0;ft.follow(a,true)
 ft.finish()
 assert(ft.find(b))
 b.z=10
 assert.deepEqual(ft.begin(a),[a])
 assert(!ft.find(a)&&!ft.find(b))
 ft.finish()
 b.z=0;b.x+=.01
 assert.throws(()=>ft.create(proposal([a,b])),/控制区/)
})

function crusade(){
 const api=fixture(),{ft,red}=api
 const models=[red[0],red[1],red[3]]
 models.forEach((v,i)=>place(v,2*i,0))
 const team=ft.create(proposal(models,2,'HARIS'),1)
 assert.equal(team.level,2)
 return {...api,models,team}
}
test('ARO ties keep the leader; a minority leaves before rolls and can rejoin in States',()=>{
 const {ft,models:[a,b,c],team}=crusade()
 ft.react([{v:a,kind:'shot'},{v:c,kind:'dodge'}])
 assert.equal(c.ftLevel,0)
 assert.equal(a.ftLevel,1)
 assert.equal(ft.find(a).type,'HARIS')
 assert.equal(ft.find(a).id,team.id)
 assert.equal(b.ftLevel,1)
 ft.states()
 assert.equal(c.ftLevel,2)
 ft.react([{v:a,kind:'dodge'},{v:b,kind:'shot'},{v:c,kind:'shot'}])
 assert(!ft.find(a)&&!ft.find(b)&&!ft.find(c))
 ft.states()
 assert.equal(ft.groups().length,0)
})
test('Leader incapacitation promotes Number 2 if possible, without making the old required row permanent',()=>{
 const {ft,models:[a,b,c]}=crusade()
 ft.begin(a)
 a.state='unconscious';a.hp=0
 assert(ft.finish().some(text=>text.includes('接任队长')))
 assert(c.ftLeader&&c.ftLevel===1&&b.ftLevel===1&&!a.ftId)
 c.state='dead';c.hp=0
 ft.finish()
 assert(!ft.find(b))
})
test('Incapacitated Number 2, a lone survivor, and null or isolated members lose bonuses; NWI stays',()=>{
 const {ft,models:[a,b,c]}=crusade()
 for(const u of [a,c]){u.state='unconscious';u.hp=0}
 ft.finish()
 assert(!ft.find(b))
 const s=fixture()
 s.ft.deploy()
 const partner=s.blue[4]
 partner.hp=0;partner.state='nwi';s.ft.finish()
 assert.equal(partner.ftLevel,1)
 partner.isolated=true;s.ft.finish()
 assert(!s.ft.find(partner)&&!s.ft.find(s.blue[0]))
})
test('AI re-forms once without inventing a path; no expenditure in short rosters or with no valid partner',()=>{
 const {ft,tokens,red}=fixture()
 ft.deploy()
 assert.deepEqual(ft.prepareAI(),[])
 ft.cancel(red[0])
 assert.equal(ft.prepareAI().length,1)
 assert.deepEqual(tokens,[4,3])
 const f=ft.groups(1)[0],u=red.find(v=>v.id===f.leaderId)
 const [,follower]=ft.begin(u)
 u.y+=1;ft.follow(u)
 near(ft.paths()[follower.id].at(-1).d,0)
 ft.finish()
 ft.prepareAI()
 assert.deepEqual(tokens,[4,3])
 for(const hash of ['#classic','#drill','#peek','']){
   const short=fixture(hash)
   if(!hash)for(const v of short.red){v.hp=0;v.state='dead'}
   if(hash)assert.deepEqual(short.ft.deploy(),[])
   assert.deepEqual(short.ft.prepareAI(),[])
   assert.deepEqual(short.tokens,[4,4])
 }
})

function formationFixture(){
 const {troops,blue,red}=fixture()
 const terrain={
   stepPoint:(a,p)=>p.x>=12&&p.x<=14&&p.y>=6&&p.y<=7?null:{...p,z:p.x>6?Math.max(0,8-p.y)*.5:0},
   can:(u,p)=>p.x!==9
 }
 const ctx={troops,R,vertical:terrain,walls:Object.assign([],{stairs:[{}]}),cyber:{blocks:(u,p)=>p.x>16.5}}
 const ft=createSquads(ctx)
 ft.deploy()
 const a=place(blue[0],0,8),b=place(blue[4],2,8)
 return {ft,ctx,a,b,troops,blue,red}
}
const route=(facing,...points)=>({facing,points:points.map(([x,y])=>({x,y}))})
function walk(ft,actor,job){
 assert.equal(job.kind,'formation');assert(job.short)
 assert.equal(job.path,job.paths[actor.id])
 const team=ft.begin(actor,false,job)
 ft.follow(actor)
 const starts=team.map(v=>({x:v.x,y:v.y,z:v.z}))
 for(const [i,p] of job.path.entries()){
   Object.assign(actor,p)
   assert.deepEqual(ft.follow(actor,false,i+1),team)
   for(let j=0;j<team.length;j++){
     const q=team[j],r=job.paths[q.id][i]
     near(q.x,r.x);near(q.y,r.y);near(q.z,r.z);near(q.facing,r.facing)
     assert(Math.hypot(dist(q,starts[j]),q.z-starts[j].z)<=.050001)
     starts[j]={x:q.x,y:q.y,z:q.z}
   }
 }
 ft.follow(actor,false,job.path.length)
 ft.follow(actor)
 return ft.paths()
}
test('Independent paths preserve all waypoints and final facing even for a different leader',()=>{
 const {ft,a,b}=formationFixture()
 const o={[a.id]:route(-130,[-1,8],[-1,6],[-2,6]),[b.id]:route(23,[2,9],[3,9])}
 const {rows,job}=ft.plan(b,o)
 near(a.x,0);near(b.y,8)
 near(rows[1].distance,4);near(rows[0].distance,2)
 const track=walk(ft,b,job)[a.id]
 assert.equal(track.length,job.path.length+1)
 near(track.at(-1).d,4)
 assert(track.some(p=>p.x===-1&&p.y===8)&&track.some(p=>p.x===-1&&p.y===6))
 assert.equal(track.at(-1).facing,-130);assert.equal(b.facing,23)
 ft.finish();assert(b.ftLeader&&a.ftLevel===1)
})
test('Stationary leader, zero-length turns, disabled members and a route that leaves coherency',()=>{
 const {ft,a,b}=formationFixture()
 let {job}=ft.plan(a,{[b.id]:route(135,[3,8],[2,8])})
 const tracks=walk(ft,a,job)
 assert(job.path.every(p=>p.x===0&&p.y===8))
 near(tracks[b.id].at(-1).d,2)
 ft.finish()
 job=ft.plan(a,{[a.id]:route(15),[b.id]:route(-85)}).job
 assert.equal(job.path.length,1);walk(ft,a,job);ft.finish()
 near(a.facing,15);near(b.facing,-85)
 b.immA=true
 assert.match(ft.plan(a,{[b.id]:route(0,[3,8])}).error,/待机/)
 b.immA=false
 const result=ft.plan(a,{[a.id]:route(0,[-5,8]),[b.id]:route(0,[6,8])})
 assert.match(result.warnings[0],/脱组/)
 walk(ft,a,result.job);ft.finish();assert(!ft.find(a))
})
test('Friendly passage is legal but overlapping final bases, enemy crossings and scenery are not',()=>{
 const {ft,a,b,red}=formationFixture()
 const go=(...ps)=>ft.plan(a,{[a.id]:route(0,...ps)})
 assert(go([3,8]).job)
 assert.match(go([2,8]).error,/重叠/)
 assert.match(go([-4,8],[0,8]).error,/MOV/)
 place(red[2],1.5,8)
 assert.match(go([3,8]).error,/敌方/)
 red[2].hidden=true
 assert(go([3,8]).job)
 place(a,11,8);place(b,10,8)
 assert.match(go([13,5]).error,/障碍/)
 assert.match(go([9,8]).error,/支撑/)
 assert.match(go([17,8]).error,/障碍/)
 place(a,22,8);place(b,21,8)
 assert.match(go([24,8]).error,/桌边/)
})
test('Each member spends their own 3D budget including a stair rise',()=>{
 const {ft,a,b}=formationFixture()
 place(b,7,8)
 const plan=y=>ft.plan(a,{[b.id]:route(-90,[7,y])})
 const result=plan(5)
 near(result.rows[1].distance,Math.sqrt(11.25))
 near(walk(ft,a,result.job)[b.id].at(-1).d,Math.sqrt(11.25))
 near(b.z,1.5)
 ft.finish()
 place(b,7,8)
 assert.match(plan(4).error,/MOV/)
})
test('AI builds useful non-parallel routes on either side with legal ends and no live planning mutations',()=>{
 for(const side of [0,1]){
   const {ft,blue,red}=fixture()
   ft.deploy()
   const members=side?[red[0],red[3]]:[blue[0],blue[4]]
   const [a,b]=members
   const old=members.map(v=>[v.x,v.y,v.facing])
   const job=ft.planAI(a)
   assert(job)
   assert.deepEqual(old,members.map(v=>[v.x,v.y,v.facing]))
   const sum=members=>members.reduce((s,[x,y])=>s+Math.hypot(x,y),0)
   walk(ft,a,job)
   assert(sum(old)>sum(members.map(v=>[v.x,v.y])))
   assert(Math.hypot(a.x-old[0][0]-b.x+old[1][0],a.y-old[0][1]-b.y+old[1][1])>.5)
   ft.finish()
   assert(ft.find(a)&&ft.find(b))
   assert.equal(ft.planAI(side?red[1]:blue[1]),null)
 }
})
test('Second Move preserves the first path, counts its own MOV and ends after two skills',()=>{
 const {ft,a,b}=formationFixture()
 const first=ft.plan(a,{[a.id]:route(0,[-2,8]),[b.id]:route(0,[3,8])})
 assert(!ft.plan(a,{},true).job)
 const start=walk(ft,a,first.job)
 const prefix=structuredClone(start[b.id])
 assert(!ft.plan(a,{[a.id]:route(-90,[-5,8])},true).job)
 assert.deepEqual(ft.paths()[b.id],prefix)
 const next=ft.plan(a,{[a.id]:route(90,[-2,9]),[b.id]:route(-90,[3,6])},true)
 assert.equal(next.job.second,true)
 assert.equal(next.rows[0].budget,a.second)
 assert(ft.continueMove(a,next.job))
 ft.follow(a,false)
 near(b.y,8)
 for(const [i,p] of next.job.path.entries()){
   Object.assign(a,p);ft.follow(a,true,i+1)
 }
 near(b.y,6)
 near(ft.paths()[b.id].at(-1).d,3)
 assert.deepEqual(ft.paths()[b.id].slice(0,prefix.length),prefix)
 assert(!ft.continueMove(a,next.job))
 assert(!ft.planAI(a,true))
 ft.finish()
})
