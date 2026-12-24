// Run with node --test squads-vertical-qa.mjs, offline and without index.html.
import test from 'node:test'
import assert from 'node:assert/strict'
import {deployment} from './team.js'
import {createVertical} from './vertical.js'
import {createSquads} from './squads.js'
import {ready,present} from './life.js'
const R=12.5/25.4,H=40/25.4
const d=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y,(u.z||0)-(v.z||0))
const near=(x,y)=>assert(Math.abs(x-y)<1e-5,x+' vs '+y)
const place=(u,x,y,z=0)=>Object.assign(u,{x,y,z})
function fixture(h=3){
 const troops=deployment('').units.map((u,id)=>({...u,id,hp:u.max,z:0}))
 const walls=[{x:-4,y:5,w:8,h:3,cx:0,cy:6.5,height:h,id:'building-1',kind:'building',name:'楼',cs:1,sn:0,rot:0}]
 const ctx={troops,R,H,walls,ready,present,can:()=>true}
 const vertical=ctx.vertical=createVertical(ctx),ft=createSquads(ctx)
 ft.deploy()
 const a=troops[0],b=troops[8],v=troops[4]
 place(a,-1.1,8+R+.00001);place(b,1.1,8+R+.00001)
 return {ft,vertical,troops,a,b,v}
}
function execute({a,b,ft},job,second=false){
 if(!second)assert.deepEqual(ft.begin(a,false,job),[a,b])
 else assert(ft.continueMove(a,job))
 const initial=[a,b].map(u=>({...u}))
 for(const [i,q] of job.path.entries()){
   Object.assign(a,q)
   ft.follow(a,second,i+1)
   for(const [j,u] of [a,b].entries()){
     const p=job.paths[u.id][i]
     assert(d(u,initial[j])<.050001)
     initial[j]={...u}
     near(d(p,u),0);near(p.facing,u.facing);assert.equal(p.wall,u.wall)
   }
 }
}
test('Both climb the same face, one stops hanging, then continues while the other waits',()=>{
 const t=fixture(),{a,b,ft}=t
 const r=ft.plan(a,{skill:'climb',[a.id]:{choice:0,facing:12},[b.id]:{choice:0,hang:1.25}})
 assert(r.job,r.error)
 assert(!r.job.short)
 execute(t,r.job)
 assert(ft.spent(a)&&ft.spent(b)&&ft.noCover(a)&&ft.noCover(b))
 near(a.z,3);near(a.facing,12)
 near(b.z,1.25);assert.equal(b.wall,'building-1');assert.equal(b.wallSide,'bottom')
 assert.equal(ft.planAI(a,true),null)
 ft.finish()
 const next=ft.plan(a,{skill:'climb',[b.id]:{choice:0}})
 assert(next.job,next.error)
 assert(next.job.short)
 execute(t,next.job)
 near(a.z,3);near(b.z,3);assert(!b.wall)
 assert(!ft.spent(a)&&ft.spent(b))
 ft.finish()
})
test('A joint Jump can include one Idle. Only Idle may use the second skill, with first MOV',()=>{
 const t=fixture(),{a,b,ft}=t
 const r=ft.plan(a,{skill:'jump',[b.id]:{points:[{x:b.x,y:b.y}]}})
 assert(r.job,r.error)
 assert.equal(r.job.memberFirst[a.id],'idle')
 assert.equal(r.job.memberFirst[b.id],'jump')
 assert(r.job.short)
 execute(t,r.job)
 assert(!ft.spent(a)&&ft.spent(b))
 const h=Math.max(...ft.paths()[b.id].map(p=>p.z))
 near(h,3);near(b.z,0)
 assert(ft.plan(a,{[b.id]:{points:[{x:2,y:b.y}]}},true).error)
 const second=ft.plan(a,{[a.id]:{points:[{x:a.x-4,y:a.y}]}},true)
 assert(second.job,second.error);near(second.rows[0].budget,a.move)
 execute(t,second.job,true)
 assert.equal(a.moving,true)
 near(b.z,0);near(b.y,8+R+.00001)
 ft.finish()
})
test('No mixed command, illegal hanging height, shared landing, illegal follow-on or enemy tunneling',()=>{
 const {ft,a,b,v}=fixture()
 assert(ft.plan(a,{skill:'climb',[a.id]:{kind:'jump',points:[a]}}).error)
 assert(ft.plan(a,{skill:'climb',[a.id]:{choice:0,hang:.2}}).error)
 assert(ft.plan(a,{skill:'climb',[a.id]:{choice:0,hang:2.8}}).error)
 assert(ft.plan(a,{skill:'jump',[a.id]:{points:[{x:0,y:10}]},[b.id]:{points:[{x:0,y:10}]}}).error)
 place(v,a.x,a.y+1.3)
 assert(ft.plan(a,{[a.id]:{points:[{x:a.x,y:a.y+2.6}]}}).error)
})
test('Two ordinary jumps, including the Shang Ji profile bonus, leave no second action',()=>{
 const t=fixture(),{ft,a,b}=t
 const r=ft.plan(a,{skill:'jump',[a.id]:{points:[{x:a.x,y:a.y}]},[b.id]:{points:[{x:b.x,y:b.y}]}})
 assert(r.job,r.error)
 assert.equal(r.job.short,false)
 near(r.rows[0].distance,9);near(r.rows[1].distance,6)
 execute(t,r.job)
 assert(!ft.plan(a,{},true).job);ft.finish()
})
test('Both vault. The entire vertical arc is scanned, only the horizontal part costs MOV',()=>{
 const t=fixture(1),{ft,a,b}=t
 const to=u=>({points:[{x:u.x,y:4.5}]})
 const r=ft.plan(a,{[a.id]:to(a),[b.id]:to(b)})
 assert(r.job,r.error)
 execute(t,r.job)
 for(const q of r.rows){
   near(q.distance,8+R+.00001-4.5)
   near(Math.max(...q.path.map(p=>p.z)),1)
   assert(q.path.some(p=>p.vault&&p.z>.01&&p.cost<1e-6))
 }
 near(ft.paths()[b.id].at(-1).d,r.rows[1].distance)
 assert(!ft.spent(a)&&!ft.spent(b));ft.finish()
})
test('AI expansion preserves the selected wall and simultaneous teammate decisions',()=>{
 const t=fixture(),{vertical,ft,a,b}=t
 const solo=vertical.climbs(a,true,1.7).jobs[0]
 assert(solo)
 const expanded=ft.expand(a,solo)
 assert.equal(expanded.kind,'formation')
 execute(t,expanded)
 near(a.z,1.7);near(b.z,3);assert(a.wall);ft.finish()
 const job=ft.planAI(a)
 assert.equal(job.skill,'climb')
 execute(t,job);assert(!a.wall);ft.finish()
})
test('Fireteam ARO counts BS weapons as one skill, ignores Delay and designates one CC roller per target',()=>{
 const {ft,a,b,v}=fixture()
 ft.react([{v:a,kind:'shot'},{v:b,kind:'smoke'}])
 assert(ft.find(a))
 ft.react([{v:a,kind:'delay'},{v:b,kind:'dodge'}])
 assert(ft.find(a))
 place(a,-2*R,11);place(b,2*R,11);place(v,0,11)
 assert.equal(ft.ccSupport(a,v),1)
 const rows=[{v:a,kind:'cc',sv:16,prey:v},{v:b,kind:'cc',sv:14,prey:v}]
 ft.react(rows)
 assert.equal(rows[0].ccSupport,1);assert.equal(rows[1].kind,'none');assert(rows[1].support)
 b.immB=true;assert.equal(ft.ccSupport(a,v),0)
})
test('Seed 7141, mixed ARO with the leader using a BS weapon keeps the shot category when breaking ties',()=>{
 for(const kind of ['smoke','pitcher','destroyRepeater']){
   const {ft,a,b}=fixture()
   const log=ft.react([{v:a,kind},{v:b,kind:'lookOut'}])
   assert(!ft.find(a)&&!ft.find(b))
   assert(log.some(s=>s.includes('组技能「射击」')))
 }
})
