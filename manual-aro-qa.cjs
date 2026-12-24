// Exercise actual controls with the real game, reaction resolver and squad
// adjudicator. The injected scripts are compiled in memory, never published.
const {chromium}=require('playwright-core')
const esbuild=require('esbuild'),fs=require('node:fs')
const read=p=>fs.readFileSync(p,'utf8')
const runtime=read('game.js').replace('let showMovies=true','let showMovies=false')
 .replaceAll('requestAnimationFrame(frame)','void 0')
const driver=read('advanced-checks.js').replace('aiStep(.084);auditLatest()','aiStep(.084);clickThrough();auditLatest()')
const setup=String.raw`
const actionButton=kind=>document.querySelector('[data-aro-kind="'+kind+'"]')
const selectAro=kind=>{
 const b=actionButton(kind);audit(b,'missing reaction',kind,$('modal').innerText)
 b.click()
}
const click=(selector)=>{
 const el=document.querySelector(selector)
 audit(el&&!el.disabled,'missing enabled control',selector,$('modal').innerText)
 el.click()
}
const rollTape=(...list)=>{
 let calls=0
 dice=n=>{calls+=n;return Array.from({length:n},()=>list.shift()??20)}
 return ()=>calls
}
function startManual(a,kind='idle',target=null,job={}){
 active=a;enemy=true;beginOrder(a,job)
 const count=records.length
 resolveOrder(kind,target,null,0,job)
 audit(pending()&&$('modal').open&&!aro.done,'manual decision missing',kind,$('notice').textContent)
 aiStep(.4)
 audit(records.length===count&&!aro.done,'AI advanced through modal')
}
function accept(){
 click('#aroCommit')
 audit(!pending()&&aro.done&&report,'missing settlement after UI confirmation')
}
window.manualFixed=()=>{
 const [u,b,c,h,f,d,k,j]=blueTeam,[p,q,r,a,,,z,,,n]=redTeam
 const line=(v,x,y=22.65,facing=0)=>{Object.assign(v,{x,y,z:0});orient(v,facing)}
 manual.reset()
 unitSetup(u,p)
 active=u;paint()
 click('#aroMode');click('[data-aro-mode="manual"]')
 audit(manual.manual,'mode switch not applied')
 line(u,-6);line(p,4,22.65,180)
 let tape=rollTape()
 startManual(p,'shot',u)
 audit(tape()===0&&!records.length&&!report,'pre-rolled before confirmation')
 selectAro('none');accept()
 audit(!report.rolls.some(x=>x.id===u.id),'pass generated reaction')
 unitSetup(k,n);line(k,-3);line(n,1,22.65,180)
 tape=rollTape(2,4,12,20)
 startManual(n,'hack',k,{program:'oblivion'})
 audit(!tape(),'hacking dice pre-rolled')
 click('[data-aro-program="oblivion"]');accept()
 audit(report.rolls.filter(x=>x.kind==='hack'&&x.opposed).length===2,'no hacking duel')
 unitSetup(u,p);line(u,-4);line(p,3,22.65,180)
 tape=rollTape(3)
 startManual(p);selectAro('dodge')
 audit(!$('aroFacing')&&!tape(),'Dodge was preselected')
 click('#aroCommit')
 audit(decisions.pending&&tape()===1&&!report,'no post-roll Dodge')
 const m=$('dodgeMap'),landing=new DOMPoint(-4,21.65).matrixTransform(m.getScreenCTM())
 m.dispatchEvent(new MouseEvent('click',{clientX:landing.x,clientY:landing.y,bubbles:true}))
 $('aroFacing').value=302
 $('aroFacing').dispatchEvent(new Event('input'))
 click('#dodgeCommit')
 audit(u.facing===-58&&Math.abs(u.y-21.65)<.08,'manual Dodge failed',u.facing,u.y)
 unitSetup(u,p);line(u,-4);line(p,3,22.65,180)
 u.suppressive=true;rollTape()
 startManual(p)
 audit(document.querySelectorAll('[data-aro-kind="shot"]').length===2,'missing suppression choices')
 click('[data-aro-kind="shot"]');accept()
 audit(report.rolls.find(r=>r.id===u.id)?.values.length===3,'suppression not B3',JSON.stringify(report.rolls))
 unitSetup(u,p);line(u,-4);line(p,3,22.65,180)
 u.suppressive=true;rollTape()
 startManual(p)
 document.querySelectorAll('[data-aro-kind="shot"]')[1].click();accept()
 audit(report.rolls.find(r=>r.id===u.id)?.values.length===1&&!u.suppressive,'normal shot did not break suppression')
 unitSetup(u,c,p);line(u,-3,20);line(c,-7,22.65,180);line(p,5,22.65,180)
 let poolCount=0
 dice=n=>Array(n).fill(++poolCount===1?1:c.ph-3)
 startManual(p,'shot',c)
 audit(!$('manualAro').querySelector('[data-aro-unit="'+c.id+'"]'),'must be outside normal reaction')
 selectAro('lookOut')
 click('[data-aro-alert="'+c.id+'"]')
 click('#aroCommit')
 const aim=$('aroFacing')
 aim.value=318;aim.dispatchEvent(new Event('input'))
 click('#dodgeCommit')
 const turn=report.rolls.find(x=>x.id===c.id)
 audit(turn?.kind==='dodge'&&turn.opposed&&turn.sv===c.ph-3,'warning duel',JSON.stringify(report.rolls))
 audit(!report.rolls.some(x=>x.id===u.id)&&c.x===-7&&c.y===22.65&&c.facing===-42,'look out displacement or extra dice',c.facing,JSON.stringify(report.rolls))
 unitSetup(h,p);line(h,-5);line(p,1,22.65,180)
 h.hidden=true;p.camo=true;rollTape()
 startManual(p)
 audit(!$('manualAro').textContent.includes(p.name)&&!actionButton('shot'),'marker leak')
 selectAro('delay');accept()
 audit(!h.hidden&&h.camo&&!report.rolls.length,'failed to exit HD preserving marker',h.hidden,h.camo)
 unitSetup(c,p);line(c,-5);line(p,1,22.65,180)
 p.camo=true;rollTape()
 startManual(p,'shot',c)
 audit(!$('manualAro').textContent.includes(p.name)&&!actionButton('shot'),'leaked revealing action')
 selectAro('delay');click('#aroCommit')
 audit(manual.pending&&actionButton('shot')&&$('manualAro').textContent.includes(p.name),'missing second window')
 selectAro('shot');accept()
 audit(!p.camo&&report.rolls.some(x=>x.id===c.id&&x.kind==='shot'&&x.opposed),'delayed countershot failed')
 unitSetup(c,p);line(c,-5);line(p,1,22.65,180)
 rollTape()
 startManual(p)
 click('#aroAutoRound')
 audit(!manual.pending&&!manual.manual&&aro.done,'round automation')
 round++
 audit(manual.manual,'manual mode failed to resume')
 // Real Duo against Duo with four independent lines of fire.
 fresh(197);manual.setMode('manual')
 for(const v of troops)if(![u,f,p,a].includes(v)){v.hp=0;v.state='dead'}
 line(u,-6,22.8);line(f,-6,21.1);line(p,2,22.8,180);line(a,2,21.1,180)
 rollTape()
 startManual(p)
 audit(document.querySelectorAll('[data-aro-unit]').length===2,'multiple blue AROs not exposed')
 audit(document.querySelectorAll('[data-aro-prey]').length===2,'red fireteam follower not selectable')
 click('[data-aro-prey="1"]');selectAro('shot')
 click('#aroNext');selectAro('dodge')
 click('#aroCommit')
 audit($('ftResponse')&&pending()&&!aro.done,'lost split Fireteam decision')
 click('#ftAuto')
 audit(aro.done&&!pending()&&report.rolls.some(x=>x.id===u.id&&x.to===a.id&&x.kind==='shot'),'chosen follower lost')
 audit(report.rolls.some(x=>x.id===f.id&&x.kind==='dodge'),'teammate Dodge lost')
 return 'pass / hack vs hack / Dodge placement & facing / suppression B3+B1 / Look Out duel / camo delay and reveal / HD to marker / mixed team and follower targeting'
}
window.manualCapture=()=>{
 manual.setMode('manual')
 fresh(30137)
 const hacker=blueTeam[6],p=redTeam[0]
 Object.assign(hacker,{x:-1.5,y:3.5,z:0})
 Object.assign(blueTeam[2],{x:1.4,y:6.5,z:0})
 Object.assign(p,{x:.15,y:-5,z:0})
 for(const u of [hacker,blueTeam[2],p])audit(can(u,u),'capture setup unsupported',u.name)
 active=p;enemy=true;beginOrder(p)
 p.y=-1.85;aro.scan()
 resolveOrder('shot',hacker,aro.path.at(-1))
 audit(pending(),'capture missing ARO')
 click('[data-aro-unit="'+hacker.id+'"]')
 selectAro('shot')
 click('#aroZoom')
 audit(!$('aroIntercept'),'shot selected before declaration')
 paint()
 for(let i=0;i<4;i++)frame(40*i)
}
let clicks
function clickThrough(){
 if(!pending())return
 clicks.stops++
 const start=records.length
 for(let i=0;i<32&&pending();i++){
  if($('modal').open&&$('interceptPanel')){click('#interceptCommit');continue}
  if($('modal').open&&$('dodgePanel')){click('#dodgeSuggest');click('#dodgeCommit');continue}
  if($('ftResponse')){clicks.ties++;click('#ftAuto');continue}
  audit($('manualAro'),'unexpected pause',$('modal').innerText)
  const ids=[...document.querySelectorAll('[data-aro-unit]')].map(b=>b.dataset.aroUnit)
  if(ids.length>1)clicks.many++
  for(const id of ids){
   click('[data-aro-unit="'+id+'"]')
   const targets=[...document.querySelectorAll('[data-aro-prey]')]
   if(targets.length>1&&clicks.rows%2===0){targets.at(-1).click();clicks.other++}
   const kinds=['delay','hack','cc','shot','dodge','discover','reset','smoke','none']
   const action=clicks.rows%7===4&&actionButton('dodge')?'dodge':kinds.find(k=>actionButton(k))
   selectAro(action);clicks.rows++

  }
  click('#aroCommit')
 }
 audit(!pending()&&(records.length===start+1||records.length===start&&ai&&aro.firstDone&&!aro.done),'manual resolution stalled or doubled',start,records.length,$('modal').innerText)
}
window.manualMatch=(seed)=>{
 clicks={stops:0,rows:0,many:0,ties:0,other:0}
 manual.setMode('manual')
 const r=window.full(seed)
 audit(clicks.stops>0&&!pending(),'no manual decisions')
 return {seed,rounds:r.rounds,orders:r.orders,...clicks}
}
`
const js=esbuild.buildSync({stdin:{contents:runtime+'\n'+driver+'\n'+setup,resolveDir:process.cwd()},write:false,bundle:true}).outputFiles[0].text
const css=fs.readdirSync('.').filter(f=>f.endsWith('.css')).map(read).join('\n')
const html=read('shell.html').replace('</style>',()=>css+'</style>').replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:800}})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  await page.goto('about:blank#standard')
  await page.setContent(html,{waitUntil:'domcontentloaded'})
  if(process.argv.includes('--capture')){
   await page.evaluate(()=>window.manualCapture())
   await page.screenshot({path:'v14-aro.png'})
   console.log('Captured v14-aro.png')
   if(process.argv.includes('--capture-only'))return
   await page.evaluate(()=>document.getElementById('aroAutoOrder').click())
  }
  console.log(await page.evaluate(()=>manualFixed()))
  for(const seed of [30137,82131])console.log(await page.evaluate(s=>manualMatch(s),seed))
  if(errors.length)throw Error(errors.join(', '))
 }finally{await browser.close();esbuild.stop()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
