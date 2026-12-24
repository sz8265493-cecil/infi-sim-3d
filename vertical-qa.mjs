// Run from the project directory with node vertical-qa.mjs.
// Exercise the production map and roster without a GPU or seeded game state.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {planStairs} from './stairs.js'
import {deployment} from './team.js'
import {present,ready} from './life.js'
import {createVertical} from './vertical.js'
import {dist,dist3,segmentRect,rayBox} from './rules2d/engine.js'
import {Vector3} from 'three'
import {makeSight} from './vision.js'
import {chooseEye} from './aim-eye.js'

const source=readFileSync(new URL('harbor.js',import.meta.url),'utf8')
const {walls}=Function("const pi=Math.PI,red=0,navy=0,brass=0,bronze=0,verdigris=0,geo={},group=()=>({rotation:{}}),build=()=>{},freight=()=>{},hedge=()=>{},vent=()=>{},hauler=()=>{},footprints=[],walls=[];"+source.slice(source.indexOf('function place('),source.indexOf('// Perimeter'))+source.slice(source.indexOf('for(let s of [-1,1]){\n   function item'),source.indexOf('pavement({'))+'return {walls}')()
walls.stairs=planStairs(walls)
const R=12.5/25.4,H=40/25.4
const troops=deployment('').units.map((u,id)=>({...u,id,hp:u.max,z:0}))
const roster=(side,slot)=>troops.find(u=>u.side===side&&u.slot===slot)
const blocked=(a,b)=>walls.some(w=>w.tall&&segmentRect(a,b,w))
const api=createVertical({R,H,walls,troops,blocked,ready,present})
const approx=(x,y,epsilon=.001)=>assert(Math.abs(x-y)<=epsilon,x+' != '+y)
const local=(w,x,y,z=0)=>({x:w.cx+x*w.cs+y*w.sn,y:w.cy-x*w.sn+y*w.cs,z})
const actor={...roster(0,0),id:1000}
const check=createVertical({R,H,walls,troops:[actor],ready,present,blocked})
const end=j=>j.path.at(-1)
let routes=0,faces=0
function audit(u,job){
 assert(job.path?.length,job.error||'missing path')
 let length=0,prev=u
 for(const p of job.path){
   const cost=dist3(prev,p)
   assert(cost>0&&cost<.116)
   length+=job.kind==='vault'?dist(prev,p):cost
   assert(p.z>=-1e-8&&Math.max(Math.abs(p.x),Math.abs(p.y))<=24-R+1e-6)
   // Independent circular base vs. the local face of every solid.
   for(const w of walls){
     if(p.z>=w.height-.001)continue
     const dx=p.x-w.cx,dy=p.y-w.cy
     const x=Math.abs(dx*Math.cos(w.rot)-dy*Math.sin(w.rot))-w.w/2
     const y=Math.abs(dx*Math.sin(w.rot)+dy*Math.cos(w.rot))-w.h/2
     assert(Math.hypot(Math.max(0,x),Math.max(0,y))>=R-.0011,'embedded '+w.id)
   }
   prev=p
 }
 approx(length,job.cost)
 assert(job.cost<=job.max+.001)
 if(!end(job).wall)assert(check.can({},end(job)))
 routes++
}
assert.equal(walls.length,52)
assert.equal(new Set(walls.map(w=>w.id)).size,walls.length)
for(const w of walls.filter(t=>t.kind==='building')){
 for(const [x,y] of [[w.w/2+R,0],[-w.w/2-R,0],[0,w.h/2+R],[0,-w.h/2-R]]){
   const p=local(w,x,y)
   const u={...actor,...p},c=check.climbs(u)
   assert(check.can(actor,p))
   assert.equal(c.jobs.length,1,c.issue)
   const j=c.jobs[0],roof={...u,...end(j)}
   assert.equal(j.kind,'climb')
   assert.equal(j.short,false)
   approx(j.cost,w.height+2*R)
   approx(roof.z,w.height)
   assert.equal(roof.wall,null)
   audit(u,j)
   const back=check.climbs(roof).jobs[0]
   audit(roof,back)
   assert.equal(end(back).wall,null)
   assert.equal(end(back).wallSide,null)
   approx(dist3(end(back),p),0)
   audit(u,check.jump(u,roof))
   audit(roof,check.jump(roof,p))
   const away={...actor,...local(w,x*1.01,y*1.01)}
   assert.equal(check.climbs(away).jobs.length,0)
   const offset={x:roof.x+(p.x-roof.x)*.01,y:roof.y+(p.y-roof.y)*.01}
   assert(!check.can(roof,offset))
   assert(check.can(roof,{x:w.cx,y:w.cy}))
   assert(!check.can(roof,{x:p.x,y:p.y}))
   faces++
 }
}
assert.equal(faces,48)
const tower=walls[0],start=local(tower,0,tower.h/2+R)
const walker={...roster(1,9),...start}
const hang=check.climbs(walker).jobs[0]
audit(walker,hang)
assert.equal(hang.max,6)
assert.equal(end(hang).wall,tower.id)
const onWall={...walker,...end(hang)}
assert(!check.can(onWall,start))
assert(check.jump(onWall,start).error)
const resume=check.climbs(onWall).jobs
assert.equal(resume.length,2)
for(const j of resume){audit(onWall,j);assert.equal(end(j).wall,null)}
assert.equal(end(resume[0]).z,tower.height)
approx(dist3(end(resume[1]),start),0)
const high={...walker,...end(resume[0])}
const fromHigh=check.climbs(high).jobs[0]
assert.equal(end(fromHigh).wall,tower.id)
const out=check.bestAI({...walker,...end(fromHigh)})
approx(dist3(end(out),start),0)

