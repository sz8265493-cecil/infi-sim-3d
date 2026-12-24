// Browser exercise of the production local modal, roster and WebGL harbour.
// A temporary build checks the planner in isolation first, then the actual
// keyboard -> modal -> order -> reaction -> replay flow on fresh deployments.
const assert=require('node:assert/strict')
const path=require('node:path'),{pathToFileURL}=require('node:url')
const fs=require('node:fs'),{buildSync}=require('esbuild')
const {chromium}=require('playwright-core')
const load=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const dir=fs.mkdtempSync(require('node:os').tmpdir()+'/vertical-qa-')
const setup=`
import {createVertical as makePlanner} from './vertical.js'
// Single-trooper vaults use an ungrouped fixture. Fireteam paths are
// exercised separately in the formation and fireteam control suites.
if(location.search.includes('vault='))squads.reset()
const fixture=makePlanner({R,H,walls,troops,blocked,ready,present,popup,$,calc})
window.vertOpen=slot=>{
 const u=troops.find(u=>!u.side&&u.slot===slot)
 fixture.menu(u,job=>{
   const p=job.path.at(-1)
   Object.assign(u,p)
   window.vertLast={kind:job.kind,reason:job.reason,cost:job.cost,end:p}
 })
}
window.vertState=()=>{
 const f=records[0]?.film,p=f?.path.at(-1)
 const path=f?.path||aro.path||[]
 return {orders,count:records.length,mode,activeZ:active.z,action:f?.action,travel:f?.travel,length:p?.d,
   moved,left,preview:preview?.p,origin:f?.rolls.find(r=>r.id===f.actor)?.origin,
   peak:Math.max(0,...path.map(q=>q.z)),vault:path.filter(q=>q.vault).length,
   air:path.filter(q=>q.z>.02&&q.z<.98).length,xy:[active.x,active.y],
   z:p?.z,landed:f?.after[f.actor].z,shots:f?.rolls.length,film:!!movie.active}
}
`
// Step just the game loop by hand. Playwright's animation-frame polling
// stays intact, as do all game rules, events and the random number source.
const js=buildSync({stdin:{contents:load('game.js').replaceAll('requestAnimationFrame(frame)','window.vertTick=frame')+setup,resolveDir:__dirname},
  loader:{'.glb':'binary'},bundle:true,minify:true,write:false}).outputFiles[0].text
require('esbuild').stop()
const css=['team','tactics','vertical','cyber','squads','hidden-ui','manual-aro','burst'].map(n=>load(n+'.css')).join('\n')
const html=load('shell.html').replace('/* team-style */',()=>css)
  .replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
