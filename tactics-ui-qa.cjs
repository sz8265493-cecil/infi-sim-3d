// Drive the release file through keyboard/pointer actions, no game globals.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const url=pathToFileURL(process.env.QA_INDEX||__dirname+'/index.html').href
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 const p=await b.newPage({offline:true,viewport:{width:1366,height:800}})
 const errors=[]
 p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.addInitScript(()=>{
  let f,t=0
  window.requestAnimationFrame=g=>{f=g;return 1}
  window.step=(n=1)=>{while(n--)f(t+=190)}
 })
 const step=(n=1)=>p.evaluate(n=>step(n),n)
 const read=s=>p.locator(s).innerText({timeout:2500})
 const hit=async s=>{
  await p.evaluate(s=>document.querySelector(s)?.scrollIntoView({block:'nearest'}),s)
  const box=await p.locator(s).first().boundingBox({timeout:4000})
  assert(box,s)
  const x=box.x+box.width/2,y=box.y+box.height/2
  assert(await p.evaluate(([s,x,y])=>{const node=document.elementFromPoint(x,y);return !!node?.closest(s)},[s,x,y]),'covered '+s)
  await p.mouse.click(x,y)
 }
 const key=k=>p.keyboard.press(k)
 const shot=id=>process.argv.includes('--shots')?p.screenshot({path:'v13-'+id+'.png'}):null
 const load=async(hash='advanced')=>{
  if(p.url()==='about:blank')await p.goto(url+'#'+hash)
  else {await p.evaluate(hash=>{location.hash=hash},hash);await p.reload()}
  await step()
  assert.deepEqual(errors,[])
 }
 async function skipAndVerify(match){
  await step()
  if(await p.isVisible('#declareSkill'))await hit('#declareSkill')
  if(await p.isVisible('#movie'))await key('Enter')
  await step()
  await hit('#journal')
  const log=await read('#modal')
  assert.match(log,match);assert.doesNotMatch(log,/undefined|NaN|Infinity/)
  await hit('#modal .replay')
  await step(2);await key('Enter')
  assert.equal(await read('#modal'),log)
  await key('Escape')
  assert.deepEqual(errors,[])
 }
 const point=async(selector,x,y)=>{
  const [left,top]=await p.evaluate(([s,x,y])=>{
   const q=new DOMPoint(x,y).matrixTransform(document.querySelector(s).getScreenCTM());return [q.x,q.y]
  },[selector,x,y])
  await p.mouse.click(left,top)
 }
 await load('standard')
 await key('1');await key('l')
 await point('#bearing',60,0);assert.match(await read('#bearingLabel'),/东 90/)
 await shot('facing');await hit('#dirApply');await step()
 assert.equal(parseInt(await read('#orderCount')),10)
 await key('j');await hit('#squadPlan');await hit('#ftSuggest')
 await shot('formation');await hit('#ftCommit');await step()
 assert.match(await read('#notice'),/路线已执行/)
 await key('j')
 assert.match(await read('#ftRoute'),/第二段移动/)
 await hit('#ftMore');await hit('#ftCommit')
 await skipAndVerify(/独立移动/)
 await load('standard');await key('2');await key('z');await hit('#stairOptions button')
 await shot('stairs');await hit('#vertCommit');await step()
 await key('f');await step()
 assert(await p.locator('#muzzle').count())
 await shot('stairs-fire');await key('Enter');await skipAndVerify(/楼梯移动/)
 await load();await key('7');await key('v')
 await hit('[data-tactic^=combo-]');assert((await p.locator('[data-fire]').count())>=2)
 await shot('combo');await hit('[data-fire="0"]')
 await skipAndVerify(/发现 [+] 射击/)
 await load();await key('7');await key('k');await hit('#pitcherOpen')
 for(const q of [[3,-3],[5,-4],[2,-3],[-4,-4],[-6,-9]]){
  await point('#pitcherBoard',...q)
  if(await p.isEnabled('#pitcherGo'))break
 }
 assert(await p.isEnabled('#pitcherGo'),await read('#pitcherResult'))
 await shot('repeater');await hit('#pitcherGo')
 await skipAndVerify(/投放中继器/)
 console.log('PASS 0.14 orientation, two separate fireteam routes, stair shot, Discover + BS Attack, Pitcher, immutable replay')
 if(process.argv.includes('--focus')){await p.close();return}
 await load('standard')
 assert.equal(parseInt(await read('#orderCount')),10)
 await key('4');await key('v');await hit('[data-tactic=hidden]')
 assert.match(await read('#modal'),/改为迷彩部署/)
 await hit('[data-tactic=position]')
 await p.fill('#hiddenX','6.55')
 await p.fill('#hiddenY','18.72')
 assert.match(await read('#hiddenSurface'),/3.29/)
 await shot('hidden');await hit('#hiddenGo');await step()
 assert.equal(parseInt(await read('#orderCount')),9)
 await key('Space');await step();assert.match(await read('#danger'),/命令余 9/)
 await key('Enter');await step()
 if(await p.isVisible('#movie'))await key('Enter')
 await load()
 assert.equal(parseInt(await read('#orderCount')),9)
 await shot('lab')
 await key('7');await key('v')
 assert.match(await read('#modal'),/黑客攻击/);await shot('tactics')
 await hit('[data-tactic=cyber]')
 assert(await p.locator('[data-cyber-target]').count())
 await hit('[data-cyber-program=oblivion]:enabled')
 await shot('cyber')
 await hit('#cyberGo')
 await skipAndVerify(/遗忘/)
 await load();await key('8');await key('v');await hit('[data-tactic=smoke]')
 const board=await p.locator('#smokeBoard').boundingBox()
 await p.mouse.click(board.x+board.width*.55,board.y+board.height*.5)
 assert(await p.isEnabled('#smokeGo'))
 await shot('smoke');await hit('#smokeGo')
 await skipAndVerify(/投烟/)
 await load();await key('3');await key('z')
 await hit('#climbOptions button')
 await shot('climb');await hit('#vertCommit')
 await step(4);await shot('roof');await skipAndVerify(/攀爬/)
 await load();await key('1');await key('j')
 await shot('squads')
 await hit('[data-ft-drop]');await key('j')
 await hit('[data-ft-add]:enabled')
 assert.equal(parseInt(await read('#orderCount')),9)
 await key('2');await key('v')
 if(await p.locator('[data-tactic^="find-"]').count()){
  await hit('[data-tactic^="find-"]');await skipAndVerify(/发现/)
 }
 await load();await key('1');await key('z');await hit('#jumpOptions button')
 await hit('#vertCommit');await skipAndVerify(/跳跃/)
 assert.deepEqual(errors,[])
 await p.close()
 console.log('PASS offline lab, 9+1 orders, real controls, launch, dice, smoke, hacking, fireteam, climb, jump, replay')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

