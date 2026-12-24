// node trials.cjs --quick: in-memory smoke + several full battles per format.
// node trials.cjs --teams: only run the 10v10 checks. --assets exports the legacy previews.
// node trials.cjs --batch=1 --batches=3 --save --out=cycles.json:
// 16 classic and 48 ten-player games
// per batch, rotating blue policies independently of the dice. No output file
// unless --save is explicitly selected. --batch=2 replays batch 2 on its own.
const {chromium}=require('playwright-core'),fs=require('node:fs'),{buildSync}=require('esbuild')
const flags=new Set(process.argv.slice(2)),quick=flags.has('--quick'),teams=flags.has('--teams')
const assets=flags.has('--assets')
function numberFlag(flag,fallback){
 const raw=[...flags].find(s=>s.startsWith('--'+flag+'='))
 if(!raw)return fallback
 const n=Number(raw.split('=')[1])
 if(!Number.isInteger(n)||n<1||n>9999)throw Error('Expected integer 1..9999 for --'+flag)
 return n
}
const batch=numberFlag('batch',0),count=numberFlag('batches',1)
if((count>1&&!batch)||(batch&&(quick||assets)))throw Error('Use --batch=N with optional --batches=N, without --quick or --assets')
const out=[...flags].find(s=>s.startsWith('--out='))?.slice(6)
if(out!==undefined&&(!out||!flags.has('--save')||flags.has('--no-save')||teams||quick))throw Error('Use --out=cycles.json together with --save on the full suite')
const save=data=>fs.writeFileSync(out??'results.json',JSON.stringify(data,null,1))
const log=batch||flags.has('--quiet')?()=>{}:console.log
const read=name=>fs.readFileSync(name,'utf8')
const code=read('game.js').replace('let showMovies=true','let showMovies=false')
 .replaceAll('requestAnimationFrame(frame)','void 0')
 .replaceAll('renderer.render(scene,cam)','if(draw)renderer.render(scene,cam)')
