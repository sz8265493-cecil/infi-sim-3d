// Play the actual manual & automatic ARO pipelines against catalog profiles.
// The test harness lives outside the release entry and never overrides game RNG.
const fs=require('node:fs'),{buildSync}=require('esbuild'),{chromium}=require('playwright-core')
const read=n=>fs.readFileSync(n,'utf8')
const setup=`
import {installMatch,stageArmy} from './operation.js'
import {readArmy} from './army17.js'
const trial=stageArmy(readArmy(window.lens.code,window.lens.db),walls,()=>[1,20])
trial.roll();trial.keep('initiative');trial.begin({first:0,deploy:1,side:'south'})
for(let i=0;i<4;i++)trial.commit()
installMatch(trial)
`
const source=read('game.js').replace('const troops=[]',setup+'\nconst troops=[]').replaceAll('requestAnimationFrame(frame)','void 0')
const checks=`
import {storyboard as auditFilm} from './cinema.js'
const audit=(ok,...data)=>{if(!ok)throw Error(data.join(' '))}
const actor0=troops.find(u=>u.side)
const initial=troops.map(u=>({...u}))
const putLensUnit=(u,x,y=22.65)=>{Object.assign(u,{x,y,z:0});orient(u,u.side?180:0)}
let sig,frozen,rolled,countRolls,lensCam
window.testLens=({slot,reaction,expected})=>{
 $('modal').close();squads.reset();active=null;enemy=false;mode='map';report=null;end='';records=[];showMovies=false;humanActive=false
 const blue=blueTeam[slot],red=actor0
 for(const [i,u] of troops.entries()){
  Object.assign(u,initial[i]);field.show(u)
  if(u!==blue&&u!==red){u.state='dead';u.hp=0}
 }
 putLensUnit(blue,-5,22.35);putLensUnit(red,6,22.35)
 active= reaction?red:blue
 enemy=reaction
 manual.setMode(reaction?'manual':'auto')
 countRolls=0;dice=k=>{countRolls+=k;return Array(k).fill(20)}
 beginOrder(active)
 if(reaction){
  red.x=4;aro.scan();firstWindow()
  const fire=document.querySelector('[data-aro-kind=shot]')
  audit(fire,'no reactive shot',blue.name)
  fire.click();$('aroCommit').click()
  audit(aro.firstDone&&!decisions.pending&&!countRolls,'premature roll')
  aro.seal();red.x=2;aro.scan();resolveOrder('idle')
  const slider=$('aroIntercept');audit(slider,'no intercept')
  slider.value=slider.max;slider.dispatchEvent(new Event('input'))
  $('interceptCommit').click()
 }else resolveOrder('shot',red,aro.path[0])
 audit(report?.film,'missing film',blue.name)
 const row=report.rolls.find(r=>r.id===blue.id)
 audit(row?.values.length===(reaction?expected:blue.primary.b),'burst',JSON.stringify(row),blue.name,blue.primary.b)
 frozen=report.film
 const s=blue.s
 audit(frozen.before[blue.id].s===s&&frozen.after[blue.id].s===s,'wrong film silhouette')
 const tape=auditFilm(frozen),step=tape.scene.find(t=>t.key===(reaction?'reaction':'action')&&t.r?.id===blue.id)
 audit(step?.event.from.s===s&&step.event.to.s===red.s,'event silhouettes',step?.event.from.s,step?.event.to.s)
 if(reaction)audit(step.event.to.x===2,'wrong intercept',step.event.to.x)
 if(!reaction){
  const counter=tape.scene.find(t=>t.key==='reaction'&&t.r?.kind==='shot')
  if(counter)audit(counter.event.to.s===s,'AI shot using wrong size')
 }
 const socket=blue.body.userData.muzzles
 if(s!==5)audit(socket?.length,'missing muzzle',blue.name)
 sig=JSON.stringify(frozen);rolled=countRolls
 playOrder(frozen,true);movie.tick(step.start+.34);movie.render(renderer)
 lensCam=cam.position.clone()
 audit(cam.getWorldDirection(V()).y>0,'not an upward view')
 audit(frozen.before[blue.id].faction===battle.list.name,'wrong army')
 if(s>=3&&s<=6){const actor=step.event.from,dst=step.event.to;audit((lensCam.x-actor.x)*(dst.x-actor.x)+(lensCam.z-actor.y)*(dst.y-actor.y)>0,'rear view instead of a face')}
 audit(step.event.count===row.values.length,'incorrect visual burst')
 return {name:blue.name,s,B:row.values.length,angle:$('movie').dataset.angle,eye:lensCam.toArray(),pitch:cam.getWorldDirection(V()).y,barrel:socket?.[0]}
}
window.testNext=()=>{
 const el=$('angleFilm')
 audit(!el.hidden&&!el.disabled,'camera control disabled')
 $('pauseFilm').click()
 const t=$('movie').dataset.local
 el.click();movie.tick(.24);movie.render(renderer)
 audit($('movie').dataset.local===t,'advanced while paused')
 $('pauseFilm').click()
 audit(cam.position.distanceTo(lensCam)>.2,'same camera')
 audit(sig===JSON.stringify(frozen)&&rolled===countRolls,'altered results')
 return $('movie').dataset.angle
}
window.testDice=()=>{
 $('stepFilm').click();movie.tick(.65);movie.render(renderer)
 audit($('angleFilm').hidden&&sig===JSON.stringify(frozen)&&rolled===countRolls,'dice changed')
}
window.testDone=()=>{$('skipFilm').click();audit(!movie.active,'not restored')}
`
const js=buildSync({stdin:{contents:source+'\n'+checks,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const css=['team','tactics','vertical','cyber','squads','hidden-ui','manual-aro','burst','resolution','pregame17'].map(n=>read(n+'.css')).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const {d}=await import('./roster-fixtures.mjs'),{examples}=await import('./army17.js')
 const face=process.argv.includes('--faces')
 let code=examples.find(e=>e.id==='mech').code
 if(face){
  const {decodeArmyCode,encodeArmyCode}=await import('./faq-sim/army-code.js')
  const list=decodeArmyCode(examples.find(e=>e.id==='igl').code)
  list.groups[0].members[4]={unitId:1495,groupId:1,optionId:1}
  list.groups[0].members=[list.groups[0].members[0],list.groups[0].members[4],...list.groups[1].members.slice(2,4)]
  list.groups.length=1
  code=encodeArmyCode(list)
 }
 const db={...d,factions:{101:d.factions[101],201:d.factions[201]}}
 console.log(code)
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>{console.log(String(e.stack).slice(0,400));errors.push(e)})
 await p.evaluate(data=>window.lens=data,{code,db})
 await p.setContent(html)
 const snap=async name=>p.screenshot({path:'v19-'+name+'.png'})
 for(const reaction of [true,false])for(const [slot,expected,type] of face?[[1,1,'s6'],[3,1,'s5']]:[[3,1,'s7'],[1,4,'s3'],[2,1,'s4'],[4,1,'pathfinder']]){
  const r=await p.evaluate(o=>testLens(o),{slot,reaction,expected})
  console.log(reaction?'ARO':'active',JSON.stringify(r))
  if(reaction&&(face||slot<4))await snap(type)
  const next=await p.evaluate(()=>testNext())
  console.log('switch',next)
  if(reaction&&slot===3)await snap(type+'-alt')
  await p.evaluate(()=>testDice())
  if(reaction&&(face||slot<4))await snap(type+'-dice')
  await p.evaluate(()=>testDone())
 }
 if(errors.length)throw errors[0]
 }finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,900));process.exitCode=1})
