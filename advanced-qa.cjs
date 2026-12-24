// Integrate the runtime in a headless WebGL tab. Freeze only the animation
// clock/render loop. All decisions, movement, reactions and reports are live.
const {chromium}=require('playwright-core'),fs=require('node:fs'),{buildSync}=require('esbuild')
const read=p=>fs.readFileSync(p,'utf8')
const source=read('game.js').replace('let showMovies=true','let showMovies=false').replaceAll('requestAnimationFrame(frame)','void 0').replaceAll('renderer.render(scene,cam)','void 0')
const js=buildSync({stdin:{contents:source+'\n'+read('advanced-checks.js'),resolveDir:process.cwd()},bundle:true,minify:false,write:false}).outputFiles[0].text
const html=read('shell.html').replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
const n=Number(process.argv.find(v=>v.startsWith('--games='))?.split('=')[1]||32)
const results=[]
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  for(const scene of ['advanced','standard']){
   const page=await browser.newPage({offline:true})
   const faults=[]
   page.on('pageerror',e=>{console.error(e.stack);faults.push(e.message)})
   page.on('console',e=>{if(e.type()==='log')console.log(e.text())})
   await page.goto('about:blank#'+scene)
   await page.setContent(html,{waitUntil:'domcontentloaded'})
   if(faults.length)throw Error(faults.join('; '))
   if(scene==='advanced')console.log('Checks',await page.evaluate(()=>window.fixed()))
   for(let j=0;j<n;j++){
    const seed=Number(process.argv.find(s=>s.startsWith('--seed='))?.split('=')[1])||3467+31*j+(scene==='advanced'?2000:0)
    try{
     const result=await page.evaluate(s=>window.full(s),seed)
     if(faults.length)throw Error(faults.join('; '))
     results.push(result)
     console.log(scene,seed,result.outcome,result.rounds,result.orders,JSON.stringify(result.tactics))
    }catch(e){console.error(scene,seed,e.stack);throw e}
   }
   await page.close()
  }
  const total={games:results.length,rounds:0,orders:0,reactions:0,dice:0,tactics:[{},{}]}
  for(const r of results){
   for(const k of ['rounds','orders','reactions','dice'])total[k]+=r[k]
   for(const [side,m] of r.tactics.entries())for(const [k,v] of Object.entries(m))total.tactics[side][k]=(total.tactics[side][k]||0)+v
  }
  console.log(total)
  if(n>=32)for(const side of total.tactics)for(const k of ['hack','jump','climb','fireteam','hidden','camo','smoke','discoverShot','reset','stairs','pitcher','destroyRepeater','formation','relay'])if(!side[k])throw Error('Missing '+k+' in full runs')
  if(process.argv.includes('--save'))fs.writeFileSync('advanced-results.json',JSON.stringify({total,results},null,2)+'\n')
 }finally{await browser.close();require('esbuild').stop()}
})().catch(e=>{console.error(e);process.exitCode=1})

