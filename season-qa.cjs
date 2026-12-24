const {chromium}=require('playwright-core'),fs=require('node:fs'),z=require('node:zlib'),{buildSync}=require('esbuild')
const read=p=>fs.readFileSync(p,'utf8')
const setup=`
import {createSquads as rosterSquads} from './squads.js'
import {installMatch,stageArmy} from './operation.js'
import {readArmy,examples} from './army17.js'
const sample=window.sample
const setup17=stageArmy(readArmy(sample.code||examples[sample.n].code,sample.db,{practice:true}),walls,()=>sample.side?[20,1]:[1,20])
setup17.roll()
if(!sample.side)setup17.keep('initiative')
setup17.begin({first:sample.first,deploy:sample.deploy,side:sample.north?'north':'south'})
for(let i=0;i<4;i++)setup17.commit()
const preteams=rosterSquads({troops:setup17.units,battle:setup17})
setup17.initialTeams=[sample.startTeam&&preteams.plans(setup17.units[0])[0],preteams.plans(setup17.units.at(-1))[0]].filter(Boolean)
setup17.cut=true
installMatch(setup17)
`
const src=read('game.js').replace('const troops=[]',setup+'\nconst troops=[]').replace('let showMovies=true','let showMovies=false').replaceAll('requestAnimationFrame(frame)','void 0')
const audit=read('advanced-checks.js').replace(' fresh(seed)\n let frames',' let rand=seed;dice=n=>Array.from({length:n},()=>1+Math.floor(20*((rand=Math.imul(rand,1664525)+1013904223>>>0)/4294967296)))\n let frames').replace('dist(u,v)>=2*R-.0001','dist(u,v)>=reach(u,v)-.0001').replace('const ids=[2,7,6,3,1,0,4,8,9,5]','const ids=blueTeam.map(u=>u.slot)').replace('round<=5&&checked<=100','round<=3&&checked<=100&&points.every(n=>n>=0&&n<=10)&&groupBank.every(n=>n>=0)')
const js=buildSync({stdin:{contents:src+'\n'+audit.replace("if(victim)resolveOrder('cc',victim)","if(u.stunned)resolveOrder('dodge');else if(victim)resolveOrder('cc',victim)"),resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const html=read('shell.html').replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
const db=JSON.parse(z.gunzipSync(fs.readFileSync('army17.gz')))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const total={games:0,rounds:0,orders:0,reactions:0,dice:0}
 try{
 const custom=process.argv.includes('--sizes')?(await import('./roster-fixtures.mjs')).fixtures:null
 const num=+(process.argv[2]||6)
 for(let j=0;j<num;j++){
  const n=process.argv.includes('--air')?5:process.argv.includes('--mech')?3:process.argv.includes('--saved')?[4,2][j%2]:j%3,page=await browser.newPage({offline:true}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,610))})
  const side=process.argv.includes('--saved')?(j>>1)%2:j%2,first=side,deploy=j%4>1?1:0,north=j%4===1
  const fac=custom?.[n].fid||[201,201,103,101,103,201][n]
  await page.evaluate(x=>window.sample=x,{code:custom?.[n].code,db:{...db,factions:{[fac]:db.factions[fac]}},n,side,first,deploy,north,startTeam:j%3===2})
  await page.setContent(html)
  if(errors.length)throw Error(errors[0])
  const result=await page.evaluate(seed=>window.full(seed),(process.argv.includes('--air')?1499:112)+j*31)
  if(errors.length)throw Error(errors[0])
  console.log('OK',j,n,side,north,result.points,result.rounds,result.orders,result.reactions,result.dice)
  for(const k of ['rounds','orders','reactions','dice'])total[k]+=result[k]
  total.games++
  await page.close()
 }
 console.log(JSON.stringify(total))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
