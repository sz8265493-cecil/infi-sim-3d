// Deterministic openings with the actual deployment, input handlers, films and game objects.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright-core'),{buildSync}=require('esbuild')
const read=n=>fs.readFileSync(n,'utf8')
const inject=`
import {storyboard as film20} from './cinema.js'
import {readArmy,examples,modes as loadGuns} from './army17.js'
import {installMatch,stageArmy} from './operation.js'
const trial=stageArmy(readArmy(examples[5].code,window.db),walls,()=>[1,20])
trial.roll();trial.keep('initiative');trial.begin({first:0,deploy:0,side:'south'})
for(let i=0;i<4;i++)trial.commit()
installMatch(trial)
`
const hook=`
const base=troops.map(u=>({...u})),a=blueTeam[0],b=troops.find(u=>u.side),c=troops[b.id+1]
let count20=0
window.start20=(caseName)=>{
 $('modal').close();squads.reset();report=null;mode='map';keys={};end='';enemy=false;records=[];active=a
 manual.setMode('auto');humanActive=true;showMovies=false
 count20=0
 const predetermined=caseName==='air'?[1,20]:caseName==='impact'?[1,20,20]:[]
 dice=n=>Array.from({length:n},()=>{count20++;return predetermined.shift()??20})
 for(const u of troops){
  Object.assign(u,base[u.id],{immA:false,immB:false,stunned:false,isolated:false,suppressive:false,camo:false,hidden:false});field.show(u)
  if(![a,b,c].includes(u)&&!(caseName==='air'&&u.offTable&&!u.side))
   Object.assign(u,{state:'dead',hp:0})
 }
 Object.assign(a,{x:-4,y:22.5,z:0,lt:true,lieutenant:true});orient(a,0)
 Object.assign(b,{x:1,y:22.5,z:0});orient(b,180)
 Object.assign(c,{x:2.3,y:22.5,z:0});orient(c,180)
 if(caseName==='ally'){
  Object.assign(troops[1],base[1],{x:3.5,y:22.5,z:0,hp:1,state:'normal',hidden:false,camo:false})
 }
 a.ranged=[...base[0].ranged.slice(0,1),...loadGuns(db,[{name:'Nanopulser',id:65,mod:[]},{name:'Missile Launcher',id:58,mod:[]}]).ranged]
 arm(a,a.ranged[0])
 groupBank=reservesForTurn(blueTeam);orders=groupBank[1]+groupBank[2]
 medical.tokens[0]=4;paint()
 if(caseName==='air')return
 return {index:a.ranged.findIndex(w=>caseName==='impact'?w.template==='circle':w.direct)}
}
window.replay20=()=>{
 const initial=count20,phases=new Set()
 playOrder(report.film,true)
 for(let i=0;movie.active&&i<500;i++){
  if(movie.tick(.18))phases.add($('movie').dataset.step)
 }
 return [initial===count20,!movie.active,[...phases]]
}
window.defense20=(reactive)=>{
 start20('defensive')
 humanActive=false
 c.hp=0;c.state='dead'
 const w=loadGuns(db,[{name:'Nanopulser',id:65,mod:[]}]).ranged[0]
 if(reactive){b.ranged=[w];arm(b,w)}else{arm(a,w);b.stunned=true}
 dice=n=>Array(n).fill(1)
 activate()
 resolveOrder(reactive?'dodge':'shot',reactive?null:b)
 return out20()
}
window.status20=(weapon)=>{
 start20('effects')
 humanActive=false
 const w=loadGuns(db,[{name:db.weapons.find(w=>w.id===weapon).name,id:weapon,mod:[]}]).ranged[0]
 arm(a,w)
 c.hp=0;c.state='dead'
 const fixed=w.direct?[]:[1,1,1].slice(0,w.b)
 dice=n=>Array.from({length:n},()=>fixed.shift()??20)
 activate()
 resolveOrder('shot',b)
 const s=out20()
 return {w:weapon,health:b.hp,max:b.max,immA:b.immA,immB:b.immB,isolated:b.isolated,stunned:b.stunned,action:s.action,saves:s.saves}
}
window.out20=()=>{
 const scenes=report?film20(report.film).scene:[]
 return {mode,orders,bank:groupBank[1],tokens:medical.tokens[0],count20,
  action:report?.action,notes:report?.notes,arrivals:report?.film.arrivals,actors:[4,9].map(id=>[troops[id].offTable,troops[id].personal]),
  rolls:report?.rolls.map(r=>[r.id,r.kind,r.direct,r.values,r.kept,r.to]),
  saves:report?.saves.map(g=>[g.id,g.stat,g.values,g.sv,g.direct]),
  scenes:scenes.filter(s=>s.groups).map(s=>[s.key,s.groups[0].kind,s.groups[0].id]),
  rows:report?.rows.map(r=>[r.v.id,r.kind,r.prey.id,r.info.c])}
}
`
const src=read('game.js').replace('const troops=[]',inject+'\nconst troops=[]').replaceAll('requestAnimationFrame(frame)','void 0')
const js=buildSync({stdin:{contents:src+'\n'+hook,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const css=['team','tactics','vertical','cyber','squads','hidden-ui','manual-aro','burst','resolution','pregame17','command-deck','airborne19'].map(n=>read(n+'.css')).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const {d}=await import('./roster-fixtures.mjs')
 const browser=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
 try{
 const page=await browser.newPage({offline:true,viewport:{width:1249,height:814}}),errors=[]
 page.on('pageerror',e=>{console.log(e.stack.slice(0,310));errors.push(e)})
 page.setDefaultTimeout(7500)
 await page.evaluate(x=>window.db=x,{...d,factions:{201:d.factions[201]}})
 await page.setContent(html)
 const state=()=>page.evaluate(()=>out20())
 const click=sel=>page.locator(sel).first().click()
 const key=s=>page.keyboard.press(s)
 const start=s=>page.evaluate(n=>start20(n),s)
 const replay=async phase=>{
  const [same,ended,keys]=await page.evaluate(()=>replay20())
  assert.ok(same&&ended&&keys.includes(phase),JSON.stringify(keys))
 }
 const snap=s=>page.screenshot({path:'v20-'+s+'.png'})
 const point=async(x,y)=>{
   const p=await page.evaluate(([x,y])=>{const {x:a,y:b}=new DOMPoint(x,y).matrixTransform(document.querySelector('#airMap').getScreenCTM());return [a,b]},[x,y])
   await page.mouse.click(...p)
 }
 for(const name of ['ally','direct','impact']){
  console.log(name)
  const {index}=await start(name)
  await key('Space');await key('f');await click('#chooseGun')
  await click('[data-gun="'+index+'"]');await key('Enter')

  const text=await page.innerText('#blastHits')
  if(name==='ally'){
   assert.equal(await page.isDisabled('#blastFire'),true,text)
   assert.match(text,/友军/);await click('#blastCancel');continue
  }
  assert.match(text,/覆盖 2 人/)
  if(name==='direct'){
   await page.fill('#blastAngle','55');assert.ok(await page.isDisabled('#blastFire'))
   await page.fill('#blastAngle','0')
  }
  await snap(name);await click('#blastFire')
  const s=await state();console.log(JSON.stringify(s))
  await replay('save')
  assert.equal(s.saves.length,2)
  assert.equal(s.scenes.filter(r=>r[0]==='save').length,2)
  if(name==='direct'){
   assert.deepEqual(s.rolls[0][3],[]);assert.equal(s.rolls[0][2],true)
   assert.ok(s.saves.every(g=>g[1]==='BTS'))
  }else assert.ok(s.saves.every(g=>g[2].length===3))
 }
 console.log('joint')
 await start('air')
 const before=await state()
 await click('.deckCard[data-slot="4"]')
 await click('[data-partner="9"]')
 await point(-4,19)
 await click('#airConfirm')
 assert.equal((await state()).count20,0)
 await point(-4,19);assert.ok(await page.isDisabled('#airConfirm'))
 await point(0,19);await snap('air');await click('#airConfirm')
 assert.equal((await state()).count20,2)
 await key('Escape');assert.equal(await page.locator('#airPanel').isVisible(),true)
 await point(7,24-.19);await click('#airConfirm')
 const s=await state();console.log(JSON.stringify(s))
 assert.equal(s.bank,before.bank-1);assert.equal(s.tokens,3)
 assert.deepEqual(s.actors,[[false,0],[false,0]])
 assert.deepEqual(s.arrivals.map(j=>j.die),[1,20])
 assert.equal(s.scenes.filter(r=>r[1]==='combatJump').length,2)
 assert.equal(s.rows.length,new Set(s.rows.map(r=>r[0])).size)
 assert.ok(s.rows.some(r=>r[1]==='shot'))
 assert.ok(s.rows.every(r=>r[1]!=='shot'||!r[3]))
 await replay('landing')
 for(const id of [175,187,72,57]){
  const s=await page.evaluate(id=>status20(id),id)
  console.log('special',s)
  if(id!==57)assert.equal(s.health,s.max)
  if(id===175)assert.ok(s.immB&&s.isolated)
  if(id===187)assert.ok(s.immA)
  if(id===72)assert.ok(s.stunned)
  if(id===57)assert.ok(s.health===0&&s.saves.length>=2)
 }
 for(const reactive of [false,true]){
  const s=await page.evaluate(reactive=>defense20(reactive),reactive)
  assert.equal(s.saves.length,0,JSON.stringify(s))
  assert.equal(s.rolls.filter(r=>r[2]).length,1)
  assert.equal(s.rolls.filter(r=>r[1]==='dodge'&&r[4].length===1).length,1)
 }
 assert.deepEqual(errors,[])
 console.log('PASS 20 · ally / direct / impact / air')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,1100));process.exitCode=1})
