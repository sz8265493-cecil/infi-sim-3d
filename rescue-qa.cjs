// Drive the shipped offline page. Test dice live only inside this browser context.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:860}})
  const errors=[]
  p.on('pageerror',e=>{console.log('PAGE',e.message);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
   let cb,t=0
   window.requestAnimationFrame=f=>{cb=f;return 1}
   window.step=(n=1,inc=190)=>{for(let i=0;i<n;i++)cb(t+=inc)}
   window.given=[];window.drew=[]
   const original=crypto.getRandomValues.bind(crypto)
   crypto.getRandomValues=a=>{
    if(!window.track||!(a instanceof Uint8Array))return original(a)
    original(a)
    for(let i=0;i<a.length;i++){
     if(given.length)a[i]=given.shift()-1
     drew.push(a[i])
    }
    return a
   }
  })
  const url=pathToFileURL(process.env.QA_INDEX||__dirname+'/index.html').href
  const step=(n=1)=>p.evaluate(n=>step(n),n)
  const key=k=>p.keyboard.press(k)
  const click=s=>p.evaluate(s=>{const el=document.querySelector(s);if(!el||el.disabled)throw Error('unavailable '+s+' '+document.getElementById('modal').innerText);el.click()},s)
  const text=s=>p.evaluate(s=>document.querySelector(s)?.innerText,s)
  const snap=n=>process.env.QA_SCREENSHOTS?p.screenshot({path:'v11-'+n+'.png'}):null
  const choose=(id,k)=>click('[data-'+id+'="'+k+'"]')
  const given=ds=>p.evaluate(ds=>{window.given=ds;window.drew=[];window.track=true},ds)
  const drawn=()=>p.evaluate(()=>drew.length)
  const order=()=>p.evaluate(()=>parseInt(document.querySelector('#orderCount').innerText))
  const launch=async()=>{
   await p.goto(url+'#rescue');await p.reload();await step()
   assert.match(await text('#bottom'),/战士医生/)
   assert.equal(await order(),8)
  }
  await launch()
  await given([])
  await key('h')
  console.log(await text('#aidPanel'))
  assert.equal(await drawn(),0)
  assert.equal(await order(),8)
  assert.match(await text('#aidPanel'),/65%/)
  await snap('aid')
  await click('#aidStay')
  assert.equal(await p.locator('[data-method=doctor]').count(),0)
  assert.equal(await p.locator('[data-method=medikit]').count(),1)
  assert.match(await text('#aidPanel'),/原地/)
  assert.equal(await p.locator('#aidLimit').count(),0)
  await click('#aidStay')
  assert.match(await text('#aidPanel'),/前进/)
  assert.equal(await drawn(),0)
  assert.equal(await order(),8)
  await key('Escape')
  await p.waitForFunction(()=>!document.querySelector('dialog').open,undefined,{polling:100,timeout:3000})
  assert.equal(await order(),8)
  await key('Space');await step()
  await key('h');await choose('patient',0)
  await p.evaluate(()=>{const s=document.querySelector('#aidLimit');s.value=1;s.dispatchEvent(new Event('change'))})
  assert.match(await text('#aidPanel'),/87.75%/)
  await given([20,6]);await click('#aidGo')
  assert.match(await text('#reel'),/战地救援/)
  await step(7);await snap('doctor')
  assert((await drawn())>=2)
  await key('Enter');await step()
  assert.equal(await order(),7)
  assert.match(await text('#roster button'),/1\/2/)
  await click('#journal')
  const log=await text('#modal')
  console.log(log.slice(0,350))
  assert.match(log,/指挥令重掷/)
  const n=await drawn()
  await click('[data-replay="0"]');await step()
  assert.match(await text('#reel'),/战报回放/)
  await key('Enter');await step()
  assert.equal(await text('#modal'),log)
  assert.equal(await drawn(),n);assert.equal(await order(),7)
  await key('Escape');await step()
  await key('6');await key('h');await choose('patient',1)
  console.log('ranged',await text('#aidPanel'))
  await choose('method','medikit')
  await given([3,7]);await click('#aidGo');await step(4);await snap('kit')
  await click('#speedFilm')
  const scenes=new Set()
  for(let i=0;i<115;i++){
   const state=await p.evaluate(()=>{step();return document.querySelector('#movie').hidden?null:document.querySelector('#headline').innerText})
   if(state===null)break
   if(!scenes.has(state)){console.log('scene',state);scenes.add(state)}
  }
  assert.equal(await order(),6)
  assert.match(await text('#roster button:nth-of-type(2)'),/1\/2/)
  await click('#journal')
  assert.match(await text('#modal'),/体质 PH/)
  await key('Escape');await step()
  await key('6');await key('h')
  await choose('patient',8);await choose('method','contactKit')
  await given([16]);await click('#aidGo')
  await key('Enter');await step()
  assert.match(await text('#roster button:nth-of-type(5)'),/阵亡/)
  await launch()
  await given([20]);await key('h');await choose('patient',1);await choose('method','medikit')
  await click('#aidGo');await key('Enter');await step()
  assert.match(await text('#roster button:nth-of-type(2)'),/昏迷/)
  await click('#journal');assert.match(await text('#modal'),/打偏/);await key('Escape');await step()
  await given([])
  await p.evaluate(()=>[...document.querySelectorAll('#bottom button')].find(b=>b.innerText==='结束回合').click())
  for(let k=0;k<28;k++){
   await step()
   if(await p.evaluate(()=>!document.querySelector('#movie').hidden))break
  }
  assert.match(await text('#reel'),/战地救援/)
  await step(6);await snap('ai')
  await key('Enter');await click('#journal')
  const logAI=await text('#modal')
  console.log(logAI.slice(0,360))
  assert.match(logAI,/医疗骑士/);assert.match(logAI,/AI/);assert((await drawn())>0)
  await p.goto(url);await p.reload();await step()
  assert.equal(await order(),10)
  await key('6');await key('h');assert.match(await text('#modal'),/没有可救治/)
  await key('Escape');await step()
  assert.equal(await order(),10)
  await key('Space');await key('g');await key('h')
  assert.equal(await p.evaluate(()=>document.querySelector('dialog').open),false)
  assert.deepEqual(errors,[])
  console.log('PASS medical panel, no preview RNG, rerolls, WIP, PH, BS, death, replay, red AI, standard order gating')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
