// Real game.js input, real terrain/LoF/ARO and real Web Crypto. Change only
// deployment and stop the RAF clock to inspect one order before it advances.
const {chromium}=require('playwright-core')
const {buildSync}=require('esbuild')
const {readFileSync}=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const read=file=>readFileSync(path.join(__dirname,file),'utf8')
function probe(){
 const a=troops[0],b=troops.find(v=>!v.side&&v.slot===4),v=troops.find(v=>v.side&&v.slot===0)
 const point=u=>({x:u.x,y:u.y,z:u.z,facing:u.facing})
 const set=(u,x,y)=>Object.assign(u,{x,y,z:0})
 const move=(u,x,y)=>{set(u,x,y);if(!can(u,u))throw Error('blocked '+u.name+' '+x+','+y)}
 window.redOrder=()=>{
   const group=squads.groups(1)[0]
   const team=group.members.map(id=>troops[id])
   // Keep the production decision tree. Choose which knight acts first,
   // as the normal activation queue would after earlier casualties.
   const actor=team.find(u=>pickTactic(u)?.kind==='formation')
   if(!actor)throw Error('No opening AI fireteam tactic')
   const partner=team.find(v=>v!==actor)
   const starts=[point(actor),point(partner)]
   startAI();queue=[actor];phase=0;aiStep(.05)
   if(manual.pending)document.getElementById('aroAutoOrder').click()
   const film=records[0]?.film
   if(film?.travel!=='formation'||film.actor!==actor.id)throw Error('AI skipped its order')
   const follow=film.followers[partner.id]
   const paths=[film.path,follow]
   const end=[actor,partner].map(u=>point(film.before[u.id]))
   if(!end.every(v=>Number.isFinite(v.facing)))throw Error('missing end facing')
   const spread=Math.hypot(end[0].x-starts[0].x-end[1].x+starts[1].x,end[0].y-starts[0].y-end[1].y+starts[1].y)
   if(!(spread>.2)||!paths.every(p=>p.at(-1).d>.2))throw Error('AI used parallel or stationary paths')
   return {action:film.action,starts,end,spread,split:film.doubleMoveAt}
 }
 window.prepare=actorPeek=>{
   for(const u of troops)if(![a,b,v].includes(u))Object.assign(u,{hp:0,state:'dead',camo:false,hidden:false})
   squads.finish()
   if(squads.find(a)!==squads.find(b)||!squads.find(a))throw Error('lost duo')
   const mover=actorPeek?a:b,partner=actorPeek?b:a
   // Use the old peek scenario's lane, with the N5.3 silhouette and the
   // current stairs and wall mesh. Locate the first clear shot dynamically.
   move(v,-3,-4.5)
   orient(v,90)
   for(const y of [13,12.5,13.5,11.9,14]){
     let saw=false,last
     for(let x=-5;x<=0;x+=.1){
       const p={...mover,x,y}
       if(!can(mover,p)){saw=false;last=null;continue}
       const seen=!blocked(v,p)
       if(seen&&last&&!saw){
         const from=+(last.x-.62).toFixed(2),out=+(from+1.6).toFixed(2)
         if(!can(mover,{...p,x:from})||!can(mover,{...p,x:out})||blocked(v,{...p,x:out})||!blocked(v,{...p,x:from}))continue
         const candidate=[-3,-2.5,-2,-1.5].map(dx=>({x:from+dx,y:y+.65,z:0})).find(q=>can(partner,q)&&blocked(v,{...q,id:partner.id})&&can(partner,{...q,y:q.y+.75}))
         if(!candidate)continue
         move(mover,from,y);move(partner,candidate.x,candidate.y)
         const plan=squads.plan(a,{[mover.id]:{points:[{x:out,y},{x:from,y}]},[partner.id]:{points:actorPeek?[{x:partner.x,y:partner.y+.75}]:[]}})
         if(!plan.job)continue
         active=a;orders=pool(0);paint()
         return {a:a.id,b:b.id,v:v.id,mover:mover.id,origin:point(mover),other:point(partner),out,orders}
       }
       saw=seen;last=p
     }
   }
   throw Error('no clear lane')
 }
 window.projectPoint=(id,x,y)=>{
   const m=troops[id]
   const board=$('ftBoard'),zoom=$('ftZoom')
   if(zoom.textContent.includes('聚焦'))zoom.click()
   const k=252/((aro.travel==='formation'?m.second:m.move)+.72)
   const p=new DOMPoint(280+(x-m.x)*k,280+(y-m.y)*k).matrixTransform(board.getScreenCTM())
   return [p.x,p.y]
 }
 window.state=()=>{
   const film=records[0]?.film
   return {mode,orders,left,records:records.length,a:point(a),b:point(b),initial:aro.path?.length,
    preview:preview?.p?.d,selected:mode==='aim'?[lane().valid[0].p.d,lane().valid.at(-1).p.d,lane().valid.length]:null,focus:focus?.id,travel:aro.travel,step:$('movie').dataset.step,
    lanes:aro.actor&&!aro.done?aro.lanes().map(r=>r.v.id):[],
    rows:aro.actor&&!aro.done?aro.list().map(r=>[r.kind,r.v.id,r.prey.id,r.point.x,r.point.y]):[],
    seenA:!blocked(v,a),seenB:!blocked(v,b),text:$('reactions').textContent,notice:$('notice').textContent,
    film:film&&{actor:film.actor,action:film.action,follow:film.followers[b.id],path:film.path,split:film.doubleMoveAt,
       rolls:film.rolls.map(r=>({id:r.id,to:r.to,point:r.point,kind:r.kind,origin:r.origin,opposed:r.opposed,values:r.values}))}}
 }
}
const contents=read('game.js')+'\n;('+probe.toString()+')()'
const js=buildSync({stdin:{contents,resolveDir:__dirname},loader:{'.glb':'binary'},bundle:true,minify:true,write:false}).outputFiles[0].text
const css=['team','vertical','cyber','squads','tactics'].map(s=>read(s+'.css')).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
async function main(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
   for(const variant of ['wingman','leader','double','AI']){
     const page=await browser.newPage({viewport:{width:1220,height:800}})
     const errors=[]
     page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
     await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
     await page.setContent(html)
     assert.deepEqual(errors,[])
     if(variant==='AI'){
       console.log('PASS red AI',await page.evaluate(()=>window.redOrder()))
       assert.deepEqual(errors,[])
       await page.close()
       continue
     }
     const leader=variant==='leader'
     const initial=await page.evaluate(s=>prepare(s),leader)
     const status=()=>page.evaluate(()=>window.state())
     const press=key=>page.keyboard.press(key)
     const click=selector=>page.evaluate(s=>{const el=document.querySelector(s);if(!el||el.disabled)throw Error(s+' disabled · '+document.getElementById('ftMessage')?.textContent);el.click()},selector)
     const waypoint=async(id,x,y)=>page.mouse.click(...await page.evaluate(args=>window.projectPoint(...args),[id,x,y]))
     const choose=i=>click('[data-route="'+i+'"]')
     const {a,b,v,origin,other,out,mover,orders}=initial
     await press('1');await press('j');await click('#squadPlan')
     await choose(leader?0:1)
     await waypoint(mover,out,origin.y)
     await waypoint(mover,origin.x,origin.y)
     if(leader){await choose(1);await waypoint(b,other.x,other.y+.75)}
     await page.evaluate(()=>{const u=document.getElementById('ftYaw');u.value=65;u.dispatchEvent(new Event('input'))})
     await click('#ftCommit')
     const state=await status()
     assert.deepEqual(errors,[])
     assert.equal(state.mode,'field')
     assert.equal(state.orders,orders-1)
     assert.equal(state.left,0)
     assert.equal(state.travel,'formation')
     assert.equal(state.records,0)
     assert(!state.seenA&&!state.seenB,'unexpected final LoF '+JSON.stringify(state))
     assert.equal(state.b.facing,-25)
     assert.equal(state.rows.length,1)
     const [kind,who,to,x]=state.rows[0]
     assert.equal(kind,'shot',JSON.stringify(state))
     assert.equal(who,v);assert.equal(to,mover)
     assert(x>origin.x+.3&&x<out+.1,'missed waypoint')
     if(leader){
       assert.deepEqual(state.lanes,[v]);assert(state.b.y>other.y+.7)
       await press('f')
       const aim=await status()
       assert.equal(aim.mode,'aim',JSON.stringify(aim))
       assert.equal(aim.focus,v);assert(aim.preview>0&&aim.preview<3.2)
       await press(aim.preview<aim.selected[1]?'e':'q')
       const next=await status()
       assert(Math.abs(next.preview-aim.preview)>.1,'cannot select another shot point '+JSON.stringify([aim,next]))
       await press('Space')
       assert.equal((await status()).mode,'field')
     }else{
       assert.deepEqual(state.lanes,[])
       assert.deepEqual(state.a,other)
     }
     if(variant==='double'){
       await press('j')
       await click('#ftCancel')
       const hold=await status()
       assert.deepEqual(hold.b,state.b);assert.equal(hold.records,0)
       await press('g')
       await press('m') // G opens 3D controls, switch to exact plotting
       await choose(1)
       await waypoint(mover,origin.x+1.2,origin.y)
       await click('#ftMore');await click('#ftCommit')
     }else await press('Enter')
     const done=await status()
     assert.deepEqual(errors,[])
     assert.equal(done.records,1,JSON.stringify(done))
     assert.equal(done.orders,orders-1)
     const f=done.film
     assert.equal(f.actor,a)
     assert.equal(f.action,leader?'shot':'idle')
     assert.equal(f.rolls.length,leader?2:1)
     const aro=f.rolls.find(r=>r.id===v)
     assert.equal(aro.to,mover);assert.equal(aro.kind,'shot');assert.equal(aro.opposed,leader)
     // A locked ARO can move its interception point to a better lane during
     // the second Move. Its target and pool stay locked for the whole Order.
     if(variant==='double')assert(aro.point.x>origin.x+.3&&aro.point.x<out+.1)
     else assert(Math.abs(aro.point.x-x)<.01)
     if(leader){
       assert(f.path.at(-1).d>3)
       assert(f.follow.at(-1).d>.7)
       assert(f.rolls[0].origin.d>0&&f.rolls[0].origin.d<f.path.at(-1).d)
     }else{
       assert(f.follow.at(-1).d>3)
       assert.equal(f.path.at(-1).d,0)
     }
     if(variant==='double'){
       assert.equal(f.split,0)
       assert.equal(f.follow.at(-1).facing,5)
       assert(Math.abs(f.follow.at(-1).d-4.4)<.05)
       assert.equal(done.orders,orders-1)
     }
     console.log('PASS',variant,{actor:state.a,member:state.b,firstARO:state.rows[0],step:done.step,
       leaderInches:f.path.at(-1).d,memberInches:f.follow.at(-1).d,rolls:f.rolls.map(r=>[r.id,r.to,r.kind,r.opposed])})
     await page.close()
   }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
