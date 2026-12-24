// Real WebGL portrait stage, order resolver and movie player. Only the test
// bundle supplies known rolls. Capture both sides and inspect canvas text.
const {chromium}=require('playwright-core'),{buildSync}=require('esbuild'),fs=require('node:fs')
const read=n=>fs.readFileSync(n,'utf8')
const source=read('game.js').replaceAll('requestAnimationFrame(frame)','void 0')
const checks=String.raw`
import {describeDice,revealLight} from './roll-light.js'
import {diceView} from './dice-view.js'
const ink=[],writer=CanvasRenderingContext2D.prototype.fillText
CanvasRenderingContext2D.prototype.fillText=function(str,...a){
 if(this.canvas.id==='tray')ink.push(str)
 return writer.call(this,str,...a)
}
const startColorTest=({red,defense,guard,activeFaces})=>{
 const b=blueTeam[0],r=redTeam[0],actor=red?r:b,target=red?b:r
 unitSetup(b,r)
 for(const u of [b,r]){
  Object.assign(u,{x:u.side?5:-6,y:22.65,z:0})
  orient(u,u.side?180:0)
 }
 active=actor;enemy=red;manual.setMode('auto');showMovies=false;humanActive=false
 beginOrder(actor)
 let i=0
 const fixed=[activeFaces,[defense],guard?[1,4,3,5,2]:[2,19,4,18,3]]
 dice=n=>{
  if(!n)return []
  const pool=fixed[i++]
  audit(pool&&pool.length>=n,'unexpected roll',n,i)
  return pool.slice(0,n)
 }
 resolveOrder('shot',target)
 const f=report.film,steps=auditFilm(f).scene.filter(s=>s.groups)
 const saved=JSON.stringify(f)
 dice=()=>{throw Error('a movie rolled dice')}
 const roll=steps[0],save=steps[1],sg=roll.groups.find(b=>b.id===actor.id)
 audit(roll.opp&&roll.reveal===2.48&&roll.length===4.84,'duel timing')
 audit(roll.sounds.length===6&&roll.sounds[3].at===1.55,'audio timing')
 const plain=JSON.stringify(roll)
 const hidden=revealLight(roll,-.01)
 audit(hidden===null,'early tint')
 const surf=document.createElement('canvas')
 surf.style.cssText='position:absolute;width:640px;height:360px;left:-2000px'
 document.body.append(surf)
 const view=diceView(surf)
 // The same visible numbers with a different comparison outcome must look
 // byte-identical until the shared reveal, including at the first landing.
 for(const t of [1.16,1.45,2.47]){
  view.render(roll,t)
  const before=surf.toDataURL()
  view.render({...roll,groups:roll.groups.map(o=>({...o,kept:o.kept.length?[]:o.values}))},t)
  audit(before===surf.toDataURL(),'hint before reveal',t)
 }
 surf.remove()
 playOrder(f,true);$('stepFilm').click()
 window.checkLight=(index,age)=>{
  if(index)$('stepFilm').click()
  const s=steps[index]
  ink.length=0;movie.tick(s.reveal+age);movie.render(renderer)
  const info=revealLight(s,age)
  const texts=[...ink]
  const raw=$('tray').toDataURL()
  movie.tick(0);movie.render(renderer)
  audit($('tray').toDataURL()===raw,'non-repeatable frame')
  audit(JSON.stringify(f)===saved&&JSON.stringify(roll)===plain,'changed film')
  audit(texts.includes(info.title)&&!texts.some(t=>/NaN|undefined/.test(t)),'missing decision',info.title)
  const marks=s.groups.flatMap(describeDice)
  for(const m of marks)audit(texts.includes(m),'missing label',m)
  audit(info.side===(index?target.side:actor.side),'wrong side')
  if(index){
    audit(s.reveal===1.61&&s.sounds.length===3,'save timing')
    audit(texts.includes('暴击追加 1 枚过保骰')===!red,'unexpected critical save label')
    audit(info.tone.icon===(guard?'guard':'break'),'wrong save lights')
    audit(guard?marks.every(m=>m==='挡下'):marks.includes('挡下')&&marks.includes('未过'),'incorrect saves')
  }
  return [info.title,info.side,marks,texts.at(-1)]
 }
 window.closeLight=()=>{$('skipFilm').click()}
 if(!red)audit(describeDice(sg).join()==='暴击,命中,抵消,失败','mixed faces',sg.sv,describeDice(sg))
 audit(save?.groups[0].values.length===3,'expect two hits, three save dice',sg.sv,save?.groups[0].values)
}
window.startColorTest=startColorTest
`
const js=buildSync({stdin:{contents:source+'\n'+read('advanced-checks.js')+'\n'+checks,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const css=['team','tactics','vertical','cyber','squads','hidden-ui','manual-aro','burst','resolution','pregame17'].map(n=>read(n+'.css')).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const errors=[],page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent(html)
  const snap=async k=>{if(process.argv.includes('--shots'))await page.screenshot({path:'v172-'+k+'.png'})}
  for(const red of [false,true]){
   const opts={red,defense:5,guard:red,activeFaces:red?[8,12,6,19]:[13,8,3,19]}
   await page.evaluate(o=>startColorTest(o),opts)
   console.log('face',await page.evaluate(()=>checkLight(0,.32)))
   await snap(red?'win':'crit')
   console.log('save',await page.evaluate(()=>checkLight(1,.29)))
   await snap(red?'guard':'wound')
   await page.evaluate(()=>closeLight())
  }
  await page.setViewportSize({width:812,height:375})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>startColorTest({red:false,defense:5,guard:true,activeFaces:[13,8,3,19]}))
  console.log('compact',await page.evaluate(()=>checkLight(0,.65)))
  await snap('compact')
  await page.evaluate(()=>closeLight())
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>startColorTest({red:false,defense:5,guard:false,activeFaces:[13,8,3,19]}))
  console.log('narrow',await page.evaluate(()=>checkLight(0,.51)))
  await snap('narrow')
  await page.evaluate(()=>closeLight())
  if(errors.length)throw Error(errors.join(' / '))
  console.log('PASS die marks, side ownership, no hints, deterministic playback, mixed saves, reduced motion, unchanged timing')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,820));process.exitCode=1})
