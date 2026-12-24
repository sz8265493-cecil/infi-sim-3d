// Run the shipped game and its offline catalog. Only the initiative roll is controlled.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const file=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:process.argv.includes('--webgl')?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:['--disable-webgl']})
 const {normalizeCode,encodeArmyCode,decodeArmyCode}=await import('./faq-sim/army-code.js')
 const {examples}=await import('./army17.js')
 try{
 for(const [id,n,count] of [['mo1026',4,15],['knights',2,14]]){
  const p=await browser.newPage({viewport:{width:1360,height:860},offline:true}),errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,370))})
  p.setDefaultTimeout(23000)
  await p.addInitScript(()=>{
   const next=crypto.getRandomValues.bind(crypto)
   let init=true
   crypto.getRandomValues=v=>{if(init&&v.length===2){init=false;v.set([1,19]);return v}return next(v)}
  })
  const go=()=>p.goto(file+'?roster='+id+'#its18')
  const snap=name=>p.screenshot({path:'v18-'+name+'.png'})
  const click=async s=>{console.log(id,s);await p.locator(s).first().click()},read=s=>p.locator(s).first().innerText()
  await go()
  await p.waitForSelector('#pNext')
  assert.equal(await p.locator('.armyShelf [data-example]').count(),2)
  assert.equal(await p.getAttribute('[data-example="'+n+'"]','aria-pressed'),'true')
  assert.equal(normalizeCode(await p.inputValue('#pCode')),normalizeCode(examples[n].code))
  assert.equal(await p.locator('[data-unit]').count(),count)
  if(n===4){
   assert.match(await read('.armyLimit'),/AVA 1/)
   await snap('library')
   const custom=encodeArmyCode({...decodeArmyCode(examples[2].code),name:'保存测试 <b>'})
   await p.fill('#pCode',custom);await click('#pRead');await click('#pSave')
   await go();await click('[data-saved]')
   assert.equal(normalizeCode(await p.inputValue('#pCode')),normalizeCode(custom))
   await click('#pSave');assert.equal(await p.locator('[data-saved]').count(),0)
   await click('[data-example="4"]')
  }else assert.equal(await p.locator('.armyLimit').count(),0)
  await click('#pNext');await click('#pRoll');await click('#pKeepInitiative');await click('#pDeploy')
  for(let j=0;j<4;j++)await click('#pCommit')
  await p.waitForSelector('#pStart')
  let expectTeams=0
  if(await p.locator('#pSquad').count()){
   console.log(id,await p.locator('#pSquad option').count(),'team choices')
   await p.selectOption('#pSquad',{index:1})
   expectTeams++
   if(n===4){
    await click('#pAddSquad')
    await click('[data-unplan]')
    await p.selectOption('#pSquad',{index:1});await click('#pAddSquad')
    if(await p.locator('#pSquad').count()){await p.selectOption('#pSquad',{index:1});expectTeams++}
    assert.equal(expectTeams,2)
    await snap('formations')
   }
  }
  await click('#pStart');await p.waitForSelector('body[data-loaded="1"]')
  const sizes=await p.locator('.deckGroup').evaluateAll(gs=>gs.map(g=>g.querySelectorAll('[data-slot]').length))
  assert.deepEqual(sizes,[10,count-10])
  assert.doesNotMatch(await read('#notice'),/V 战术|Z 楼梯|K 中继|J 编队/)
  const pool=()=>p.locator('.groupTitle .bank').allInnerTexts()
  const before=await pool()
  await snap(id)
  await p.keyboard.press('m');await p.waitForSelector('#objectives')
  assert.match(await read('#objectives'),/击杀敌方中尉/)
  if(n===4)await snap('objectives')
  await p.keyboard.press('m');await p.waitForSelector('dialog[open]',{state:'detached'})
  await click('#missionKey');await click('#objectivesBack')
  assert.deepEqual(await pool(),before)
  const f=await p.locator('#roster .rosterTeam').count()
  assert.equal(f,expectTeams)
  if(f){
   assert.equal(await p.locator('#roster .captainID').count(),f)
   assert(await p.locator('#roster [data-ft-action=cancel]').count())
   assert(await p.locator('#roster [data-ft-action=leave]').count())
  }
  for(const [width,height] of [[1220,780],[1024,720],[390,844]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(260)
   if(width===390)await click('[data-panel=roster]')
   if(n===4)await snap('deck-'+width)
   const overlaps=await p.evaluate(()=>{
    const box=s=>document.querySelector(s).getBoundingClientRect()
    return [['#roster','#top'],['#roster','#bottom'],['#notice','#bottom'],['#viewDock','#notice'],['#score','#tools'],['.brand','#score']].filter(([a,b])=>{
     const x=box(a),y=box(b)
     return x.width*y.width>0&&x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top
    })
   })
   assert.deepEqual(overlaps,[],width+' '+JSON.stringify(overlaps))
   if(width===390)await click('[data-panel=roster]')
  }
  await p.setViewportSize({width:1360,height:860})
  await click('[data-filter="2"]')
  assert.equal(await p.locator('#roster button:visible').count(),count-10)
  await click('[data-group="2"] .groupTitle');assert.equal(await p.locator('#roster button:visible').count(),0)
  await click('[data-group="2"] .groupTitle')
  await p.keyboard.press('2');assert(await p.isVisible('[data-slot="1"]'))
  await click('[data-filter="0"]')
  if(f){await click('#roster [data-ft-action=cancel]');assert.equal(await p.locator('#roster .rosterTeam').count(),f-1)}
  await click('[data-filter="2"]')
  const slot=n===4?12:10
  await click('#roster [data-slot="'+slot+'"]')
  await click('#tactics')
  assert.doesNotMatch(await read('#tacticsPanel'),/02 盗匪|联合演练/)
  await click('[data-tactic=back]')
  await p.keyboard.press('Space')
  await p.waitForSelector('#move')
  const after=await pool()
  assert.equal(before[0],after[0]);assert.equal(parseInt(before[1])-1,parseInt(after[1]))
  console.log('PASS',id,sizes,'fireteams',f,before,after)
  assert.deepEqual(errors,[])
  await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
