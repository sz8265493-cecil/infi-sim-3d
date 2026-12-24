// Real 3D deployment geometry + editor + reactions. Only the positions and
// choice of first active trooper are set by the fixture. No synthetic dice.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core'),{buildSync}=require('esbuild')
const {readFileSync}=require('node:fs'),path=require('node:path')
const read=f=>readFileSync(path.join(__dirname,f),'utf8')
function instrument(){
 const a=troops[0],b=troops.find(u=>!u.side&&u.slot===4),v=troops[4]
 const put=(u,x,y,facing)=>{Object.assign(u,{x,y,z:0});orient(u,facing)}
 const row=u=>({x:u.x,y:u.y,z:u.z,wall:u.wall,facing:u.facing,ft:u.ftId})
 window.renderBoard=()=>frame(16)
 window.setup=kind=>{
   for(const t of troops)if(![a,b,v].includes(t))Object.assign(t,{state:'dead',hp:0,camo:false,hidden:false})
   const cc=kind==='cc'
   if(kind==='climb'||kind==='AI'){
     const t=walls[1]
     const climber=(u,x)=>{
       const y=t.h*.5+R+.00001
       put(u,t.cx+x*t.cs+y*t.sn,t.cy-x*t.sn+y*t.cs,90)
       if(!vertical.climbs(u,true).jobs.length)throw Error('No climb on '+t.name)
     }
     if(kind==='climb'){climber(a,-.86);climber(b,.86);put(v,0,21,-90)}
     else{
       const mate=troops.find(t=>t.side&&t.slot===3);mate.state='normal';mate.hp=mate.max
       climber(v,-.86);climber(mate,.86)
       put(a,-1,21,-90);put(b,1,21,-90)
       window.aiMate=mate.id
     }
   }else if(kind==='vault'){
     put(a,-11,12.6,-90);put(b,-12.3,12.6,-90);put(v,0,21,-90)
   }else{
     put(a,cc?-2*R:-1,21,-90);put(b,cc?2*R:1,21,-90);put(v,0,cc?21:17.8,90)
   }
   if(![a,b,v].every(u=>can(u,u)))throw Error('invalid start on '+kind)
   squads.finish();active=a;orders=pool(0);paint()
   if(!squads.find(a))throw Error('no friendly duo')
   return {a:a.id,b:b.id,v:v.id,orders}
 }
 window.checkState=()=>{
   const film=records[0]?.film
   const summary=p=>({first:p[0],end:p.at(-1),frames:p.length,top:Math.max(...p.map(q=>q.z)),
     vault:p.some(q=>q.vault||q.motion==='vault'),cost:p.at(-1).d})
   return {mode,orders,num:records.length,a:row(a),b:row(b),step:$('movie').dataset.step,
     notice:$('notice').textContent,pending:pending(),actorSpent:squads.spent(a),
     film:film&&{action:film.action,travel:film.travel,leader:summary(film.path),
       member:summary(film.followers[window.aiMate??b.id]||[{z:0,d:0}]),split:film.doubleMoveAt,
       notes:film.notes,rolls:film.rolls.map(r=>[r.id,r.to,r.kind,r.values.length])}}
 }
 window.pointFor=(id,dx,dy)=>{
   const btn=$('ftZoom')
   if(btn.textContent.includes('聚焦'))btn.click()
   const u=troops[id],k=252/(u.move+.72),svg=$('ftBoard')
   const p=new DOMPoint(280+dx*k,280+dy*k).matrixTransform(svg.getScreenCTM())
   return [p.x,p.y]
 }
 window.enemyOrder=()=>{
   manual.setMode('manual');startAI();active=v;beginOrder(v);resolveOrder('idle')
 }
 window.climbAI=()=>{
   startAI();active=v
   const solo=vertical.climbs(v).jobs[0]
   const job=squads.expand(v,solo)
   beginOrder(v,job);perform(job,true)
 }
 window.jumpRead=()=>({m:squads.spent(a),n:squads.spent(b),left,mode,records:records.length})
}
const js=buildSync({stdin:{contents:read('game.js')+'\n;('+instrument.toString()+')()',resolveDir:__dirname},loader:{'.glb':'binary'},bundle:true,minify:true,write:false}).outputFiles[0].text
const css=['team','squads','vertical','manual-aro','burst','cyber','tactics'].map(f=>read(f+'.css')).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
   for(const name of process.argv.length>2?process.argv.slice(2):['jump','climb','vault','response','cc','AI']){
     console.log('CHECK',name)
     const p=await browser.newPage(process.env.QA_SHOTS
       ?{viewport:{width:1320,height:870},deviceScaleFactor:1.5}
       :{viewport:{width:1060,height:740}})
     const errors=[]
     p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
     await p.evaluate(()=>{window.requestAnimationFrame=()=>1})
     await p.setContent(html)
     assert.deepEqual(errors,[])
     const {a,b,v,orders}=await p.evaluate(n=>setup(n),name)
     if(process.env.QA_SHOTS)await p.evaluate(()=>renderBoard())
     const state=()=>p.evaluate(()=>checkState())
     const key=k=>p.keyboard.press(k)
     const click=(selector)=>p.evaluate(s=>{
       const q=document.querySelector(s)
       if(!q||q.disabled)throw Error('cannot click '+s+' '+document.getElementById('modal').textContent.slice(0,400))
       q.click()
     },selector)
     const shot=async()=>{if(process.env.QA_SHOTS)await p.screenshot({path:path.join(process.env.QA_SHOTS,'formation-'+name+'.png')})}
     if(name==='response'||name==='cc'){
       await p.evaluate(()=>enemyOrder())
       for(const [id,k] of [[a,'shot'],[b,'dodge']]){
         await click('[data-aro-unit="'+id+'"]')
         await click('[data-aro-kind="'+(name==='cc'?'cc':k)+'"]')
       }
       await click('#aroCommit')
       assert((await state()).pending)
       await shot()
       await p.evaluate(([id,cc])=>{
         const q=document.querySelector(cc?'[data-ft-cc]':'[data-ft-aro]')
         if(!q)throw Error(document.getElementById('modal').textContent)
         q.value=cc?String(id):'dodge'
         q.dispatchEvent(new Event('change'))
       },[b,name==='cc'])
       await click('#ftAccept')
       // A successful Dodge waits for checks playback and an explicit landing.
       if(!(await state()).num){
         await click('#skipFilm')
         await click('#dodgeCommit')
       }
       const done=await state()
       assert(!done.pending);assert.equal(done.num,1)
       if(name==='response'){
         assert(!done.a.ft&&!done.b.ft)
         assert.deepEqual(done.film.rolls.map(r=>r[2]),['shot','dodge'])
       }else assert.deepEqual(done.film.rolls,[[b,v,'cc',2]])
     }else if(name==='AI'){
       await p.evaluate(()=>climbAI())
       if((await state()).pending){
         assert.equal((await state()).num,0)
         await click('#aroAutoOrder')
       }
       const {film}=await state()
       assert.equal(film.travel,'formation')
       assert.equal(film.member.end.z,3.12)
       assert.equal(film.leader.end.z,3.12)
     }else{
       await key('1');await key('j');await click('#squadPlan')
       if(name==='jump'){
         await click('[data-skill="jump"]');await click('#ftUp')
         await shot();await click('#ftCommit')
         const s=await p.evaluate(()=>jumpRead())
         assert(s.m&&!s.n&&s.mode==='field'&&!s.records)
         await key('f')
         assert.equal((await state()).mode,'field')
         await key('j')
         await click('[data-route="1"]');await click('#ftMore')
         await click('#ftCommit')
         const {film}=await state()
         assert(Math.abs(film.leader.top-4.5)<.001);assert(Math.abs(film.leader.cost-9)<.001)
         assert(Math.abs(film.split-9)<.001)
         assert(film.rolls.every(r=>r[0]!==a))
       }
       if(name==='climb'){
         await click('[data-skill="climb"]')
         await click('[data-climb="0"]');await click('[data-route="1"]');await click('#ftGrip')
         await shot();await click('#ftCommit')
         const s=await state()
         assert.equal(s.a.z,3.12);assert(Math.abs(s.b.z-1.5)<.00001)
         assert.equal(s.b.wall,'building-2')
         assert.equal(s.film.leader.frames,s.film.member.frames)
         assert.equal(s.film.action,'formation')
       }
       if(name==='vault'){
         for(const [idx,id] of [[0,a],[1,b]]){
           await click('[data-route="'+idx+'"]')
           await p.mouse.click(...await p.evaluate(i=>pointFor(i,0,-2.25),id))
         }
         await shot();await click('#ftCommit');await key('Enter')
         const {film}=await state()
         for(const r of [film.leader,film.member]){
           assert(r.vault);assert(Math.abs(r.top-1)<.001)
           assert(Math.abs(r.cost-2.25)<.03)
         }
       }
       const s=await state()
       assert.equal(s.orders,orders-1);assert.equal(s.num,1)
     }
     assert.deepEqual(errors,[])
     console.log('PASS',name,JSON.stringify((await state()).film))
     await p.close()
   }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
