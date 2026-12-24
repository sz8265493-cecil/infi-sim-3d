const fs=require('node:fs'),{buildSync}=require('esbuild'),{chromium}=require('playwright-core')
const read=n=>fs.readFileSync(n,'utf8')
const code=read('game.js').replaceAll('requestAnimationFrame(frame)','void 0')
const checks=String.raw`
const [leader,bandit,grunt,,mate]=blueTeam,[knight,guard]=redTeam
const place=(u,x,y=22.65,f=u.side?180:0)=>{Object.assign(u,{x,y,z:0});orient(u,f)}
window.teamCheck=()=>{
 fresh(22)
 const first=squads.find(leader)
 audit(first&&first===squads.find(mate),'missing team')
 audit($('roster').querySelector('[data-slot="0"]').closest('section')?.querySelector('[data-slot="4"]'),'separated units')
 const btn=()=>document.querySelector('[data-slot="4"] + [role=button]')
 const ord=orders
 btn().click()
 audit(!squads.find(leader)&&!squads.find(mate)&&orders===ord,'invalid cancellation')
 fresh(22);active=leader;beginOrder(leader);paint()
 btn().click();audit(squads.find(mate)&&squads.queued(mate),'in-flight leave')
 btn().click();audit(!squads.queued(mate),'failed to withdraw')
 btn().click();squads.finish();squads.states()
 audit(!squads.find(mate)&&!squads.find(leader),'queue not applied')
}
window.lateShot=()=>{
 unitSetup(grunt,knight)
 place(grunt,-7);place(knight,6)
 active=knight;enemy=true;showMovies=false;manual.setMode('manual');beginOrder(knight)
 window.n=0;dice=k=>{window.n+=k;return Array(k).fill(20)}
 knight.x=4;aro.scan();firstWindow()
 document.querySelector('[data-aro-kind=shot]').click()
 audit(!$('aroIntercept')&&!window.n,'preselection')
 $('aroCommit').click()
 audit(aro.firstDone&&!decisions.pending&&!window.n,'not locked')
 aro.seal();knight.x=1.5;aro.scan()
 resolveOrder('idle')
 const slider=$('aroIntercept')
 audit(slider&&decisions.pending&&!window.n,'late window unavailable')
 slider.value=slider.max;slider.dispatchEvent(new Event('input'))
 audit($('laneDetail').textContent.includes('第二段'),'second skill not selectable')
}
window.finishShot=()=>{
 $('interceptCommit').click()
 const row=report.rolls.find(r=>r.id===grunt.id)
 audit(window.n===1&&row.to===knight.id&&Math.abs(row.point.d-4.5)<.001,'incorrect chosen position',row.point.d,window.n)
}
window.imported=()=>{
 for(const u of [grunt,knight]){
  const m=u.custom
  audit(m?.userData.articulated,'expected imported joints',u.id)
  const probe=m.clone()
  probe.position.set(0,0,0);probe.rotation.set(0,0,0)
  const top=new T.Box3().setFromObject(probe,true).max.y
  audit(Math.abs(top-H+BASE)<.0002,'incorrect GLB scale',top)
  let count=0;m.traverse(o=>{if(o.isMesh){count++;audit(o.geometry.attributes.color,'missing color')}})
  audit(count===7,'missing surface',count)
 }
}
window.prepareImport=()=>{
 unitSetup(grunt,knight);place(grunt,-4);place(knight,3)
 active=knight;enemy=true;showMovies=true;manual.setMode('manual');beginOrder(knight)
 window.n=0;dice=k=>{window.n+=k;return Array(k).fill(4)}
}
window.dodgeShot=(setup=true)=>{
 if(setup)window.prepareImport()

 resolveOrder('idle')
 document.querySelector('[data-aro-kind=dodge]').click();$('aroCommit').click()
 audit(movie.active&&window.n===1&&!report&&!$('dodgePanel'),'no dice presentation')
 $('skipFilm').click()
 audit(!movie.active&&decisions.pending&&$('dodgePanel')&&grunt.x===-4,'lost dodge after checks')
 const svg=$('dodgeMap'),p=new DOMPoint(-4,20.94).matrixTransform(svg.getScreenCTM())
 svg.dispatchEvent(new MouseEvent('click',{clientX:p.x,clientY:p.y}))
}
window.finishDodge=(delay=.57)=>{
 $('dodgeCommit').click()
 audit(records.length===1&&movie.active&&window.n===1&&report.film.dodgePaths[grunt.id]?.length>5,'dodge not committed')
 movie.tick(delay);movie.render(renderer)
 window.tickLanding=t=>{audit(movie.tick(t),'early exit');movie.render(renderer)}
 const k=report.film
 window.testReplay=()=>{
  $('skipFilm').click()
  const pos=grunt.y
  playOrder(k,true);$('skipFilm').click()
  audit(records.length===1&&!movie.active&&!decisions.pending&&window.n===1&&grunt.y===pos,'replay mutated order')
 }
}
window.activeDodge=()=>{
 unitSetup(grunt,knight);place(grunt,-7);place(knight,6,22.65,0)
 active=grunt;enemy=false;showMovies=false;humanActive=true
 window.n=0;dice=k=>{window.n+=k;return Array(k).fill(2)}
 activate();evade()
 audit($('dodgeCommit')&&decisions.pending&&window.n===1,'active dodge prompt',window.n)
 $('dodgeCommit').click()
 audit(!decisions.pending&&records.length===1&&window.n===1,'active dodge commit')
 humanActive=false
}
window.lateAI=()=>{
 unitSetup(grunt,knight);place(grunt,-10);place(knight,13)
 active=grunt;enemy=false;showMovies=false;activate()
 grunt.x=-7;aro.scan();firstWindow();aro.seal();grunt.x=-5;aro.scan()
 audit(aro.declarations().some(x=>x.kind==='shot'&&x.v===knight),'AI failed to declare')
 const r=aro.settle('idle').rolls.find(x=>x.id===knight.id)
 audit(r?.point?.d>aro.split,'AI failed to use both skills',r?.point?.d,aro.split)
}
window.firstProne=()=>{
 unitSetup(grunt,knight);place(grunt,-6);place(knight,6)
 active=grunt;enemy=false;showMovies=false;activate();toggleProne()
 walkActive(0,1,1)
 audit(aro.firstDone&&!!grunt.prone&&aro.path.at(-1).prone&&Math.abs(moved-grunt.move)<.001,'full move prone',moved)
 audit(!aro.path[0].prone&&stature(grunt)<.12,'stance snapshot')
}
window.pairCheck=()=>{
 unitSetup(leader,knight,guard)
 place(leader,-7);place(knight,5);place(guard,6,21.4)
 active=leader;enemy=false;activate();walkActive(0,1,.12)
 frame(0);frame(80)
 audit($('sightList').querySelectorAll('[data-now=true]').length===2,'missing target locks')
 const pick=v=>$('reactions').querySelector('[data-aim-id="'+v.id+'"]')
 audit(pick(knight)&&pick(guard),'missing clickable links')
 pick(knight).click();frame(160)
 audit(focus===knight&&pick(knight).classList.contains('pairFocus')&&$('reactions').textContent.includes('拼骰'),'invalid matchup')
 pick(guard).click();frame(240)
 audit(focus===guard&&pick(guard).classList.contains('pairFocus'),'failed target switch')
}
window.rigTest=()=>{
 for(const u of troops){
  audit(u.legs.every(l=>l.userData.bind&&l.children[1].children[1].isGroup),'rig',u.name)
  audit(Math.abs(u.camoMarker.geometry.parameters.height-40/25.4)<.0001,'invalid camo')
 }
}
`
const js=buildSync({stdin:{contents:code+'\n'+read('advanced-checks.js')+'\n'+checks,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const css=fs.readdirSync('.').filter(f=>f.endsWith('.css')&&!f.startsWith('faq-')).map(read).join('\n')
const html=read('shell.html').replace('/* team-style */',()=>css).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>console.log(e.message))
 await p.setContent(html)
 const snap=async name=>p.screenshot({path:'v16-'+name+'.png'})
 for(const fn of ['rigTest','teamCheck','lateShot','finishShot','dodgeShot','finishDodge','testReplay','activeDodge','lateAI','firstProne','pairCheck']){
  await p.evaluate(key=>window[key](),fn)
  console.log('PASS',fn)
  if(['lateShot','dodgeShot','finishDodge','pairCheck'].includes(fn))await snap(fn)
 }
 await p.evaluate(()=>{window.prepareImport();document.getElementById('inspect').click()})
 for(const [n,name] of [[2,'B03'],[10,'R01']]){
  await p.locator('#slots button').nth(n).click()
  await p.locator('#upload').setInputFiles('v16-'+name+'.glb')
  await p.waitForFunction(()=>document.getElementById('status').textContent.includes('关节动作'),null,{timeout:6000})
 }
 const clip=process.argv.includes('--clip')
 await p.evaluate(clip=>{document.getElementById('leave').click();window.imported();window.dodgeShot(false);window.finishDodge(clip?0:.57)},clip)
 if(!clip)await snap('glb-dodge')
 if(clip){
  const folder='node_modules/.cache/dodge'
  fs.mkdirSync(folder,{recursive:true})
  for(let i=0;i<62;i++){
   await p.evaluate(t=>window.tickLanding(t),i?1/30:0)
   await p.screenshot({path:folder+'/'+String(i).padStart(3,'0')+'.png'})
  }
 }
 await p.evaluate(()=>window.testReplay())
 console.log('PASS 2 imported GLBs, heights, color, joints, Dodge and replay')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