// Armies supply a 7.5 cm Jump bonus to Shang Ji and Super-Jump to Crusader.
const empty=createVertical({R,H,walls:[],troops:[],ready,present,blocked})
const launch=u=>({...u,x:4,y:8,z:0})
const blue=launch(roster(0,0)),red=launch(roster(1,8)),normal=launch(roster(0,2))
const landing={x:8,y:8}
assert.equal(empty.jump(blue,landing).max,9)
assert.equal(empty.jump(normal,landing).max,6)
assert.equal(empty.jump(red,landing).max,8)
assert.equal(empty.jump(red,landing,true).max,6)
assert(empty.jump(red,landing,true).short)
assert(!empty.jump(blue,landing,true).short)
assert(empty.jump(normal,{x:10.5,y:8}).error)
assert(empty.jump({...blue,x:22},{x:23.7,y:8}).error)
assert(empty.jump({...blue,x:2,y:0},{x:-2,y:0}).error)
assert(empty.jump({...blue,x:2,y:0},{x:0,y:0}).error)
assert(api.jump(roster(0,0),roster(0,6)).error)
const screen={...red,...landing}
const obstacle=createVertical({R,H,walls:[],troops:[screen],ready,present,blocked})
assert(obstacle.jump(blue,landing).error)
screen.hidden=true
assert(!obstacle.jump(blue,landing).error)
screen.hidden=false;screen.camo=true
assert(obstacle.jump(blue,{x:landing.x-2*R,y:8}).error)
const peak=empty.jump(normal,landing)
assert(peak.cost>4&&peak.path.some(p=>p.z>.3))
for(const u of troops){
 const before=JSON.stringify(u)
 const options=api.suggestions(u)
 assert(options.length>0)
 for(const job of options)audit(u,job)
 const ai=api.bestAI(u)
 if(ai)audit(u,ai)
 assert.equal(JSON.stringify(u),before)
}
const aiClimber={...roster(1,1),...local(walls[2],0,-walls[2].h/2-R)}
const spotter={...roster(0,2),x:0,y:9}
let round=1
const lookouts=[aiClimber,spotter]
const sight=createVertical({R,H,walls,troops:lookouts,ready,present,
  turn:()=>round+'-1',blocked:(a,b)=>!a.z&&!b.z})
