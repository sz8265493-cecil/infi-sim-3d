// Live board regression. Only this in-memory bundle substitutes seeded D20s
// and omits rendering/playback. The published index and models are untouched.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),esbuild=require('esbuild')
const read=p=>fs.readFileSync(p,'utf8')
const source=read('game.js').replace('let showMovies=true','let showMovies=false')
 .replaceAll('requestAnimationFrame(frame)','void 0').replaceAll('renderer.render(scene,cam)','void 0')
const fixed=String.raw`
window.netCases=()=>{
 const k=blueTeam[6],n=redTeam[9],m=redTeam[2]
 const supply=(...list)=>{const tape=[...list];dice=count=>Array.from({length:count},()=>tape.shift()||20)}
 const pos=(x,y=22.7,z=0)=>({x,y,z})
 const order=(u,job)=>{
  active=u;enemy=!!u.side;mode='map';used=false;report=null
  if(enemy)beginOrder(u,job)
  perform(job,enemy,true)
  audit(aro.done&&report,'unresolved',u.name,job.kind)
  return report.film
 }
 const duel=()=>{
  unitSetup(k,n,m);orders=5
  Object.assign(k,pos(-10));Object.assign(n,pos(10));Object.assign(m,pos(2,-22))
  orient(k,0);orient(n,0);orient(m,-90)
  audit(can(k,k)&&can(n,n)&&can(m,m),'bad fixture',can(k,k),can(n,n),can(m,m))
 }
 const toss=(at,blind=false)=>({kind:'pitcher',speculative:blind,point:at,path:[]})
 duel()
 const sites=[]
 for(const s of walls.stairs||[]){
  const t=s.parts[2],r={x:t.cx,y:t.cy,z:t.height}
  const landing=cyber.prepare(k,toss(s.landing,true))
  audit(!cyber.prepare(k,toss(r,true)),'no unsupported flight',s.id)
  audit(cyber.floorAt(s.landing)===s.landing.z,'wrong landing elevation')
  if(landing)sites.push(s.id)
 }
 audit(sites.length,'no usable stair landings')
 let roof=0
 for(const w of walls.filter(w=>w.kind==='building')){
  const p=pos(w.cx,w.cy,w.height)
  if(!cyber.prepare(k,toss(p,true)))continue
  audit(!cyber.prepare(k,toss({...p,z:0},true)),'inside building')
  audit(!cyber.prepare(k,toss({...p,z:p.z+.1},true)),'in air')
  roof++
 }
 audit(roof,'no usable roofs')
 const landing=pos(4)
 field.place({dcl:{weapon:'smokeGrenade',point:pos(-4)}},k)
 audit(!cyber.prepare(k,toss(landing))&&cyber.prepare(k,toss(landing,true)),'ordinary shot through smoke')
 field.expire()
 supply(2)
 const pitch=order(k,toss(landing))
 audit(pitch.nodes.length===1&&pitch.initialNodes.length===0,'missing deployment')
 const id=pitch.nodes[0].id
 audit(!can(n,landing)&&cyber.remaining(k)===1,'occupied token or ammo')
 audit(!pitch.rolls.some(r=>r.kind==='hack'),'new relay in same order')
 audit(!Object.isFrozen(cyber.nodes[0]),'live token frozen')
 const front=cyber.check(k,n,'oblivion')
 const back=cyber.check(n,k,'oblivion')
 audit(front?.sv===13&&back?.sv===10&&back.firewall===-3,'borrowed route')
 audit(cyber.check(n,blueTeam[0],'spotlight')===null,'borrowed fake hacker')
 supply(8,12,4,1)
 const red=order(n,{kind:'hack',program:'oblivion',target:k,route:back.route})
 audit(red.rolls.length===2&&red.rolls[0].sv===10&&red.rolls[0].via===id,'enemy route active',JSON.stringify(red.rolls))
 audit(red.rolls[1].via===id&&red.rolls[1].sv===13&&red.rolls.every(r=>r.opposed),'friendly ARO')
 audit(red.saves[0].sv===back.saveSV&&!k.isolated,'enemy route BTS')
 supply(7,9,5,1,1)
 const blue=order(k,{kind:'hack',target:n,program:'oblivion',route:front.route})
 audit(blue.rolls[1].via===id&&blue.rolls[1].sv===10&&blue.rolls.every(r=>r.opposed),'enemy ARO')
 supply(11,7)
 const reset=order(k,{kind:'reset'})
 audit(reset.rolls[0].opposed&&reset.rolls[1]?.kind==='hack'&&reset.rolls[1].via===id&&!reset.saves.length,'anticipatory reset',JSON.stringify(reset.rolls),JSON.stringify(reset.saves))
 orient(n,180)
 field.place({dcl:{weapon:'smokeGrenade',point:pos(7)}},n)
 audit(!cyber.prepare(n,{kind:'destroyRepeater',nodeId:id}),'countershot through smoke')
 audit(cyber.check(k,n,'oblivion')?.nodeId===id,'smoke blocked network')
 field.expire()
 supply(2,20,20,20,20)
 const clear=order(n,{kind:'destroyRepeater',nodeId:id})
 audit(clear.nodes.length===0&&clear.saves[0]?.nodeId===id,'node survived',JSON.stringify(clear.rolls))
 audit(!cyber.check(k,n,'spotlight')&&!cyber.check(n,k,'spotlight'),'stale route')
 duel();supply(20)
 const miss=order(k,toss(landing))
 audit(!miss.nodes.length&&cyber.remaining(k)===1,'miss cost')
 supply(1)
 const rerun=order(k,toss(landing,true))
 audit(rerun.nodes.length===1&&!cyber.remaining(k)&&!cyber.prepare(k,toss(pos(6))),'second charge')
 duel()
 active=k
 tactics('cyber')
 window.pitchUI=()=>{
  const select=q=>{
   const board=$('pitcherBoard'),p=new DOMPoint(q.x,q.y).matrixTransform(board.getScreenCTM())
   board.dispatchEvent(new MouseEvent('click',{clientX:p.x,clientY:p.y,bubbles:true}))
  }
  const before=orders
  select(landing)
  audit(!$('pitcherGo').disabled,'map selection', $('pitcherResult').innerText)
  select(n)
  audit($('pitcherGo').disabled,'occupied click retained old point')
  select(landing)
  $('pitcherCancel').click();$('cyberBack').click()
  audit(orders===before&&!records.length&&!cyber.nodes.length&&cyber.remaining(k)===2,'cancel spent a charge')
  tactics('cyber');$('pitcherOpen').click()
  audit($('pitcherGo').disabled,'retained stale confirmation')
  select(landing)
  supply(2)
  $('pitcherGo').click()
  audit(cyber.nodes.length===1&&cyber.remaining(k)===1&&orders===before-1,'map confirm failed')
  return cyber.nodes[0].name
 }
 return {sites,roof,active:[front.sv,back.sv],aro:[blue.rolls[1].sv,red.rolls[1].sv],reset:reset.rolls[0].sv}
}
window.netSeries=seed=>{
 const summary=window.full(seed)
 const counts=[{},{}]
 const add=(id,k)=>{const s=counts[troops[id].side];s[k]=(s[k]||0)+1}
 for(const {film:f} of records){
  if(f.action==='pitcher'){
   add(f.actor,'pitcher')
   if(f.nodes.length>f.initialNodes.length)add(f.actor,'landed')
  }
  if(f.action==='destroyRepeater'){
   add(f.actor,'counter')
   if(f.nodes.length<f.initialNodes.length)add(f.actor,'destroyed')
  }
  for(const r of f.rolls){
   if(!r.via||r.kind!=='hack')continue
   const n=f.initialNodes.find(t=>t.id===r.via)
   audit(n,'unknown device',r.via,f.action)
   add(r.id,(r.id===f.actor?'active':'aro')+(troops[r.id].side===n.side?'Friendly':'Enemy'))
  }
  for(const n of f.nodes)for(const t of f.after){
   if(t.hidden||t.hp===0&&t.state!=='nwi')continue
   audit(dist(t,n)>2*R-.001||Math.abs(t.z-n.z)>.98,'device overlap',seed,f.number,n.id,t.name,f.action)
  }
 }
 for(const x of counts)audit(!(x.pitcher>2),'unlimited ammo',seed)
 return {counts,seed,orders:summary.orders,rounds:summary.rounds}
}
`
const built=esbuild.buildSync({stdin:{contents:source+'\n'+read('advanced-checks.js')+'\n'+fixed,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const html=read('shell.html').replace('</style>',()=>read('cyber.css')+'</style>').replace('/* bundle */',()=>built.replaceAll('</script','<\\/script'))
const games=Number(process.argv.find(x=>x.startsWith('--games='))?.split('=')[1]||10)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const faults=[]
  page.on('pageerror',e=>{faults.push(e.message);console.error(e.stack)})
  await page.goto('about:blank#standard')
  await page.setContent(html,{waitUntil:'domcontentloaded'})
  if(faults.length)throw Error(faults.join(','))
  console.log('Fixed cases',await page.evaluate(()=>window.netCases()))
  await page.locator('#pitcherOpen').click({timeout:2500})
  console.log('Selected in UI',await page.evaluate(()=>window.pitchUI()))
  const total={games,orders:0,rounds:0,counts:[{},{}]}
  for(let i=0;i<games;i++){
   const seed=51013+137*i
   try{
    const {orders,rounds,counts}=await page.evaluate(s=>window.netSeries(s),seed)
    total.orders+=orders;total.rounds+=rounds
    for(const [side,d] of counts.entries())for(const [k,n] of Object.entries(d))total.counts[side][k]=(total.counts[side][k]||0)+n
    if(faults.length)throw Error(faults.join(','))
   }catch(error){console.error('failed seed',seed);throw error}
  }
  console.log('Standard 10v10',JSON.stringify(total))
 }finally{await browser.close();esbuild.stop()}
})().catch(error=>{console.error(error.stack);process.exitCode=1})
