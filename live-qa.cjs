const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 const {fixtures}=await import('./roster-fixtures.mjs')
 for(const [idx,f] of fixtures.entries()){
  const errors=[],url=process.argv[2]||pathToFileURL(path.resolve('index.html')).href
  const p=await b.newPage({offline:!process.argv[2],viewport:{width:1280,height:810}})
  p.setDefaultTimeout(24000)
  p.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,260))})
  p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.stack.slice(0,230))})
  p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:8714/'))errors.push('network '+r.url())})
  await p.addInitScript(cpu=>{
   if(cpu){const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:g.call(this,t,...a)}}
   const native=crypto.getRandomValues.bind(crypto)
   let init=true;crypto.getRandomValues=buf=>{
    if(init&&buf.length===2){init=false;buf.set([0,19]);return buf}
    return native(buf)
   }
  },idx===2)
  await p.goto(url)
  await p.waitForSelector('#pCode,#bootError:not([hidden])')
  if(await p.locator('#bootError').isVisible())throw Error(await p.innerText('#bootError'))
  const click=s=>p.locator(s).first().click()
  await p.fill('#pCode',idx===1?'https://infinityuniverse.com/army/list/'+f.code:f.code)
  await click('#pRead')
  assert.equal(await p.locator('[data-unit]').count(),f.army.units.length)
  assert((await p.innerText('.pTotal')).includes(f.army.name))
  await click('[data-unit="1"]')
  if(!idx){
   for(let i=1;i<=8;i++)await click('[data-s="'+i+'"]')
   await click('[data-s="0"]')
  }
  if(idx===1)await p.screenshot({path:'v17-s8.png'})
  await click('#pNext');await click('#pRoll');await click('#pKeepInitiative')
  await click('#pDeploy')
  for(let j=0;j<4;j++)await click('#pCommit')
  await click('#pStart')
  await p.waitForSelector('body[data-loaded="1"]')
  assert.equal(await p.locator('#labels button').count(),f.army.units.length+10)
  assert((await p.innerText('#score')).includes(f.army.name))
  await click('[data-slot="1"]')
  await p.keyboard.press('Space')
  await p.waitForSelector('#move')
  await p.keyboard.down('KeyW');await p.waitForTimeout(370);await p.keyboard.up('KeyW')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(260)
  if(await p.locator('#declareSkill').isVisible())await click('#declareSkill')
  assert.deepEqual(errors,[])
  console.log('PASSED',f.fid,f.army.name,f.army.units.map(v=>v.s),'input',idx===1?'url':'code','renderer',idx===2?'cpu':'webgl')
  await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