const aiUp=sight.bestAI(aiClimber)
assert.equal(aiUp?.kind,'climb')
audit(aiClimber,aiUp)
const aiRoof={...aiClimber,...end(aiUp)}
assert.equal(sight.bestAI(aiRoof),null,'keep the useful firing position')
round=4
assert.notEqual(sight.bestAI(aiClimber)?.kind,'climb','do not spend late orders gaining height')
assert.equal(end(sight.bestAI(aiRoof)).z,0,'leave the roof to contest the relay')
round=1
for(let i=0;i<4;i++)lookouts.push({...spotter,id:900+i,x:3+i*2})
assert.notEqual(sight.bestAI(aiClimber)?.kind,'climb','avoid climbing into five enemy guns')
lookouts.length=2
const aiOut=check.bestAI(aiRoof)
assert.equal(end(aiOut).z,0)
audit(aiRoof,aiOut)
spotter.camo=true
assert.equal(sight.bestAI(aiClimber),null)
assert(troops.some(u=>u.side&&api.bestAI(u)?.kind==='jump'))
console.log(JSON.stringify({solids:walls.length,faces,roundTrips:faces*2,routes,
  retainedWall:!!onWall.wall,aiClimb:aiUp.reason,aiDescent:aiOut.reason}))

// Ground -> two inclined flights -> roof and back, including the stationary
// intermediate platform. Test lengths independently of the planner.
assert.equal(walls.stairs.length,6)
const stairStats={inclines:0,points:0,ai:0}
for(const s of walls.stairs){
 const point=(t,x=0)=>({x:s.foot.x+s.cs*x-s.sn*t,y:s.foot.y-s.sn*x-s.cs*t})
 const foot={...actor,...point(-.54),z:0}
 const height=t=>s.height*.5*(Math.max(0,Math.min(1,t/1.14))+Math.max(0,Math.min(1,(t-2.30)/1.14)))
 const expected=2*Math.hypot(1.14,s.height/2)+1.16+.54+2*.54
 assert.equal(s.parts.length,18)
 assert.equal(s.parts.filter(p=>p.step).length,16)
 assert(s.parts[8].h>2*R)
 assert(s.w-.17>2*R)
 for(const part of s.parts){
   assert.equal(part.rot,s.rot)
   approx(part.height,height(part.hi))
 }
 for(const offset of [-.2,0,.2]){
   let p={...foot,...point(-.54,offset)}
   for(const direction of [1,-1]){
     let cost=0
     for(let i=1;i<=506;i++){
       const t=direction===1?-.54+i/100:s.h+.54-i/100
       const dest=point(t,offset),q=check.stepPoint(p,dest)
       assert(q,s.id+' step rejected at '+t+' on '+offset)
       assert(check.can(p,q))
       approx(q.z,height(t),1e-6)
       approx(dist(q,dest),0)
       cost+=dist3(p,q);p=q
       stairStats.points++
     }
     approx(cost,expected,.00001)
     stairStats.inclines++
   }
 }
 assert(!check.stepPoint({...actor,...s.landing},point(1.72,.35)))
 assert(!check.can(foot,{...point(1.72,.35),z:s.height/2}))
 assert(!check.can(foot,{...s.landing,z:0}))
 assert(!check.stepPoint({...foot,...point(1.72,1.4)},s.landing))
 const all=check.stairs(foot),stop=all.find(j=>j.level==='中层平台')
 assert(stop,'missing platform '+s.id)
 assert.equal(stop.kind,'stairs')
 assert(stop.short)
 audit(foot,stop)
 const intermediate={...foot,...end(stop)}
 approx(dist3(intermediate,s.landing),0)
 const onward=check.stairs(intermediate)
 for(const going of [true,false]){
   const j=onward.find(x=>x.up===going)
   assert(j)
   audit(intermediate,j)
   assert.equal(j.level,going?'屋顶':'街面')
   approx(end(j).z,going?s.height:0)
 }
 const up=check.bestAI(intermediate)
 assert(up&&up.kind==='stairs'&&up.up,s.id+' AI stairs up')
 const back=check.bestAI({...intermediate,stairWay:-1})
 assert(back&&back.kind==='stairs'&&!back.up,s.id+' AI stairs down')
 stairStats.ai+=2
 const occupied={...normal,...s.landing}
 const constrained=createVertical({R,H,walls,troops:[occupied],ready,present,blocked})
 for(const job of constrained.stairs(foot))assert(dist(end(job),occupied)>=2*R-1e-6)
}
for(const [side,slot] of [[0,1],[0,7],[1,7]]){
 const u=roster(side,slot),j=api.stairs(u)[0]
 assert(j&&j.path.at(-1).z>0)
 audit(u,j)
 console.log(u.name,j.reason,Number(j.cost.toFixed(3)))
}
console.log('stair QA',stairStats)

