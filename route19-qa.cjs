// Controlled start positions only. Trigger production controls, movement,
// declaration, shot resolution and ARO panels in the bundled browser game.
const {chromium}=require('playwright-core'),fs=require('node:fs'),{buildSync}=require('esbuild'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(p,'utf8')
const setup=`
import {installMatch,stageArmy} from './operation.js'
import {readArmy,examples} from './army17.js'
const trial=stageArmy(readArmy(examples[1].code,window.db),walls,()=>[1,20])
trial.roll();trial.keep('initiative');trial.begin({first:0,deploy:0,side:'south'})
for(let i=0;i<4;i++)trial.commit()
installMatch(trial)
`
const hook=`
const base=troops.map(u=>({...u}))
const b=blueTeam[0],red=troops.find(t=>t.side)
window.fixture=name=>{
 $('modal').close();squads.reset();report=null;mode='map';keys={};end='';enemy=false;records=[];active=b
 humanActive=false;showMovies=false;dice=n=>Array(n).fill(20)
 for(const u of troops){
  Object.assign(u,base[u.id]);field.show(u)
  if(u!==b&&u!==red)Object.assign(u,{state:'dead',hp:0})
 }
 Object.assign(red,{x:5,y:-22,z:0});orient(red,-90)
 Object.assign(b,{x:14.55,y:23.22,z:0});orient(b,0)
 if(name==='stairs')Object.assign(b,walls.stairs[0].foot)
 if(name==='jump')Object.assign(b,{x:4,y:12.6})
 if(name==='climb'){
  const w=walls.find(v=>v.id==='building-4')
  Object.assign(b,{x:w.cx+w.cs*(w.w/2+R),y:w.cy-w.sn*(w.w/2+R)})
 }
 if(name==='weapon'||name==='aro'){
  Object.assign(b,{x:-4,y:22.35});orient(b,0)
  Object.assign(red,{x:4,y:22.35});orient(red,180)
  arm(b,b.ranged[0])
 }
 groupBank=reservesForTurn(blueTeam);orders=groupBank[1]+groupBank[2];paint()
 if(name==='aro'){
   const para=troops.find(t=>t.side&&t.parachutist)
   Object.assign(para,base[para.id]);reservesForTurn([para])
   const spot={x:2,y:24-widthOf(para)-1e-7,z:0}
   active=para;enemy=true;manual.setMode('manual')
   arrive(para,{action:'parachutist',label:'伞降',success:true,id:para.id,p:spot,facing:180})
 }
}
window.short=()=>{left=.45;moved=b.move-left}
window.tickWalk=()=>walkActive(0,1,.05)
window.inspect19=()=>({mode,x:b.x,y:b.y,z:b.z,left,moved,orders,group:groupBank[1],count:records.length,weapon:b.gun,burst:b.primary.b,shot:report?.rolls.find(r=>r.id===b.id)?.values.length,action:report?.action,film:report?.film?.before[b.id].gun,cover:report?.rows.find(r=>r.v===b)?.info?.c,travel:aro.travel,notice:$('notice').textContent})
`
const src=read('game.js').replace('const troops=[]',setup+'\nconst troops=[]').replaceAll('requestAnimationFrame(frame)','void 0')
const js=buildSync({stdin:{contents:src+'\n'+hook,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const css=['team','tactics','vertical','cyber','squads','hidden-ui','manual-aro','burst','resolution','pregame17','command-deck','airborne19'].map(n=>read(n+'.css')).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const {d}=await import('./roster-fixtures.mjs')
 const browser=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
 try{
 const page=await browser.newPage({offline:true,viewport:{width:1249,height:814}}),errors=[]
 page.on('pageerror',e=>{console.log(e.stack.slice(0,310));errors.push(e)})
 page.setDefaultTimeout(9000)
 await page.evaluate(x=>window.db=x,{...d,factions:{201:d.factions[201]}})
 await page.setContent(html)
 const state=()=>page.evaluate(()=>inspect19())
 const click=s=>page.locator(s).first().click()
 const press=s=>page.keyboard.press(s)
 const start=async name=>{console.log('CASE',name);await page.evaluate(n=>fixture(n),name);if(name!=='aro')await press('Space')}
 await start('corner');await page.evaluate(()=>tickWalk())
 const pass=await state()
 assert.ok(pass.x>15.8&&pass.left>2&&pass.left<3,JSON.stringify(pass))
 await start('corner');await page.evaluate(()=>short());await click('#crossNow')
 const stop=await state();assert.match(stop.notice,/移动力不足/);assert.equal(stop.x,14.55);assert.equal(stop.left,.45)
 await start('stairs');await click('#walkStairs')
 await page.locator('[data-stair]').filter({hasText:'中层平台'}).first().click()
 const mid=await state();assert.ok(Math.abs(mid.z-1.56)<.01)
 await press('t');await click('#continueStairs');await click('#stairsClose');await click('#continueStairs')
 await page.locator('[data-stair]').filter({hasText:'屋顶'}).first().click()
 const roof=await state();assert.equal(roof.z,3.12);assert.equal(roof.orders,mid.orders)
 for(const task of ['climb','jump']){
  await start(task);const before=await state()
  await click('#goVertical')
  if(task==='jump')await page.locator('#jumpOptions button').filter({hasText:'东港海关'}).first().click()
  else await click('#climbOptions button')
  await click('#vertCommit')
  const r=await state()
  assert.equal(r.z,3.29,JSON.stringify(r));assert.equal(r.travel,task)
  assert.equal(r.orders,before.orders);assert.equal(r.count,1)
 }
 await start('weapon');await press('f');await click('#chooseGun');await click('[data-gun="1"]')
 const gun=await state();assert.equal(gun.mode,'aim');assert.equal(gun.burst,2)
 await press('Enter')
 const shot=await state();assert.equal(shot.shot,2);assert.equal(shot.film,gun.weapon)
 await start('aro');await page.selectOption('#aroGun','1')
 await click('[data-aro-kind=shot]');await click('#aroCommit')
 const response=await state()
 assert.equal(response.shot,1,JSON.stringify(response));assert.equal(response.film,gun.weapon);assert.equal(response.cover,false)
 assert.deepEqual(errors,[])
 console.log('PASS',pass.moved,stop.notice,mid.z,roof.z,shot.weapon,shot.shot,response.shot)
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1})
