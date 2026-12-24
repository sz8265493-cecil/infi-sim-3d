// Production 10 vs 10 via keyboard, starting with slot 10. Only drive the frame clock.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const {deployment,teams,armyVersion}=require('./team.js')
const {WEAPONS}=require('./legacy.js')
const {size,units}=deployment('')
const actor=units.find(u=>u.side===0&&u.slot===9)
const burst=WEAPONS[actor.key].b
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
   const p=await browser.newPage({viewport:{width:1280,height:720}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.addInitScript(()=>{
     let frame,t=0
     window.requestAnimationFrame=cb=>{frame=cb;return 1}
     window.nextFrame=ms=>{
       frame(t+=ms)
       const m=document.querySelector('#movie')
       return {stage:m.hidden?'':m.dataset.step,landed:m.dataset.landed==='true',
         pair:m.dataset.pair,roll:document.querySelector('#tray').getAttribute('aria-label')}
     }
   })
   await p.goto(pathToFileURL(process.env.QA_INDEX||__dirname+'/index.html').href)
   assert.equal(size,10)
   assert.equal(await p.getAttribute('body','data-squad'),String(size))
   const badges=await p.locator('#labels button').evaluateAll(bs=>bs.map(b=>({title:b.title,hp:b.querySelectorAll('.hp i').length})))
   assert.equal(badges.length,units.length)
   for(const [i,u] of units.entries()){
     const badge=badges[i]
     assert.ok(badge.title.includes(u.name)&&badge.title.includes(u.gun),badge.title)
     assert.equal(badge.hp,u.max,u.name+' initial health')
   }
   const lineup=await p.evaluate(()=>{
     const el=id=>document.getElementById(id)
     el('inspect').click()
     const all=[...el('slots').querySelectorAll('button')].map(b=>{
       b.click()
       return {name:b.textContent,id:el('identity').textContent,specs:el('specs').textContent,
         stats:Object.fromEntries([...el('statsGrid').children].map(e=>[e.querySelector('small').textContent,e.querySelector('b').textContent])),
         live:el('abilityList').querySelector('.liveline').textContent,
         faction:el('studio').querySelector('header small').textContent,
         source:el('status').textContent,loadout:el('loadout').textContent}
     })
     el('leave').click()
     return all
   })
   assert.equal(lineup.length,units.length)
   for(const u of units){
     const v=lineup[u.side*size+u.slot]
     assert.equal(v.name,u.name)
     assert.ok(v.id.includes(u.roman)&&v.specs.includes(u.gun),v.id+' '+v.specs)
     assert.ok(v.faction.includes(teams[u.side].name)&&v.source.includes(armyVersion),v.faction)
     assert.ok(v.loadout.includes([u.factionId,u.unitId,u.groupId,u.optionId].join(' / ')),v.loadout)
     assert.ok(v.loadout.includes('B'+WEAPONS[u.key].b+'　PS '+u.shotPS),v.loadout)
     const stats={MOV:u.move+'–'+u.second,CC:u.cc,BS:u.bs,PH:u.ph,WIP:u.wip,ARM:u.arm,BTS:u.bts,[u.stat]:u.max,S:u.s,AVA:u.ava===255?'∞':u.ava}
     for(const [k,value] of Object.entries(stats))assert.equal(v.stats[k],String(value),u.name+' '+k)
     assert.ok(v.live.includes(u.stat)&&v.live.includes(u.max+' / '+u.max),v.live)
   }
   console.log('Verified both factions, 20 Army IDs, primary weapons and 200 displayed attributes')
   const step=(n=140)=>p.evaluate(ms=>nextFrame(ms),n),key=k=>p.keyboard.press(k),bottom=()=>p.innerText('#bottom')
   await step();await key('0');await step()
   assert.ok((await bottom()).includes(actor.name))
   assert.equal(parseInt(await p.innerText('#orderCount')),size)
   await key('Space');await step()
   for(const [k,n] of [['w',1],['a',6]]){
     await p.keyboard.down(k)
     for(let i=0;i<n;i++)await step(250/4.6)
     await p.keyboard.up(k)
   }
   await key('f');await step()
   console.log(await bottom())
   assert.ok((await bottom()).includes('主动 B'+burst))
   await key('Space');await key('r');await key('Enter')
   let seen=false
   for(let i=0;i<260;i++){
     const r=await step()
     if(!r.stage)break
     if(!seen&&r.stage==='roll'&&r.landed){
       console.log(r)
       assert.equal(r.pair.split('|')[0],actor.name)
       const main=r.roll.split(' / ').find(g=>g.startsWith(actor.name+' 主动 B'+burst+' BS'))
       assert.ok(main,r.roll)
       const dice=main.match(/≤\d+ \[([\d ]+)\]/)[1].split(' ').map(Number)
       assert.equal(dice.length,burst)
       assert.ok(dice.every(n=>Number.isInteger(n)&&n>=1&&n<=20))
       if(process.env.QA_SCREENSHOTS)await p.screenshot({path:'v11-tenth-duel.png'})
       seen=true
     }
   }
   assert.ok(seen)
   assert.equal(parseInt(await p.innerText('#orderCount')),size-1)
   await p.evaluate(()=>document.querySelector('#journal').click())
   const note=await p.innerText('#modal')
   console.log(note.slice(0,380))
   assert.ok(note.includes(actor.name)&&note.includes('B'+burst)&&note.includes(actor.gun),note)
   assert.deepEqual(errors,[])
   console.log('PASS 10v10, all 20 profiles, slot 10',actor.name,actor.gun,'B'+burst,'retrace, spend one order and read log')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
