const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path')
const file=require('node:url').pathToFileURL(path.resolve('index.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 for(const [n,choice] of [[3,3],[1,0],[2,1],[0,2]]){
 const p=await browser.newPage({offline:!(n===3&&process.argv[2]),viewport:{width:1220,height:780}})
 const errors=[]
 p.setDefaultTimeout(13000)
 p.on('pageerror',e=>{console.log('ERROR',e.stack.slice(0,400));errors.push(e.message)})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:8714/'))errors.push('NET '+r.url())})
 p.on('console',e=>{if(e.type()==='error')console.log('Console',e.text().slice(0,165))})
 await p.addInitScript(i=>{
   const native=crypto.getRandomValues.bind(crypto)
   let opening=true
   crypto.getRandomValues=bytes=>{
    if(opening&&bytes.length===2){opening=false;bytes.set(i===1?[19,1]:[1,19]);return bytes}
    return native(bytes)
   }
 },choice)
 await p.goto(n===3?(process.argv[2]||file)+'?v=171&roster=mech#its18':file)
 const click=async s=>p.locator(s).first().click(),snap=async key=>p.screenshot({path:'v17-'+key+'.png'})
 const has=s=>p.locator(s).first().isVisible()
 await p.waitForSelector('#pNext')
 if(choice===0){
  await snap('lobby')
  await p.fill('#pCode','no valid code');await click('#pRead')
  assert.equal(await p.isDisabled('#pNext'),true)
  console.log('Malformed:',await p.innerText('#pStatus'))
 }
 if(n===3){
  assert.equal(await p.getAttribute('[data-example="3"]','aria-pressed'),'true')
  assert.equal(await p.locator('[data-unit]').count(),10)
  assert.match(await p.innerText('.pLens h2'),/REDEYE/)
  await p.screenshot({path:'v171-lobby.png'})
 }else await click('[data-example="'+n+'"]')
 if(n===2){await click('[data-s="7"]');await snap('tag');await click('[data-s="4"]');await snap('remote');await click('[data-s="0"]')}
 const count=await p.locator('[data-unit]').count()
 console.log('loaded',n,count)
 await click('#pNext')
 for(let i=0;i<15&&await has('#pRoll');i++)await click('#pRoll')
 if(await has('#pKeepDeploy'))await click(choice===0?'#pKeepInitiative':'#pKeepDeploy')
 if(await has('[data-decision=zone]'))await click('[data-key=north]')
 if(choice===0)await snap('initiative')
 await click('#pDeploy')
 for(let i=0;i<4;i++){
  await p.waitForSelector('#pCommit')
  if(await has('#pKeep')){
   await p.selectOption('#pKeep',{index:0})
   if(choice===0){
    await click('#pAdditional')
    await p.selectOption('#pKeep2',{index:2})
    await snap('deploy')
    await click('#pPrecise summary')
    await p.fill('#pX','28');await p.fill('#pY','25');await click('#pAt')
    assert.match(await p.innerText('#pStatus'),/底座|部署区/)
    await p.fill('#pX','2.1');await p.fill('#pY','46.4');await click('#pAt')
    assert.match(await p.innerText('#pCoord'),/2.10/)
   }
   const before=await p.innerText('#pCoord')
   await p.locator('#pBoard').click({position:{x:10,y:4}})
   assert.equal(await p.innerText('#pCoord'),before)
   await click('#pFocus');await click('#pFocus')
   await p.locator('#pFace').focus();await p.keyboard.press('ArrowRight')
  }
  console.log('deploy',i,await p.innerText('#launch h1'))
  await click('#pCommit')
 }
 await p.waitForSelector('#pStart')
 if(!choice)await p.check('#pSupply')
 if(choice===2&&await has('#pSquad')){
   await p.selectOption('#pSquad',{index:1})
   await p.selectOption('#pLeaderId',{index:0})
 }
 if(choice===1)await snap('ready')
 await click('#pStart')
 await p.waitForSelector('body[data-loaded="1"]')
 assert.equal(await p.locator('#labels button').count(),count+10)
 if(!choice){
  await click('#podRequest')
  await click('[data-item="shield"]')
  await snap('supply')
  for(let j=0;j<60&&await has('#dropMap');j++){
   await p.locator('#dropMap').evaluate((svg,j)=>{
    const pt=new DOMPoint(-21+3.75*(j%12),-3+3*Math.floor(j/12)).matrixTransform(svg.getScreenCTM())
    svg.dispatchEvent(new MouseEvent('click',{clientX:pt.x,clientY:pt.y,bubbles:true}))
   },j)
  }
  assert(!await has('#dropMap'),'both drops must land')
  assert(!await has('#podRequest'))
 }
 await snap('battle'+n)
 console.log('BATTLE',n,(await p.innerText('#bottom')).slice(0,60),await p.innerText('#score'))
 if(!await has('#modal[open]')&&await has('#orderCount')){
  await click('[data-slot="0"]');await p.keyboard.press('Space');await p.keyboard.down('KeyW');await p.waitForTimeout(330);await p.keyboard.up('KeyW')
  await p.keyboard.press('Enter');await p.waitForTimeout(420)
  if(await has('#declareSkill'))await click('#declareSkill')
  await p.keyboard.press('Enter')
  console.log('order',await p.innerText('#bottom').then(t=>t.slice(0,95)))
 }
 assert.deepEqual(errors,[])
 await p.close()
 if(process.argv.includes('--quick'))break
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