const tmp=path.join(dir,'planner.html')
fs.writeFileSync(tmp,html)
async function run(){
 console.log('vertical browser fixtures',dir)
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   const errors=[]
   page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
   page.setDefaultTimeout(18000)
   const vaultOnly=process.argv.includes('--vault')
   if(!process.argv.includes('--orders')&&!process.argv.includes('--stairs')&&!vaultOnly){
   await page.goto(pathToFileURL(tmp).href)
   await page.waitForFunction(()=>window.vertOpen)
   await page.evaluate(()=>window.vertTick(16))
   const open=slot=>page.evaluate(s=>window.vertOpen(s),slot)
   const accept=async()=>{
     await page.click('#vertCommit')
     await page.waitForSelector('#modal',{state:'hidden'})
     return page.evaluate(()=>window.vertLast)
   }
   await open(0)
   await page.click('#climbOptions button')
   const snap=name=>page.screenshot({path:path.join(dir,name+'.png')})
   const inspect=async()=>{
     const dims=await page.evaluate(()=>{
       const m=document.querySelector('#modal'),b=m.getBoundingClientRect()
       return {horizontalOverflow:m.scrollWidth-m.clientWidth,inViewport:b.y>=0&&b.bottom<=innerHeight+.1}
     })
     assert(dims.horizontalOverflow<=1&&dims.inViewport,JSON.stringify(dims))
   }
   await snap('climb')
   await inspect()
   assert((await page.textContent('#vertReading')).includes('攀上'))
   const up=await accept()
   assert.equal(up.kind,'climb')
   assert.equal(up.end.z,1)
   assert.equal(up.end.wall,null)
   await open(0)
   await page.click('#climbOptions button')
   assert((await page.textContent('#vertReading')).includes('下攀'))
   const down=await accept()
   assert(Math.abs(down.end.z)<1e-6)
   assert.equal(down.end.wall,null)
   await open(2)
   const roof=page.locator('#jumpOptions button').filter({hasText:'东港海关'}).first()
   await roof.click()
   await snap('jump')
   const ascent=await accept()
   assert.equal(ascent.kind,'jump')
   assert.equal(ascent.end.z,3.29)
   await open(2)
   await snap('roof')
   const jumpDown=page.locator('#jumpOptions button').filter({hasText:'街面'}).first()
   await jumpDown.click()
   assert.equal((await accept()).end.z,0)
   await open(1)
   const board=await page.locator('#vertBoard').boundingBox()
   await page.mouse.click(board.x+10,board.y+10)
   assert(await page.isDisabled('#vertCommit'))
   await page.mouse.click(board.x+board.width*.56,board.y+board.height*.41)
   assert(await page.isEnabled('#vertCommit'))
   await snap('custom')
   for(const [width,height] of [[960,540],[390,844]]){
     await page.setViewportSize({width,height})
     await inspect()
     await snap('small-'+width)
   }
   await page.keyboard.press('Escape')
   await page.waitForSelector('#modal',{state:'hidden'})
   await page.setViewportSize({width:1280,height:720})
   console.log(JSON.stringify({up,down,ascent}))
   }
   const snap=name=>page.screenshot({path:path.join(dir,name+'.png')})
   if(!process.argv.includes('--stairs')){
     const key=k=>page.keyboard.press(k),state=()=>page.evaluate(()=>window.vertState())
     const tick=t=>page.evaluate(t=>window.vertTick(t),t)
     const approx=(a,b,tol=.0001)=>assert(Math.abs(a-b)<tol,a+' != '+b)
     const expected=1+25/25.4
     const reload=async hash=>{
       await page.goto(pathToFileURL(tmp).href+'?vault='+hash+'#standard')
       await page.waitForFunction(()=>!!window.vertState)
       await tick(16);await key('1')
     }
     await reload('manual')
     await key('Space')
     const before=await state()
     await page.keyboard.down('w');await tick(66)
     // Walking into a low obstacle now vaults it without a modifier.
     await page.keyboard.up('w')
     const moved=await state()
     assert.equal(moved.orders,before.orders)
     assert(moved.vault>40&&moved.air>30&&moved.peak===1,JSON.stringify(moved))
     approx(moved.moved,expected);approx(before.left-moved.left,expected)
     approx(before.xy[1]-moved.xy[1],expected);approx(moved.activeZ,0)
     await key('f');await tick(166)
     assert.equal((await state()).mode,'aim')
     const meter=await page.locator('#firingSpan').boundingBox()
     await page.mouse.click(meter.x+meter.width/2,meter.y+3)
     await tick(216)
     const shot=await state()
     assert.equal(shot.preview.z,1,JSON.stringify(shot))
     await snap('vault-aim')
     await key('Space');await key('r');await tick(266)
     const back=await state()
     approx(back.moved,expected*2)
     approx(back.xy[1],before.xy[1])
     approx(back.activeZ,0)
     await key('Enter');if(await page.isVisible('#declareSkill'))await page.click('#declareSkill');await tick(316)
     const result=await state()
     assert.equal(result.travel,'vault')
     assert.equal(result.action,'shot')
     assert.equal(result.origin.z,1)
     assert(result.shots>=2&&result.film)
     approx(result.length,expected*2)
     approx(result.landed,0)
     for(const t of [465,614,763])await tick(t)
     await snap('vault-replay')
     console.log('W, top shot, retrace and replay',result)

     await reload('menu')
     await key('z')
     await page.waitForSelector('#vaultOptions button')
     await page.click('#vertStraight')
     assert(await page.isEnabled('#vertCommit'))
     await page.fill('#vertHeight','7')
     assert(await page.isDisabled('#vertCommit'))
     await page.fill('#vertHeight','1.75')
     assert((await page.textContent('#vertReading')).includes('3.50'))
     await page.click('#vertAir')
     const board=await page.locator('#vertBoard').boundingBox()
     const click=(x,y)=>page.mouse.click(board.x+board.width*x,board.y+board.height*y)
     await click(.5,.57)
     assert(await page.isDisabled('#vertCommit'))
     await page.click('#vertLand')
     await click(.5,.63)
     assert(await page.isEnabled('#vertCommit'),await page.textContent('#vertReading'))
     await snap('custom-air')
     await page.click('#vertVault')
     await click(.5,.38)
     assert(await page.isEnabled('#vertCommit'),await page.textContent('#vertReading'))
     await page.locator('#vaultOptions button').first().click()
     await snap('vault-menu')
     const old=await state()
     await page.click('#vertCommit');await tick(66)
     const stop=await state()
     assert.equal(stop.mode,'field')
     assert.equal(stop.orders,old.orders-1)
     approx(stop.moved,expected)
     assert(stop.air>30&&stop.peak===1)
     await key('Enter')
     if(await page.isVisible('#declareSkill'))await page.click('#declareSkill')
     const idle=await state()
     assert.equal(idle.travel,'vault')
     approx(idle.length,expected)
     console.log('Z menu, custom air, vertical and Move vault passed')
   }
   if(vaultOnly){assert.deepEqual(errors,[]);return}
   for(const [hash,kind,z] of [['standard','stairs',1.56],['advanced','climb',3.12],['standard','jump',3.29]]){
     if(process.argv.includes('--stairs')&&kind!=='stairs')continue
     console.log('Opening',hash)
     await page.goto(pathToFileURL(tmp).href+'?test='+kind+'#'+hash)
     await page.waitForFunction(()=>!!window.vertState)
     await page.evaluate(()=>window.vertTick(16))
     const state=()=>page.evaluate(()=>window.vertState())
     await page.keyboard.press(kind==='stairs'?'2':'3')
     const before=await state()
     await page.keyboard.press('z')
     await page.waitForSelector('#vertBoard')
     console.log('Planner',hash)
     if(kind==='stairs')await page.locator('#stairOptions button').first().click()
     if(kind==='climb'){
       await page.fill('#vertHang','1.50')
       await page.click('#vertHold')
       assert((await page.textContent('#vertReading')).includes('挂墙'))
       await page.click('#climbOptions button')
     }
     if(kind==='jump')await page.locator('#jumpOptions button').filter({hasText:'东港海关'}).first().click()
     assert.deepEqual(await state(),before)
     await snap(kind+'-real')
     await page.click('#vertCommit')
     if(kind==='stairs'){
       const stop=await state()
       assert.equal(stop.mode,'field')
       assert.equal(stop.count,0)
       assert.equal(stop.activeZ,z)
       await page.evaluate(()=>window.vertTick(55))
       await snap('stairs-first')
       await page.keyboard.press('f')
       await page.keyboard.press('Enter')
       if(await page.isVisible('#declareSkill'))await page.click('#declareSkill')
     }
     const result=await state()
     assert.equal(result.orders,before.orders-1)
     assert.equal(result.count,1)
     assert.equal(result.travel,kind)
     if(kind==='stairs')assert(['shot','idle','stairs'].includes(result.action))
     else assert.equal(result.action,kind)
     assert.equal(result.landed,z)
     assert.equal(result.z,z)
     assert(result.length>z&&result.length<=6.001&&result.film)
     for(const t of [160,340,525,710])await page.evaluate(t=>window.vertTick(t),t)
     await snap(kind+'-movie')
     if(kind==='stairs'){
       for(const t of [905,1090,1275,1460])await page.evaluate(t=>window.vertTick(t),t)
       await snap('stairs-middle')
     }
     await page.keyboard.press('Enter')
     await page.evaluate(()=>window.vertTick(1680))
     assert.equal((await state()).count,1)
     console.log(hash,result)
   }
   assert.deepEqual(errors,[])
 } catch(error){console.error(error);throw error} finally {await browser.close()}
}
run().catch(e=>{console.error(dir,e);process.exitCode=1})