// V0.14. Atomic Move vaults cross rotated obstacles without ever parking an
// unsupported base. Verify a geometric path independently of its MOV cost.
const vaultStats={low:0,over:0,blocked:0,roofs:0,thin:0,ai:0,segments:0}
function vaultAudit(u,j,w,expected){
 audit(u,j)
 assert.equal(j.kind,'vault')
 assert(j.short)
 approx(j.cost,expected,1e-6)
 assert(j.path.every(p=>p.vault&&!p.wall))
 const path=[u,...j.path]
 let up=0,down=0
 for(let i=1;i<path.length;i++){
   const p=path[i],q=path[i-1]
   if(p.z>q.z)up+=p.z-q.z
   if(p.z<q.z)down+=q.z-p.z
   assert(dist(p,q)<1e-6||Math.abs(p.z-q.z)<1e-6)
   vaultStats.segments++
 }
 approx(up,w.height-u.z);approx(down,w.height-end(j).z)
}
for(const w of walls.filter(q=>q.height<=H)){
 vaultStats.low++
 for(const sign of [1,-1]){
   const start={...actor,...local(w,0,sign*(w.h/2+R))}
   const target=local(w,0,-sign*(w.h/2+R))
   const direction={x:-sign*w.sn,y:-sign*w.cs}
   const j=check.vaultSegment(start,start,target)
   if(!check.can(start,start)||!check.can(start,target)){
     assert(j?.error)
     vaultStats.blocked++
     continue
   }
   const cost=w.h+2*R
   assert(!check.stepPoint(start,{x:start.x+direction.x*.04,y:start.y+direction.y*.04}))
   assert(check.vaultSegment(start,start,target,cost-.0001)?.error)
   assert(!check.vaultToward(start,direction,.4))
   vaultAudit(start,j,w,cost)
   const auto=check.vaultToward(start,direction,cost+.000001)
   approx(dist3(end(auto),end(j)),0)
   vaultStats.over++
   const top=check.vaultSegment(start,start,local(w,0,0))
   if(w.h+1e-7<2*R){
     assert(top?.error)
     assert(!check.vaultToward(start,direction,cost-.0001))
     vaultStats.thin++
   }else{
     vaultAudit(start,top,w,cost/2)
     const high={...start,...end(top)}
     const leave=check.vaultToward(high,direction,4)
     vaultAudit(high,leave,w,cost/2)
     approx(dist3(end(leave),target),0)
     approx(end(check.vaultToward(start,direction,cost-.0001)).z,w.height)
     vaultStats.roofs++
   }
 }
}
assert.deepEqual([vaultStats.low,vaultStats.over,vaultStats.blocked],[30,56,4])
for(const side of [0,1]){
 const unit=roster(side,0),dir={x:0,y:side?1:-1},job=api.vaultToward(unit,dir)
 assert(job&&job.cost<2)
 assert.equal(api.bestAI(unit)?.kind,'vault')
 const behind={...unit,y:unit.y-dir.y*.78}
 const approach=check.vaultToward(behind,dir)
 approx(approach.cost,job.cost+.78)
 approx(dist3(end(approach),end(job)),0)
 vaultStats.ai++
}
// Additional fixtures: swept round corners, a paper-thin parapet, silhouette
// threshold (including exact equality), multiple levels, hiding, occupation.
const wallBox=(x,w,height,id='test')=>({id,kind:'crate',x,y:6,w,h:4,height,cx:x+w/2,cy:8,rot:0,cs:1,sn:0})
const run=(walls,troops=[],cyber)=>createVertical({R,H,walls,troops,ready,present,blocked,cyber})
const runner={...actor,x:4,y:8,z:0},far={x:9,y:8}
const barrier=wallBox(5,1,H)
const isolated=run([barrier]),simple=isolated.vaultSegment(runner,runner,far)
assert.equal(simple.cost,5)
assert.equal(Math.max(...simple.path.map(p=>p.z)),H)
assert.equal(simple.end.z,0)
assert(run([wallBox(5,.03,1)]).vaultSegment(runner,runner,far).path)
assert(run([wallBox(5,1,H+.0001)]).vaultSegment(runner,runner,far).error)
assert(isolated.vaultSegment({...runner,prone:true},runner,far).error)
assert(!isolated.vaultSegment(runner,{x:4,y:6-R},{x:8,y:6-R}))
assert(!isolated.vaultSegment(runner,{x:4,y:5.6},{x:4.6,y:5.6}))
assert(isolated.vaultSegment(runner,runner,{x:6.02,y:8}).error)
assert(isolated.vaultSegment(runner,runner,{x:24,y:8}).error)
assert(run([barrier],[],{blocks:(u,p)=>p.x>5.48&&p.x<5.54}).vaultSegment(runner,runner,far).error)
const levels=run([wallBox(5,1,1,'lower'),wallBox(6,1.5,2,'upper')])
const upper={x:6.75,y:8,z:2}
const rise=levels.vaultSegment(runner,runner,upper)
assert(rise.path)
assert(rise.path.some(p=>p.z===1))
assert.equal(rise.end.z,2)
assert.equal(levels.vaultSegment(runner,upper,runner).end.z,0)
assert(levels.vaultSegment(runner,runner,far).error,'too high on far side')
const edge=run([wallBox(5,.4,1,'lower'),wallBox(5.4,1.5,2,'upper')])
assert.match(edge.vaultSegment(runner,runner,{x:6.2,y:8}).error,/半个底座/)
const other={...red,id:998,x:5.5,y:8,z:H,hidden:false,camo:false}
const units=run([barrier],[other])
assert(units.vaultSegment(runner,runner,far).error)
other.hidden=true
assert(units.vaultSegment(runner,runner,far).path)
other.hidden=false;other.side=runner.side
assert(units.vaultSegment(runner,runner,far).path)
assert(units.vaultSegment(runner,runner,other).path,'formation planner checks friends separately')
assert(units.vaultSegment(runner,runner,other,6,true).error)
assert(units.jump(runner,other).error)
assert(units.jump(runner,other,false,true).path)
other.side=1;other.z=0;other.x=far.x+R*2;other.camo=true
assert(units.vaultSegment(runner,runner,far).error)
other.camo=false
assert(units.vaultSegment(runner,runner,far).path)
console.log('vault QA',vaultStats)