const js=buildSync({stdin:{contents:code+'\n'+read('checks.js')+(assets?'\n'+read('export-units.js'):''),resolveDir:process.cwd()},loader:{'.glb':'binary'},bundle:true,minify:true,write:false}).outputFiles[0].text
const html=read('shell.html').replace('</style>',()=>read('team.css')+read('command-deck.css')+'</style>').replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
async function exercise(browser,size,seeds,checks){
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());else if(/^(AI activations|20-model charge|Health states)/.test(m.text()))log(m.text())})
 await page.goto(size===4?'about:blank#basic4':'about:blank#basic')
 await page.setContent(html)
 if(errors.length)throw Error(errors.join('\n'))
 const n=await page.evaluate(()=>Number(document.body.dataset.squad))
 if(n!==size)throw Error('Expected '+size+' slots, got '+n)
 log(await page.evaluate(()=>window.verify()))
 log(await page.evaluate(()=>window.teamChecks()))
 log(await page.evaluate(()=>window.healthChecks()))
 if(size===10){
  checks.rescue=await page.evaluate(()=>window.medicalChecks())
  log('Targeted medical checks / red AI',checks.rescue)
 }
 if(size===4){
  log(await page.evaluate(()=>window.combatChecks()))
  if(assets)for(let i=0;i<4;i++){
   const file=['Shang-Ji','Daofei','Zhanshi','Hac-Tao'][i]+'.glb'
   fs.writeFileSync(file,Buffer.from(await page.evaluate(i=>window.exportUnit(i),i),'base64'))
   console.log(file,fs.statSync(file).size,await page.evaluate(i=>window.showWeapon(i),i))
   await page.screenshot({path:'gun'+(i+1)+'.png'})
   await page.evaluate(()=>window.fireTest())
  }
 }
 const results=[]
 for(const spec of seeds){
  const {seed,profile}=typeof spec==='number'?{seed:spec,profile:spec}:spec
  let timeout,r
  try{
   r=await Promise.race([page.evaluate(([s,p])=>window.matchTest(s,p),[seed,profile]),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('match timed out after 30 s')),30000)})])
   if(errors.length)throw Error(errors.join('\n'))
  }catch(e){throw Error(size+'v'+size+' seed '+seed+' profile '+profile+' '+e.message)}
  finally{clearTimeout(timeout)}
  log(size+'v'+size,seed,r.result,r.score,r.round,'rounds',r.audit.orders,'orders')
  for(const m of r.care)log('  R'+m.round,m.side?'red AI':'blue test',m.actor,'→',m.patient,m.kind,m.result,'ARO',m.aro,m.reason||'')
  results.push(r)
 }
 if(errors.length)throw Error(errors.join('\n'))
 await page.close()
 return results
}
function summarize(results){
 const all=results.flatMap(r=>r.events)
 const stats={games:results.length,rounds:results.reduce((n,r)=>n+r.round,0),turns:results.reduce((n,r)=>n+r.turns,0),cover:all.filter(e=>e[3]).length,audit:{}}
 for(let {audit} of results)for(let [key,n] of Object.entries(audit))stats.audit[key]=(stats.audit[key]??0)+n
 for(let gun of ['hmg','spitfire','combi','marksman','multi','cc','dodge'])stats[gun]=[0,1].map(side=>[false,true].map(reaction=>all.filter(e=>e[0]===side&&e[1]===gun&&e[2]===reaction).length))
 const allCare=results.flatMap(r=>r.care)
 const totalOrders=results.flatMap(r=>r.rounds.flat()).reduce((n,p)=>n+p.spent,0)
 if(totalOrders!==stats.audit.orders||allCare.length!==stats.audit.medicalOrders)throw Error('Summary disagrees with replay')
 stats.rescues=[0,1].map(side=>{
   const care=allCare.filter(c=>c.side===side)
   const count=key=>care.filter(c=>c.kind===key||c.result===key).length
   return {side,attempts:care.length,doctor:count('doctor'),medikit:count('medikit'),contactKit:count('contactKit'),
     revived:count('revived'),miss:count('miss'),dead:count('dead'),underARO:care.filter(c=>c.aro>0).length,commandTokens:care.reduce((n,c)=>n+c.rerolls,0)}
 })
 return stats
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const results=[],checks={}
  if(batch){
   const batches=[]
   for(let b=batch;b<batch+count;b++){
    const classic=Array.from({length:16},(_,i)=>({seed:b*1000+i+1,profile:(i+(b-1)*16)%48+1}))
    const squad=Array.from({length:48},(_,i)=>({seed:b*1000+i+101,profile:i+1}))
    const group=teams?[]:await exercise(browser,4,classic,checks)
    group.push(...await exercise(browser,10,squad,checks))
    const stats=summarize(group)
    batches.push({batch:b,stats})
    results.push(...group)
    console.log('Batch',b,'passed',stats.games,'games',stats.audit.orders,'orders',stats.audit.medicalOrders,'rescues',stats.audit.revivals,'revived')
   }
   const stats=summarize(results)
   console.log('Totals',JSON.stringify(stats))
   if(!teams&&flags.has('--save')&&!flags.has('--no-save'))save({stats,checks,batches,results})
   return
  }
  if(!teams)results.push(...await exercise(browser,4,quick?[1,17,33]:Array.from({length:48},(_,i)=>i+1),checks))
  const full=await exercise(browser,10,quick?[13,18,29]:Array.from({length:32},(_,i)=>i+1),checks)
  console.log('10v10',summarize(full))
  if(!quick&&summarize(full).rescues.some(side=>!side.revived))throw Error('Both teams should successfully rescue allies in the full regression')
  results.push(...full)
  const stats=summarize(results)
  console.log('Total',stats)
  if(!teams&&!quick&&!flags.has('--no-save'))save({stats,checks,results})
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
