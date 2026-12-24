// Only the test build sees the scripted dice. Playback must never touch RNG.
const {chromium}=require('playwright-core'),fs=require('node:fs'),esbuild=require('esbuild')
const read=n=>fs.readFileSync(n,'utf8')
const game=read('game.js').replace('let showMovies=true','let showMovies=false')
 .replaceAll('requestAnimationFrame(frame)','void 0').replaceAll('renderer.render(scene,cam)','void 0')
const suite=String.raw`
import {storyboard} from './cinema.js'
import {shotSD} from './combat.js'
const [leader,scout,grunt]=blueTeam,[defender,other,marker]=redTeam
const spot=(u,x,y=22,f=u.side?180:0)=>{Object.assign(u,{x,y,z:0});orient(u,f)}
function board(u=leader){
 unitSetup(u,defender,other)
 spot(u,-8);spot(defender,6,21);spot(other,5,23);active=u
 orders=10
}
function verify(f){
 const initial=JSON.stringify([f,snapshot(),orders])
 const old=dice
 dice=()=>{throw Error('replay reroll')}
 for(let j=0;j<2;j++){
  playOrder(f,true);let steps=0
  while(movie.active&&steps++<1000){
   movie.tick(.16)
   audit(!/undefined|NaN|null/.test($('movie').innerText),'invalid movie',f.action)
  }
  audit(steps<1000&&JSON.stringify([f,snapshot(),orders])===initial,'drift')
 }
 dice=old
}
window.openSplit=()=>{
 board()
 activate();aim(defender);allocateFire()
 audit($('burstPanel')&&document.querySelectorAll('.burstRow').length===2,'missing split form',aro.lanes().length)
}
window.checkSplit=()=>{
 let total=0,opposed=0
 for(const u of blueTeam)for(let count=1;count<WEAPONS[u.key].b;count++){
  board(u)
  const b=WEAPONS[u.key].b,sd=shotSD(u)
  activate()
  const p=aro.path[0],valid=[{target:defender,count,sd:0},{target:other,count:b-count,sd}]
  dice=()=>{throw Error('invalid order rolled dice')}
  for(const parts of [[],[valid[0]],[valid[0],{...valid[1],target:defender}],[valid[0],{...valid[1],sd:sd+1}],[valid[0],{...valid[1],count:1.5}]]){
   audit(!aro.settle('shot',defender,p,0,{bursts:parts})&&!aro.done,'invalid split accepted')
  }
  audit(!aro.settle('shot',defender,{...p},0,{bursts:valid}),'different muzzle allowed')
  let n=0;dice=size=>Array(size).fill(n++<2?6:20)
  resolveOrder('shot',defender,p,0,{bursts:valid})
  const f=report.film,shots=f.rolls.filter(t=>t.id===u.id)
  audit(shots.length===2&&shots[0].values.length===count&&shots[1].values.length===b-count,'wrong B')
  audit(shots[0].discarded.length===0&&shots[1].discarded.length===sd,'wrong SD')
  audit(f.rolls.filter(t=>t.id!==u.id).length===2,'wrong ARO count')
  audit(f.saves.filter(t=>t.from===u.id).length===2,'wrong save targets',u.name,JSON.stringify(f.rolls))
  const linked=storyboard(f).scene.filter(s=>s.groups)
  audit(linked.map(s=>s.key).join('/')==='roll/save/roll/save','all saves were deferred')
  for(const i of [0,2]){
   const s=linked[i],next=linked[i+1],g=next.groups[0]
   audit(s.impact.kind==='defeat'&&s.impact.side===g.side&&next.impact.kind==='wound','wrong loser')
   audit(g.id===shots[i/2].to&&g.side===defender.side&&next.exchange===s.exchange,'save on wrong side')
  }
  const reels=linked.filter(s=>s.opp)
  audit(reels.length===2&&reels.every(s=>s.groups.find(g=>g.active).to===s.groups.find(g=>!g.active).id),'cross-wired reels')
  audit(storyboard(f).scene.filter(s=>s.key==='save').every(s=>s.hits===shots.find(r=>r.to===s.groups[0].id).kept.length),'incorrect hits')
  if(total<2)verify(f)
  total++;opposed+=reels.length
 }
 // Four independent targets, one origin. Include a facing change and a
 // second pass for three pools. The +1 SD belongs to the last pool alone.
 for(const n of [3,4]){
  const rivals=blueTeam.slice(0,n)
  unitSetup(defender,...rivals)
  active=defender;enemy=true
  spot(defender,-8,21.8,0)
  rivals.forEach((v,i)=>spot(v,4,20+i*1.12,180))
  beginOrder(defender)
  defender.ftLevel=2
  const bursts=rivals.map((target,i)=>({target,count:i===0?5-n:1,sd:+(i===n-1)}))
  let call=0;dice=k=>Array(k).fill(++call<=n?5:20)
  resolveOrder('shot',rivals[0],null,0,{bursts})
  audit(report,'no resolution',n,shotChoices(defender,aro.path[0]).length)
  const shots=report.rolls.filter(r=>r.id===defender.id)
  audit(shots.length===n&&shots.every((r,i)=>r.to===rivals[i].id&&r.discarded.length===bursts[i].sd),'SD duplicated',n,JSON.stringify(shots))
  verify(report.film)
 }
 // The first victim wins, the other loses. No successful die carries across.
 board();activate();let n=0
 dice=size=>Array(size).fill([4,7,9,20,20,20][n++]||20)
 resolveOrder('shot',defender,null,0,{bursts:[{target:defender,count:2},{target:other,count:2,sd:shotSD(leader)}]})
 const [a,b]=report.rolls
 audit(!a.kept.length&&b.kept.length===2,'shared contest',JSON.stringify(report.rolls))
 verify(report.film)
 for(const die of [20,1]){
  unitSetup(leader,marker,defender);active=leader;spot(leader,-8);spot(marker,-2,22.65);spot(defender,4,21)
  field.enter(marker);marker.holdAmbush=true
  const job=field.combos(leader,marker).find(j=>j.target===marker)
  let i=0
  dice=n=>Array(n).fill(i++===0?die:20)
  perform({...job,bursts:[{target:marker,count:1},{target:defender,count:3,sd:shotSD(leader)}]})
  const f=report.film,shots=f.rolls.filter(t=>t.id===leader.id&&!t.precheck)
  audit(shots.length===(die===20?1:2)&&shots.some(t=>t.to===defender.id&&t.values.length===3),'partial discover',JSON.stringify(f.discovery))
  verify(f)
 }
 // Confirm that an ordinary order cancels a previously set SF state.
 board();dice=n=>Array(n).fill(20);perform({kind:'suppressive'})
 audit(leader.suppressive,'suppression did not activate')
 enemy=true;mode='map';active=defender;beginOrder(defender)
 resolveOrder('shot',leader)
 const counter=report.rolls.find(r=>r.id===leader.id)
 audit(counter?.sf&&counter.values.length===3&&report.rolls[0].sv===calc(defender,leader).sv-3,'SF profile',JSON.stringify(report.rolls))
 verify(report.film);enemy=false;mode='map';active=leader;activate();audit(!leader.suppressive,'suppression lingered')
 board();dice=n=>Array(n).fill(20);perform({kind:'cautious'});next()
 audit(report.actionKey==='cautious'&&report.rolls.length>0,'unsafe cautious bypass')
 // Deliberate shot into a melee. Only failed (not cancelled) kept dice stray.
 unitSetup(leader,defender,grunt);active=leader
 spot(leader,-8);spot(defender,4);spot(grunt,4,22+2*R)
 activate();aim(defender)
 audit(preview?.info?.risk?.mod===-6,'wrong friendly-fire risk')
 dice=()=>{throw Error('rolled before accepting risk')}
 shoot();audit($('frayGo')&&!report,'risk consent')
 dice=n=>Array(n).fill(20);$('frayGo').click()
 audit(report.film.saves.some(s=>s.friendly&&s.id===grunt.id&&s.values.length===4),'wrong friendly saves')
 verify(report.film)
 // Coup de grace uses no attack or save die. Keep one distant opponent alive.
 unitSetup(leader,defender,other);active=leader;spot(leader,-8);spot(defender,-6);spot(other,19,22,0)
 Object.assign(defender,{hp:0,state:'unconscious'})
 const coup=finishPlan(context,aro,active,active.move)
 audit(coup?.target===defender,'missing coup')
 perform(coup)
 audit(defender.state==='dead'&&!report.rolls.some(r=>r.id===leader.id)&&!report.saves.length,'coup rolled')
 verify(report.film)
 // NWI still fights back.
 unitSetup(leader,defender);spot(leader,-8);spot(defender,-6)
 Object.assign(defender,{hp:0,state:'nwi'})
 audit(!finishPlan(context,aro,leader,leader.move),'NWI treated as unconscious')
 // Red E/M CCW, one failed save on a heavy trooper with two VITA.
 const crusader=redTeam[8]
 unitSetup(leader,crusader);spot(crusader,-6);spot(leader,-6-2*R)
 active=crusader;enemy=true;beginOrder(active)
 let tape=[12,2,1,20]
 dice=n=>Array.from({length:n},()=>tape.shift()??1)
 resolveOrder('cc',leader)
 audit(leader.isolated&&leader.immB&&leader.hp===1,'missing E/M',JSON.stringify(report.saves))
 verify(report.film)
 return {total,opposed,additional:[3,4],combos:2,suppression:true,cautious:true,friendlyFire:true,coup:true,em:true}
}
window.checkHeld=()=>{
 audit(plan?.bursts?.length===2&&!report,'no held targets')
 dice=n=>Array(n).fill(20)
 const p=plan.p
 walkActive(0,1,.12);next()
 audit(aro.firstDone&&!aro.done&&!report&&$('firstAro')&&$('modal').open,'missing ARO before firing')
 $('declareSkill').click()
 audit(report.rolls.filter(r=>r.id===leader.id&&r.kind==='shot').every(t=>t.origin.d===p.d)&&report.film.path.at(-1).d>p.d,'bad pending fire point')
 verify(report.film)
}
`
const js=esbuild.buildSync({stdin:{contents:game+'\n'+read('advanced-checks.js')+'\n'+suite,resolveDir:process.cwd()},write:false,bundle:true}).outputFiles[0].text
const css=['team','vertical','cyber','squads','tactics','burst','manual-aro'].map(s=>read(s+'.css')).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await b.newPage({offline:true,viewport:{width:1350,height:800}})
  p.on('pageerror',e=>console.error(e.stack))
  await p.goto('about:blank#advanced')
  await p.setContent(html)
  console.log(await p.evaluate(()=>window.checkSplit()))
  await p.evaluate(()=>window.openSplit())
  for(const cmd of ['0-count-dec','0-count-dec','1-count-inc','1-count-inc']){
   await p.click('[data-op="'+cmd+'"]')
   if(cmd==='0-count-dec'&&await p.isEnabled('#burstConfirm'))throw Error('partial Burst was allowed')
  }
  if(process.argv.includes('--shots'))await p.locator('#modal').screenshot({path:'v14-burst.png'})
  await p.click('#burstHold')
  await p.evaluate(()=>window.checkHeld())
  console.log('PASS: B allocation, SD, independent saves, cancellation, frozen playback, hold-and-move')
 }finally{await b.close();esbuild.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