const hangAt=check.climbs(walker,false,2).jobs[0]
audit(walker,hangAt);assert.equal(end(hangAt).wall,tower.id);approx(end(hangAt).z,2)
const hanging={...walker,...end(hangAt)}
assert.equal(check.climbs(hanging).jobs.length,2)
for(const z of [1.1,3.1]){
 const j=check.climbs(hanging,false,z).jobs[0]
 audit(hanging,j);approx(end(j).z,z)
}
for(const z of [R-.01,2,tower.height-R+.01])assert(!check.climbs(hanging,false,z).jobs.length)
const jumpUp=empty.jump(normal,normal)
approx(jumpUp.cost,6)
approx(Math.max(...jumpUp.path.map(p=>p.z)),3)
approx(dist3(jumpUp.path.at(-1),normal),0)
const via=[{x:5,y:8,z:1}]
const direct=empty.jump(normal,{x:6,y:8,via})
approx(direct.cost,2*Math.SQRT2)
assert(empty.jump(normal,{...normal,via}).error)
assert(empty.jump(normal,{x:6,y:9,via}).error)
assert(empty.jump(normal,{x:6,y:8,via:[{x:5,y:8,z:4}]}).error)
const jet=empty.jump(red,{...red,via},true)
assert(jet.short)
approx(jet.cost,2*Math.SQRT2)
assert(empty.jump(red,{x:6,y:9,via}).path)
console.log('custom climb, vertical jump, straight and jet waypoints passed')

