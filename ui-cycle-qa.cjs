// Run "node ui-cycle-qa.cjs" on the bundled offline game or add --source for a
// throwaway build. Only the frame clock is stepped. Mouse hit testing, keyboard,
// WebGL, Web Crypto, AI, navigation and all order transitions remain live.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
const root=__dirname,output=fs.mkdtempSync(require('node:os').tmpdir()+'/infi-ui-')
const args=new Set(process.argv.slice(2))
const file=name=>path.join(root,name)
function launchPath(){
 if(!args.has('--source'))return process.env.QA_INDEX||file('index.html')
 const js=require('esbuild').buildSync({entryPoints:[file('game.js')],loader:{'.glb':'binary'},bundle:true,minify:true,write:false}).outputFiles[0].text
 const html=fs.readFileSync(file('shell.html'),'utf8')
   .replace('/* team-style */',()=>fs.readFileSync(file('team.css'),'utf8')+fs.readFileSync(file('command-deck.css'),'utf8'))
   .replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
 const tmp=path.join(output,'candidate.html')
 fs.writeFileSync(tmp,html)
 return tmp
}
const url=pathToFileURL(launchPath()).href
const desktop=[1440,860],wide=[1920,1080],laptop=[1280,720],medium=[1024,768],small=[810,520],phone=[390,844]
const sizes=[wide,desktop,[1300,740],laptop,[1201,760],medium,[961,540],[960,640],small,[720,440],[640,420],phone]
const issues=new Set()
async function exercise(page){
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.addInitScript(()=>{
   let tick,t=0
   window.requestAnimationFrame=f=>{tick=f;return 1}
   window.stepUI=(n=1,ms=84,stop=false)=>{
     while(n--){
       tick(t+=ms)
       if(stop&&(document.querySelector('dialog').open||!document.querySelector('#movie').hidden||document.querySelector('#orderCount')))break
     }
   }
 })
 const evaluate=(f,a)=>page.evaluate(f,a)
 const step=(n=1,ms=84)=>evaluate(([n,ms])=>stepUI(n,ms),[n,ms])
 const key=k=>page.keyboard.press(k)
 const snap=name=>page.screenshot({path:path.join(output,name+'.png')})
 const read=s=>evaluate(s=>document.querySelector(s)?.innerText||'',s)
 const count=s=>page.locator(s).count()
 const order=async()=>parseInt(await read('#orderCount'))
 const visible=s=>page.isVisible(s)
 const pos=s=>evaluate(s=>{const b=document.querySelector(s).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]},s)
 const resize=([width,height])=>page.setViewportSize({width,height})
 const wait=f=>page.waitForFunction(f,undefined,{polling:50,timeout:5000})
 async function click(selector,contains=''){
   const target=await evaluate(([selector,contains])=>{
     const el=[...document.querySelectorAll(selector)].find(x=>x.innerText.includes(contains))
     if(!el||el.disabled)return {error:'missing/disabled'}
     el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
     const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2
     const hit=document.elementFromPoint(x,y)
     if(!b.width||!b.height||!el.contains(hit))return {error:'covered by '+(hit?.id||hit?.outerHTML.slice(0,90)),x,y}
     return {x,y}
   },[selector,contains])
   assert.ok(!target.error,selector+' '+contains+' '+JSON.stringify(target))
   await page.mouse.click(target.x,target.y)
 }
 const close=async()=>{await key('Escape');await wait(()=>!document.querySelector('dialog').open)}
 const turnState=()=>evaluate(()=>({end:document.querySelector('dialog').open,orders:parseInt(document.querySelector('#orderCount')?.textContent),
   movie:!document.querySelector('#movie').hidden,score:document.querySelector('#score').innerText,phase:document.querySelector('#bottom').innerText}))
 const navigate=async(action,hash)=>{
   const load=page.waitForEvent('load',{timeout:30000})
   await action()
   await load
   await wait(()=>document.body.dataset.models==='ready')
   assert.equal(new URL(page.url()).hash,hash)
   await step()
 }
 async function switchMode(id,selector,hash,n){
   await click(id);assert.equal(await visible('dialog'),true)
   await navigate(()=>click(selector),hash)
   assert.equal(await count('#roster button'),n)
   assert.equal(await count('#labels button'),n*2)
 }
 async function measure(where,viewports){
   for(const viewport of viewports){
     await resize(viewport)
     const rows=await evaluate(()=>{
       const show=e=>e&&e.offsetWidth&&e.offsetHeight
       const box=e=>e.getBoundingClientRect()
       const pairs=[
         ['.brand','#score'],['#score','#tools'],['#tools','#reactions'],['#tools','#info'],
         ['#roster','#top'],['#roster','#bottom'],['#notice','#bottom'],['#bottom','#reactions'],
         ['#studio header','#slots'],['#studio section','#slots'],['#leave','#studio section'],
         ['#movie header','#slate:not(:has(#tray:not([hidden])))']
       ]
       const issues=[]
       for(const [s,t] of pairs){
         const a=document.querySelector(s),b=document.querySelector(t)
         if(!show(a)||!show(b))continue
         const p=box(a),q=box(b)
         const dx=Math.min(p.right,q.right)-Math.max(p.left,q.left)
         const dy=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)
         if(dx>1&&dy>1)issues.push(s+' covers '+t+' '+Math.round(dx)+'x'+Math.round(dy))
       }
       const panels='#tools,#bottom,#notice,#score,#roster,#reactions,#studio header,#statsGrid,#slots,#studio section,#leave,#movie header,#aidPanel,dialog[open]'
       for(const e of document.querySelectorAll(panels)){
         if(!show(e))continue
         const b=box(e),s=e.id||e.nodeName
         if(b.x<-.5||b.right>innerWidth+.5||e.scrollWidth-e.clientWidth>1)issues.push(s+' x overflow '+Math.round(Math.max(-b.x,b.right-innerWidth,e.scrollWidth-e.clientWidth)))
         if(e.id!=='aidPanel'&&(b.top<-.5||b.bottom>innerHeight+.5))issues.push(s+' y overflow')
       }
       if(!document.querySelector('dialog').open){
         for(const el of document.querySelectorAll('#tools button,#bottom button,#slots button,#leave,.deck button')){
           if(!show(el)||el.disabled)continue
           const b=box(el),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
           if(!el.contains(hit))issues.push('blocked '+el.textContent+' by '+hit?.id)
         }
       }
       return issues
     })
     if(rows.length){
       const message=where+' '+viewport.join('x')+': '+rows.join(', ')
       console.log(message);issues.add(message)
     }
   }
   await resize(laptop)
   await page.waitForTimeout(100)
 }
 async function replay(){
   const before=await order()
   await click('#journal')
   const log=await read('#modal')
   assert.ok(await count('#modal .replay'))
   for(const method of ['Escape','Enter','mouse']){
     await click('#modal .replay')
     assert.match(await read('#reel'),/战报回放/)
     await step()
     await click('#pauseFilm');await step()
     assert.equal(await page.getAttribute('#movie','data-paused'),'true')
     if(method==='mouse')await click('#skipFilm')
     else await key(method)
     await wait(()=>document.querySelector('dialog').open)
     assert.equal(await read('#modal'),log,'replay changed battle log')
   }
   await close()
   assert.equal(await order(),before)
 }
 async function enemyRound(){
   const previous=(await read('#score')).match(/ROUND\s+0(\d)/)[1]
   await click('#bottom button','结束回合')
   assert.match(await read('#bottom'),/敌方回合/)
   await key('0');await key('Space');await key('h')
   assert.equal(await visible('dialog'),false)
   assert.match(await read('#bottom'),/敌方回合/)
   let movies=0
   for(let n=0;n<130;n++){
     await evaluate(()=>stepUI(8,470,true))
     const state=await turnState()
     if(state.movie){movies++;await key('Enter');continue}
     if(state.end&&await visible('#manualAro')){
       await click('#aroAutoRound')
       continue
     }
     if(state.end&&await visible('#ftResponse')){
       await click('#ftAuto')
       continue
     }
     if(state.end||state.orders>0){
       if(!state.end){
         assert.match(state.score,new RegExp('ROUND\\s+0'+(+previous+1)))
         const alive=await count('#roster button:not([disabled])')
         assert.equal(state.orders,alive)
       }
       console.log('round',previous,'enemy films',movies,state.end?'END':state.orders+' orders left')
       return state
     }
     assert.deepEqual(errors,[])
   }
   throw Error('AI failed to return control')
 }
 await page.goto(url+'#standard');await wait(()=>document.body.dataset.models==='ready');await step()
 assert.equal(await order(),10)
 if(!args.has('--rounds-only')){
   await measure('map',sizes);await step();await snap('standard')
   await click('#roster button','战士医生');assert.equal(await order(),10)
   await measure('doctor',[medium,small,[640,420],phone])
   await click('#aidToggle');assert.match(await read('#modal'),/没有可救治/)
   await close()
   for(const s of ['#peek','#drill','#rescue','#restart','#journal','#help']){
     await click(s);assert.equal(await visible('dialog'),true)
     if(['#peek','#drill','#rescue'].includes(s))await click('#cancelScene')
     else await close()
     assert.equal(await order(),10);assert.match(await read('#bottom'),/战士医生/)
   }
   await click('#inspect');await step()
   assert.equal(await count('#slots button'),20)
   await click('#slots button','海盗');const nwi=await read('#nwiChoice')
   await click('#nwiChoice');assert.notEqual(await read('#nwiChoice'),nwi)
   await click('#nwiChoice');assert.equal(await read('#nwiChoice'),nwi)
   await click('#slots button','骑士团军士')
   await click('#modelFiles summary');await measure('studio',sizes)
   await resize(small);await page.waitForTimeout(120);await step();await snap('studio')
   await click('#leave');await resize(laptop);await page.waitForTimeout(100);await step(4)
   assert.equal(await order(),10)
   for(const n of '1234567890'){
     await key(n)
     assert.equal(await read('#roster .cur kbd'),n)
   }
   const anchor='#labels button:nth-child(2)'
   const original=await pos(anchor)
   await page.keyboard.down('Shift')
   await page.mouse.move(580,363);await page.mouse.down();await page.mouse.move(636,389,{steps:2});await page.mouse.up()
   await page.keyboard.up('Shift');await step()
   const panned=await pos(anchor)
   assert.ok(Math.abs(panned[0]-original[0])>30,'Shift drag did not pan '+JSON.stringify({original,panned}))
   await key('Home');await step(8)
   assert.ok(Math.abs((await pos(anchor))[0]-original[0])<2,'Home did not restore map')
   await page.mouse.move(598,321);await page.mouse.wheel(0,-220);await page.waitForTimeout(80);await step(3)
   assert.ok(Math.abs((await pos(anchor))[1]-original[1])>15,'wheel did not zoom')
   await key('Home')
   await key('2');await click('#bottom button','出击');await step()
   const left=parseFloat(await read('#move'))
   await page.keyboard.down('w');await step(2,45);await page.keyboard.up('w')
   assert.ok(parseFloat(await read('#move'))<left)
   await key('t');await step()
   assert.equal(await page.getAttribute('#reactions','data-stage'),'declared')
   await click('#bottom button','再移动');await step()
   assert.match(await read('#danger'),/双移/)
   await key('f');await key('h');assert.equal(await count('#muzzle'),0)
   await key('Enter');await step()
   if(await visible('#movie'))await key('Enter')
   else if(await count('#orderCount')===0)await key('Enter')
   assert.equal(await order(),9)
   await key('3');await key('Space');await step();await key('x');await step()
   assert.equal(await visible('#movie'),true)
   await click('#skipFilm');assert.equal(await order(),8)
   await replay()
   console.log('standard keyboard, pan, zoom, double move, dodge, replay: OK')
   if(!args.has('--quick')){
     await resize(small);await page.waitForTimeout(100)
     await enemyRound()
     await resize(laptop);await page.waitForTimeout(100)
   }
   await switchMode('#rescue','#switchRescue','#rescue',10)
   assert.equal(await order(),8);await key('h')
   await measure('aid',[medium,[720,440],phone]);await snap('aid')
   await click('[data-patient="1"]');await click('[data-method="medikit"]')
   await click('#aidBack');assert.equal(await order(),8)
   await click('#aidToggle');await click('[data-patient="0"]');await click('#aidGo')
   await step();assert.match(await read('#reel'),/战地救援/)
   await key('Escape');assert.equal(await order(),7)
   await replay()
   await switchMode('#peek','#switchPeek','#peek',4)
   assert.equal(await order(),4)
   await key('0');await key('5');assert.equal(await order(),4)
   await key('Space');await page.keyboard.down('d');await step(11,50);await page.keyboard.up('d')
   await key('f');await step()
   assert.match(await read('#bottom'),/主动 B/)
   await measure('aim',sizes);await step();await snap('aim')
   const muzzle=await read('#muzzle')
   await key('q');assert.notEqual(await read('#muzzle'),muzzle)
   await key('e');assert.equal(await read('#muzzle'),muzzle)
   await click('#muzzle');await key('Escape');assert.equal(await count('#held'),0)
   await key('f');await key('Space');await step()
   assert.equal(await count('#held'),1)
   await key('Escape');assert.equal(await count('#held'),0)
   await key('f');await key('Space');await click('#retrace');await step()
   assert.ok(await page.isDisabled('#retrace'))
   await click('#bottom button','统一结算');await step()
   await measure('movie',[laptop,small,[640,420],phone])
   await key('Space');assert.equal(await page.getAttribute('#movie','data-paused'),'true')
   const hold=await page.getAttribute('#playhead','style')
   await click('#speedFilm');await step(2)
   assert.equal(await page.getAttribute('#playhead','style'),hold)
   await click('#pauseFilm');await step(2);assert.notEqual(await page.getAttribute('#playhead','style'),hold)
   await key('Enter');assert.equal(await order(),3)
   await replay()
   await switchMode('#drill','#switchScene','#drill',4)
   await key('Space');await step();await key('c');await step()
   assert.match(await read('#reel'),/交战/)
   await key('Escape');assert.equal(await order(),3)
   await switchMode('#drill','#switchScene','#standard',10)
   assert.equal(await order(),10);assert.equal(await count('#roster button:disabled'),0)
   console.log('rescue, peek, close combat, deployment reset: OK')
 }
 if(!args.has('--quick')){
   await resize([810,520])
   await switchMode('#drill','#switchScene','#drill',4)
   for(let r=1;r<=5;r++){
     if((await enemyRound()).end)break
   }
   assert.match(await read('#modal'),/MISSION REPORT/)
   const report=await read('#modal')
   await key('Escape');assert.ok(await visible('dialog'))
   if(await count('#modal [data-replay]')){
     await click('#modal [data-replay]');await step();await key('Escape')
     assert.equal(await read('#modal'),report)
   }
   await snap('mission')
   await navigate(()=>click('#modal button','再次部署'),'#drill')
   assert.equal(await order(),4)
   assert.equal(await visible('dialog'),false)
   console.log('mission end and redeployment: OK')
 }
 assert.deepEqual(errors,[])
 assert.deepEqual([...issues],[])
}
;(async()=>{
 console.log('QA artifacts',output)
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   try{await exercise(page)}
   catch(e){
     console.error('at',page.url(),await page.evaluate(()=>document.body.innerText.slice(-500)).catch(()=>''));throw e
   }
   console.log('PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
