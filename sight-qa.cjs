// Fixed dice exist only in this in-memory test bundle.
const {chromium}=require('playwright-core'),fs=require('node:fs'),esbuild=require('esbuild')
const read=n=>fs.readFileSync(n,'utf8')
const game=read('game.js').replace('let showMovies=true','let showMovies=false')
 .replaceAll('requestAnimationFrame(frame)','void 0').replaceAll('renderer.render(scene,cam)','void 0')
const suite=String.raw`
import {storyboard} from './cinema.js'
window.sightTest=()=>{
 const [a,b,c,d,g,h,k,sm,ia,ss]=blueTeam,[p,q,r,j,v,w,l,t,m,n]=redTeam
 const place=(u,x,f=0,y=22.65)=>{Object.assign(u,{x,y,z:0});orient(u,f)}
 const board=(...group)=>{
  unitSetup(...group);orders=10
  for(const [i,u] of group.entries())place(u,-8+i*5)
  active=group.find(u=>!u.side)
 }
 const all=d=>dice=count=>Array(count).fill(d)
 let films=0,beats=0
 function verifyFilm(f){
  const hash=JSON.stringify(f),before=JSON.stringify(snapshot())
  const {scene:series}=storyboard(f)
  if(f.discovery?.combo&&f.discovery.die){
   const c=series.findIndex(s=>s.groups?.[0]?.precheck)
   const shot=series.findIndex(s=>s.r?.kind==='shot'&&s.r?.id===f.actor)
   audit(c>=0&&(f.discovery.cancelled?shot<0:c<shot),'wrong Discover sequence',c,shot)
   audit(!series[c].opp,'opposed Discover')
  }
  const roller=dice
  dice=()=>{throw Error('movie rolled dice')}
  for(let pass=0;pass<2;pass++){
   playOrder(f,true)
   let i=0
   while(movie.active&&i++<1600){
    const text=$('movie').innerText
    audit(!/undefined|NaN|null/.test(text),'undefined cue',f.action,text)
    movie.tick(.19)
   }
   audit(i<1600&&JSON.stringify(f)===hash&&JSON.stringify(snapshot())===before,'movie drift',f.action)
   beats+=series.length;films++
  }
  dice=roller
 }
 // Front/back, lateral base-edge contact and mutual facing are independent.
 board(a,p)
 place(p,6);place(a,-6)
 audit(!geometry(a,p)&&!blocked(a,p)&&blocked(p,a),'arc asymmetric')
 for(let f=-180;f<180;f+=5){
  orient(a,f)
  for(const side of [1,-1])for(const delta of [.003,-.003]){
   const x=f*pi/180,along=-R+delta
   const target={x:a.x+Math.cos(x)*along-Math.sin(x)*6*side,y:a.y+Math.sin(x)*along+Math.cos(x)*6*side,s:2}
   audit(inArc(a,target)===(delta>0),'arc rim',f,side,delta)
  }
 }
 orient(a,180)
 audit(!targets(a).includes(p),'rear target before order')
 activate()
 audit(aro.shotInfo(aro.path[0],p)&&aro.choose(p).kind==='none','move route LoF')
 all(20);resolveOrder('shot',p)
 audit(!a.moving&&blocked(a,p)&&inArc(p,a)&&report.rows[0].kind==='none','alert turns too early or too late')
 board(a,p);activate();const dodge=aro.choose(p)
 audit(dodge.kind==='dodge'&&dodge.sv===p.ph+p.traits.dodge-3,'rear ZoC',dodge.kind,dodge.sv)
 board(a,q);place(q,7);activate()
 audit(q.traits.visor360&&aro.choose(q).kind!=='none','visor')
 board(ss,p);place(p,-6);place(ss,7);active=p;enemy=true;beginOrder(p)
 audit(ss.traits.sixth&&aro.choose(ss).kind==='none'&&aro.choose(ss,'shot',ss).kind!=='none','Sixth Sense')
 board(a,p,c)
 place(a,-8);place(p,8);place(c,0)
 audit(geometry(a,p),'upright figure did not obstruct')
 c.moving=true;audit(!geometry(a,p),'moving model blocked')
 c.moving=false;c.camo=true;audit(!geometry(a,p),'marker blocked')
 board(a,r);place(a,1,180);place(r,8,0);field.enter(r)
 audit(!field.finds(a).length,'discover behind')
 orient(a,0);audit(field.finds(a).length===1,'front discover')
 active=a;activate()
 audit(!aro.shotInfo(aro.path[0],r)&&!field.combos(a,r).length,'direct shot at marker')
 // A failed test spends the order, still gives other AROs, and never creates shot dice.
 const same=(die,hold,other=false)=>{
  board(a,r,p);place(r,-2,180);place(p,4,180,21)
  field.enter(r);r.holdAmbush=hold
  const choices=field.combos(a,r)
  const order=choices.find(j=>j.target===(other?p:r))
  audit(order,'combo missing',choices.length)
  let cnt=0
  dice=n=>Array(n).fill(cnt++===0?die:20)
  perform(order)
  const f=report.film
  audit(orders===9&&report.rows.length===2&&f.discovery?.combo,'combo action economy')
  audit(f.rolls.some(row=>row.id===p.id),'independent ARO lost')
  verifyFilm(f);return f
 }
 let f=same(20,true)
 audit(f.discovery.cancelled&&!f.rolls.some(t=>t.kind==='shot'&&t.id===a.id)&&r.camo&&!field.discover(a,r),'failed lockout')
 f=same(1,true)
 audit(f.discovery.ok&&!f.discovery.bypass&&!r.camo&&f.rolls.some(t=>t.id===a.id&&t.kind==='shot'&&t.to===r.id),'successful chain')
 f=same(20,false)
 audit(f.discovery.bypass&&!f.rolls.some(t=>t.precheck)&&f.rolls.some(t=>t.id===a.id&&t.kind==='shot'&&t.opposed),'reveal skip')
 f=same(20,true,true)
 audit(!f.discovery.ok&&r.camo&&f.rolls.some(t=>t.id===a.id&&t.kind==='shot'&&t.to===p.id),'split targets')
 board(a,r);field.enter(r);r.holdAmbush=true
 all(1);perform({kind:'discover',target:r})
 audit(report.film.rolls.filter(t=>t.id===a.id).length===1&&!r.camo,'ordinary discovery')
 verifyFilm(report.film)
 board(k,n);place(k,-10);place(n,10,180)
 const request={kind:'pitcher',point:{x:3,y:22.65,z:0},path:[]}
 all(1);perform(request)
 const launch=report.film
 audit(launch.initialNodes.length===0&&launch.nodes.length===1,'missing device')
 verifyFilm(launch)
 active=n;enemy=true;mode='map';report=null
 const clear=cyber.clearJobs(n)[0];audit(clear,'device target missing')
 beginOrder(n,clear);let count=0;dice=x=>Array(x).fill(count++?20:1)
 perform(clear,true)
 audit(report.film.saves.some(s=>s.nodeId)&&!report.film.nodes.length,'no deployable saves')
 verifyFilm(report.film);verifyFilm(launch)
 audit(!cyber.nodes.length,'historical device restored into current board')
 fresh(247)
 const lab=field.finds(k).map(j=>[j.target.slot+1,j.info.sv,field.combos(k,j.target).length])
 audit(lab.length,'test range has no Discover target')
 const plan=squads.planAI(a)
 audit(plan,'formation planner')
 active=a;perform(plan,false,true);verifyFilm(report.film)
 return {edgeTests:288,films,beats,lab}
}
`
const js=esbuild.buildSync({stdin:{contents:game+'\n'+read('advanced-checks.js')+'\n'+suite,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  await page.goto('about:blank#advanced')
  await page.setContent(read('shell.html').replace('/* bundle */',()=>js.replaceAll('</script','<\\/script')))
  console.log(await page.evaluate(()=>window.sightTest()))
  if(errors.length)throw Error(errors.join(' + '))
 }finally{await browser.close();esbuild.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})