// Legal fire from the rim of a silhouette is not always visible through a
// third-person camera. Test only presentation here, against actual solids
// at their original sizes. The browser checks the rendered meshes separately.
const sightLines=makeSight(walls,troops),solids=walls.concat(walls.stairs.flatMap(s=>s.parts))
const cameraStats={legal:0,initiallyBlocked:0,blocked:0}
function cameraCheck(a,b){
 if(sightLines(a,b))return
 const heading=Math.atan2(b.x-a.x,a.y-b.y),s=Math.sin(heading),c=Math.cos(heading)
 const eye=new Vector3(a.x-s*1.9+c*.55,a.z+1.62,a.y+c*1.9+s*.55),look=new Vector3(b.x,b.z+1.12,b.y)
 const blocked=()=>solids.some(w=>rayBox({x:eye.x,y:eye.z,z:eye.y},{x:look.x,y:look.z,z:look.y},w))
 cameraStats.legal++
 if(blocked())cameraStats.initiallyBlocked++
 const again=eye.clone(),repeat=look.clone()
 chooseEye(eye,look,a,b,walls)
 chooseEye(again,repeat,a,b,walls)
 assert(again.equals(eye)&&repeat.equals(look))
 assert.equal(look.x,b.x);assert.equal(look.z,b.y)
 if(blocked())cameraStats.blocked++
}
for(const a of troops){
 const jobs=[...api.vaults(a),...api.stairs(a),...api.suggestions(a)]
 for(const b of troops.filter(q=>q.side!==a.side)){
   cameraCheck(a,b)
   for(const j of jobs)for(let i=0;i<j.path.length;i+=12)cameraCheck({...a,...j.path[i]},b)
 }
}
assert(cameraStats.legal>1000&&cameraStats.initiallyBlocked>100)
assert.equal(cameraStats.blocked,0)
console.log('aim camera QA',cameraStats)

// Replay framing is independent of the aiming camera. Exercise the actual
// harbor meshes' collision volumes on legal ground and rooftop lanes.
import {chooseView} from './shot-director.js'
import {clearLens,fitsFrame} from './camera-clearance.js'
import {pointRect} from './rules2d/engine.js'
import {widthOf} from './scale.js'
const lensStats={seen:0,low:0,pair:0,single:0,blocked:0}
const allSizes=new Set(),allSolids=[...walls,...walls.stairs.flatMap(st=>st.parts)]
const canFilm=p=>Math.hypot(p.x,p.y)>3.5&&!allSolids.some(w=>w.height>p.z&&pointRect(p,w)<widthOf(p))
let rngCam=206
const cameraRandom=()=>((rngCam=Math.imul(rngCam,1664525)+1013904223>>>0)/4294967296)
function actorAt(id){
 const s=1+Math.floor(cameraRandom()*8)
 for(let i=0;i<100;i++){
  let x=cameraRandom()*44-22,y=cameraRandom()*44-22,z=0
  if(cameraRandom()<.18){
   const w=walls[Math.floor(cameraRandom()*walls.length)]
   if(Math.min(w.w,w.h)<2.9)continue
   x=w.cx;y=w.cy;z=w.height
  }
  const p={id,x,y,z,hp:1,s}
  if(Number.isFinite(x+y+z)&&canFilm(p))return p
 }
 throw Error('no stable sample')
}
const openLane=makeSight(walls,[])
for(let i=0;i<6500&&lensStats.seen<1200;i++){
 const a=actorAt(0),b=actorAt(1)
 if(dist(a,b)<3||openLane(a,b))continue
 const both=[a,b],ratio=i%3?16/9:4/3
 const s={key:'reaction',r:{kind:'shot'}}
 const view=chooseView(s,a,b,both,walls,ratio)
 allSizes.add(a.s);lensStats.seen++
 if(view.eye.y<view.look.y)lensStats.low++
 if(!clearLens(view.eye,[a],walls,both)||!fitsFrame(view,[a],ratio))lensStats.blocked++
 else if(clearLens(view.eye,both,walls,both)&&fitsFrame(view,both,ratio))lensStats.pair++
 else lensStats.single++
}
console.log('harbor camera QA',JSON.stringify(lensStats))
assert.equal(allSizes.size,8)
assert.equal(lensStats.seen,1200)
assert.equal(lensStats.pair,lensStats.seen)
assert(lensStats.low>=400)
assert.equal(lensStats.blocked,0)
