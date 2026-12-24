// Integration scenarios use real declaration dialogs, movement and film.
// The controlled dice stream is confined to this private test build.
const fs=require('node:fs'),{buildSync}=require('esbuild'),{chromium}=require('playwright-core')
const read=p=>fs.readFileSync(p,'utf8')
const source=read('game.js').replaceAll('requestAnimationFrame(frame)','void 0')
const suite=String.raw`
import {storyboard} from './cinema.js'
const [u,b]=blueTeam,[p,q,r]=redTeam
const spot=(t,x,y=22.65,f=t.side?180:0)=>{Object.assign(t,{x,y,z:0});orient(t,f)}
let count=0
function setupOrder(...units){
 unitSetup(...units)
 manual.setMode('manual');showMovies=false;count=0
 dice=n=>{count+=n;return Array(n).fill(20)}
}
function waitResponse(){
 for(let i=0;!pending()&&i<120&&ai;i++){
   clock+=.084;aiStep(.084)
 }
}
function pick(kind){
 const el=document.querySelector('[data-aro-kind="'+kind+'"]')
 audit(el,'missing option',kind,$('modal').innerText)
 el.click();$('aroCommit').click()
}
const windowIs=(name)=>pending()&&$('modal').open&&$('manualAro').dataset.window===name
window.doubleMove=()=>{
 setupOrder(u,b,r);spot(u,1);spot(b,-2);spot(r,12)
 field.zones.push({id:88,kind:'smoke',x:4.5,y:22.65,z:0,r:2.34})
 active=r;enemy=true;ai={u:r,path:[{x:3,y:22.65}],travel:0}
 beginOrder(r);waitResponse()
 audit(windowIs('first')&&Math.abs(r.x-8)<.001,'not paused at first boundary',r.x,$('modal').innerText)
 audit(!count&&!report&&aro.split===null&&!swift,'pre-rolled or moved')
 audit(document.querySelectorAll('[data-aro-unit]').length===1&&document.querySelector('[data-aro-unit="'+u.id+'"]'),'early prompt')
 aiStep(2);audit(Math.abs(r.x-8)<.001&&!count,'advanced while waiting')
}
window.completeDouble=pass=>{
 pick(pass?'none':'dodge')
 audit(!count&&!report&&aro.firstDone&&aro.split===null,'first resolved too early')
 waitResponse()
 audit(windowIs('second')&&Math.abs(r.x-4)<.001&&aro.split===4,'wrong second point',r.x,aro.split,$('modal').innerText)
 audit(document.querySelectorAll('[data-aro-unit]').length===1&&document.querySelector('[data-aro-unit="'+b.id+'"]'),'repeat invitation or missing new observer')
 audit(!count&&!report,'rolled before second confirmation')
 pick('dodge')
 audit(records.length===1&&aro.done&&!pending()&&report.rolls.length===(pass?1:2),'double move settled incorrectly')
 audit(report.rolls.every(g=>g.kind==='dodge')&&report.rolls.some(g=>g.id===b.id)&&count===(pass?1:2),'extra dice')
}
window.checkMarker=()=>{
 for(const choice of ['none','delay','discover']){
   setupOrder(u,p);spot(u,-6);spot(p,4);p.camo=true
   active=p;enemy=true;beginOrder(p);p.x=3;aro.scan()
   resolveOrder('shot',u)
   audit(windowIs('first')&&!$('manualAro').innerText.includes(p.name)&&!count,'marker leaked')
   pick(choice)
   if(choice==='delay'){
    audit(windowIs('second')&&!count&&$('manualAro').innerText.includes(p.name),'missing delayed reaction')
    pick('shot')
    audit(decisions.pending&&$('aroIntercept')&&!count,'late shot skipped or pre-rolled')
    $('interceptCommit').click()
   }
   audit(!pending()&&report&&records.length===1&&report.rolls.filter(g=>g.id===u.id).length===Number(choice==='delay'),'invalid delayed resolution')
 }
}
window.solo=()=>{
 setupOrder(u,p);spot(u,-6);spot(p,3);enemy=false;active=u
 activate();const n=orders;walkActive(0,1,.3)
 const d=moved;endMove()
 audit(!count&&aro.firstDone&&!report&&left===0&&$('reactions').dataset.stage==='declared','missing enemy ARO')
 const who=aro.declarations().map(r=>r.v.id+':'+r.kind).join()
 walkActive(0,1,1);audit(d===moved,'held key crossed boundary')
 sprint();audit(Math.abs(aro.split-d)<.00001&&Math.abs(left-u.second)<.001,'wrong MOV allowance',d,left)
 walkActive(0,1,.2);next()
 audit(orders===n&&report&&records.length===1&&report.rows.map(r=>r.v.id+':'+r.kind).join()===who,'order or lock changed')
 setupOrder(u,p);spot(u,-6);spot(p,3);active=u;activate()
 walkActive(0,1,.1);aim(p);shoot()
 audit($('firstAro')&&$('modal').open&&!count&&!report,'first ARO review missing')
 $('changeSkill').click();evade()
 audit(report.film.action==='dodge'&&!report.rolls.some(g=>g.id===u.id&&g.kind==='shot'),'reselection failed')
}
window.showCase=(red,blocks)=>{
 const actor=red?p:u,target=red?u:p
 setupOrder(u,p);spot(u,-6);spot(p,5);active=actor;enemy=red;manual.setMode('auto')
 beginOrder(actor)
 let i=0;dice=n=>{count+=n;return Array(n).fill(++i===1?5:i===2||!blocks?20:1)}
 resolveOrder('shot',target)
 const f=report.film
 const film=storyboard(f).scene.filter(s=>s.groups)
 audit(film.map(s=>s.key).join()==='roll,save'&&film[0].impact?.side===target.side,'bad duel')
 audit(film[1].impact.side===target.side&&film[1].impact.kind===(blocks?'guard':'wound'),'wrong save feedback')
 const total=count
 playOrder(f,true);$('stepFilm').click()
 const check=(n,kind)=>{
  movie.tick(film[n].reveal+.22)
  movie.render(renderer)
  const el=$('movie')
  audit(el.dataset.impact===kind&&Number(el.dataset.affected)===target.side&&count===total,'impact or replay drift',el.dataset.feedback)
  return el.dataset.feedback
 }
 window.showSave=()=>{$('stepFilm').click();return check(1,blocks?'guard':'wound')}
 return check(0,'defeat')
}
`
const js=buildSync({stdin:{contents:source+'\n'+read('advanced-checks.js')+'\n'+suite,resolveDir:process.cwd()},write:false,bundle:true}).outputFiles[0].text
const css=fs.readdirSync('.').filter(f=>f.endsWith('.css')).map(read).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.setContent(html)
  const snap=async key=>{if(process.argv.includes('--shots'))await p.screenshot({path:require('node:os').tmpdir()+'/infi15-'+key+'.png'})}
  for(const pass of [true,false]){
   await p.evaluate(()=>doubleMove());if(pass)await snap('first')
   await p.evaluate(v=>completeDouble(v),pass)
  }
  await p.evaluate(()=>checkMarker());await p.evaluate(()=>solo())
  console.log('PASS first Move, no rolls, pass, blind Dodge, new observer, delay, reveal, reselect, MOV and Order budget')
  for(const red of [false,true])for(const guard of [false,true]){
   const loss=await p.evaluate(([a,b])=>showCase(a,b),[red,guard])
   if(!guard)await snap('defeat'+Number(red))
   const msg=await p.evaluate(()=>showSave())
   await snap((guard?'guard':'wound')+Number(red))
   await p.evaluate(()=>document.getElementById('skipFilm').click())
   console.log(red?'blue target':'red target',loss,msg)
  }
  if(errors.length)throw Error(errors.join(' / '))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

