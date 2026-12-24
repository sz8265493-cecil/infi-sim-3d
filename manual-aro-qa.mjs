// Node checks for declaration legality. Optional --ui drives the modal against
// fixed, private reaction records independently from full-session timing.
import assert from 'node:assert/strict'
import {deployment} from './team.js'
import {ready} from './life.js'
import {createCyber} from './cyber.js'
import {manualChoices,validateDodge,opposed,alertable,lookOutDodge} from './manual-options.js'
import {createManualARO} from './manual-aro.js'
import {dist} from './rules2d/engine.js'
const troops=deployment('').units.map((t,id)=>({...t,id,hp:t.max,x:2*t.slot-10,y:t.side?-6:6,z:0,facing:t.side?90:-90}))
const blue=troops.filter(t=>!t.side),red=troops.filter(t=>t.side)
const [u,v,z,h,,,k,sm]=blue,[a,b]=red,n=red[9]
const ctx={troops,advanced:true,directional:true,R:12.5/25.4,living:s=>troops.filter(u=>ready(u)&&u.side===s),can:(v,p)=>p.x<1,blocked:()=>false,
 calc:src=>({r:0,d:5,sv:src.suppressive?10:13,c:false,sf:!!src.suppressive}),field:{appearance:()=>true,discover:()=>({sv:10}),smoke:()=>({info:{sv:11}}),screens:()=>true}}
ctx.cyber=createCyber(ctx)
const path=[{x:-6,y:0,d:0},{x:-5,y:0,d:1}]
const aro={actor:a,path,contact:()=>false,engaged:()=>[],choices:()=>{throw Error('automatic mode queried manual choices')}}
const seen={seen:true,zone:false,point:path[1],visiblePoint:path[1],best:ctx.calc(u)}
function options(observer,record=seen,prey=a,kind='shot',advance=ctx){
 const group=manualChoices(advance,{...aro,actor:prey},[{v:observer,prey,record,startedMarker:!!prey.camo}],kind,observer,{}).groups[0]
 return group?.targets[0].options||[]
}
const keys=(...args)=>options(...args).map(o=>o.program||o.kind)
assert.deepEqual(keys(u),['shot','lookOut','dodge','reset','none'])
assert.deepEqual(keys(u,{}),[])
assert.deepEqual(keys(u,{zone:true}),['dodge','reset','none'])
assert.equal(options(u,{zone:true})[0].sv,u.ph-3)
assert.equal(options(blue[9],{zone:true})[0].sv,blue[9].ph)
assert.deepEqual(keys(u,seen,a,'shot',{...ctx,advanced:false}),['shot','dodge','none'])
assert.deepEqual(keys({...u,immA:true}),['dodge','none'])
assert.deepEqual(keys({...u,immB:true}),['reset','none'])
assert.ok(!alertable(u,{...v,immB:true}))
assert.ok(!alertable(u,{...v,hidden:true}))
assert.ok(!alertable(u,{...v,wall:true}))
assert.ok(!alertable(u,{...v,side:1}))
assert.ok(!alertable(u,u))
assert.ok(alertable(u,{...v,immA:true}))
const alert=options(u).find(r=>r.kind==='lookOut')
assert.equal(lookOutDodge(z,alert,a,null,{}).sv,z.ph-3)
assert.equal(lookOutDodge({...z,immA:true},alert,a,null,{}).sv,z.ph-9)
assert.equal(lookOutDodge(blue[9],alert,a,null,{}).sv,blue[9].ph)
assert.equal(lookOutDodge({...z,ftLevel:5},alert,a,null,{}).sv,z.ph+1)
assert.equal(lookOutDodge(z,alert,a,null,{}).lookOutSource,u.id)
assert.deepEqual(keys({...u,wall:true}),[])
assert.deepEqual(keys({...u,hp:0}),[])
assert.deepEqual(keys({...u,hp:0,state:'nwi'}),keys(u))
assert.deepEqual(keys({...h,hidden:true},seen,{...a,hidden:true}),[])
assert.deepEqual(keys({...h,hidden:true},seen,{...a,camo:true},'idle'),['discover','delay','lookOut','dodge','reset','none'])
assert.deepEqual(keys(u,{zone:true},{...a,traits:{...a.traits,stealth:true}},'idle'),[])
assert.deepEqual(keys(u,{zone:true},{...a,traits:{...a.traits,stealth:true}},'vault'),[])
assert.deepEqual(keys(u,seen,{...a,camo:true},'shot'),['discover','delay','lookOut','dodge','reset','none'])
const rows=[{v:u,prey:a,record:seen},{v:u,prey:b,record:seen},{v,prey:a,record:seen}]
const many=manualChoices(ctx,aro,rows,'shot',u,{})
assert.deepEqual(many.groups.map(g=>g.targets.length),[2,1])
assert.ok(opposed(many.groups[0].targets[0].options[0],'shot',u,{},a))
assert.ok(!opposed(many.groups[0].targets[1].options[0],'shot',u,{},a))
assert.ok(opposed(many.groups[1].targets[0].options[0],'shot',u,{bursts:[{target:v,count:1}]},a))
const close=manualChoices(ctx,{...aro,contact:()=>true},[{v:u,prey:a,record:{}}],'cc',u)
assert.equal(close.groups[0].targets[0].options[0].kind,'cc')
const sf={...v,suppressive:true}
assert.deepEqual(options(sf,{...seen,best:ctx.calc(sf)}).filter(o=>o.kind==='shot').map(o=>o.info.sf),[true,false])
assert.ok(keys({...sm,smoke:true}).includes('smoke'))
k.x=0;k.y=0;n.x=5;n.y=0
const net={zone:true,near:n}
assert.deepEqual(keys(k,net,n,'hack'),['spotlight','carbonite','oblivion','dodge','reset','none'])
assert.deepEqual(keys({...k,isolated:true},net,n,'hack'),['dodge','reset','none'])
assert.ok(options(k,net,n).filter(r=>r.kind==='hack').every(r=>r.info.burst===1))
assert.equal(validateDodge(ctx,k,{x:.8,y:0}),true)
assert.equal(validateDodge(ctx,k,{x:1,y:0}),false)
assert.equal(validateDodge(ctx,k,{x:-k.evade-.01,y:0}),false)
assert.equal(validateDodge(ctx,k,{x:-1,y:0,z:3}),false)
assert.equal(validateDodge({...ctx,can:(u,p)=>Math.abs(p.x-.4)>.1},k,{x:.8,y:0}),false)
let round=2
const manual=createManualARO({...ctx,turn:()=>round+'-1'},aro)
assert.equal(manual.offer('shot',u,null,{},()=>assert.fail()),false)
manual.setMode('round')
assert.equal(manual.offer('shot',u,null,{},()=>assert.fail()),false)
round++
assert.equal(manual.manual,true)
manual.reset()
assert.equal(manual.mode,'auto')
console.log('Manual ARO: eligibility, multi-target lanes, camo, stealth, CC, shooting, B3, smoke, hacking, IMM-A/B, dodge limits, no automatic interception passed')

if(process.argv.includes('--ui')){
 const {chromium}=await import('playwright-core')
 const {buildSync,stop}=await import('esbuild')
 const {readFileSync}=await import('node:fs')
 const read=p=>readFileSync(p,'utf8')
 const source=read('manual-aro-qa.mjs')
 const setup=source.slice(source.indexOf('import {deployment}'),source.indexOf('function options'))
 const script=buildSync({stdin:{contents:setup+`
 const dialog=document.getElementById('modal')
 const $=id=>document.getElementById(id)
 const ui={...ctx,squads:{paths:()=>({[b.id]:path})},$,popup:h=>{dialog.innerHTML=h;if(!dialog.open)dialog.showModal()},turn:()=>window.round+'-1'}
 let rows
 const control=createManualARO(ui,{...aro,choices:()=>rows,labels:{shot:'射击',idle:'待机'}})
 window.control=control;window.round=1
 window.ask=(marker=false,reveal=true)=>{
   control.begin();window.result=null
   a.camo=marker;a.name='PRIVATE_FLAG';a.gun='HIDDEN_WEAPON'
   rows=[{v:u,prey:a,record:seen,startedMarker:marker}]
   if(!marker)rows.push({v:u,prey:b,record:seen},{v,prey:a,record:seen})
   return control.offer(reveal?'shot':'idle',u,null,{},m=>window.result=[...m].map(([v,r])=>[v.id,r.prey.id,r.kind,r.facing,r.point?.d,r.dodgeTo?.x]))
 }
 control.menu()
 `,resolveDir:process.cwd()},write:false,bundle:true}).outputFiles[0].text
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  const errs=[]
  page.on('pageerror',e=>errs.push(e.message))
  const css=read('shell.html').split('<style>')[1].split('</style>')[0]+read('manual-aro.css')
  await page.setContent('<style>'+css+'</style><dialog id="modal"></dialog>')
  await page.addScriptTag({content:script})
  const click=s=>page.locator(s).click({timeout:2500})
  await click('[data-aro-mode=manual]')
  for(const [width,height] of [[1280,720],[960,540],[390,844]]){
   await page.setViewportSize({width,height})
   assert.ok(await page.evaluate(()=>ask()))
   assert.ok(await page.evaluate(()=>modal.scrollWidth<=modal.clientWidth&&control.pending))
   await click('[data-aro-prey="1"]')
   await click('[data-aro-kind=shot]')
   assert.equal(await page.locator('#aroIntercept').count(),0)
   await click('#aroNext')
   await click('[data-aro-kind=dodge]')
   assert.equal(await page.locator('#aroFacing,#aroStay').count(),0)
   await click('#aroCommit')
   const list=await page.evaluate(()=>result)
   assert.equal(list.length,2)
   assert.deepEqual(list[0].slice(0,3),[u.id,b.id,'shot'])
   assert.equal(list[0][4],undefined)
   assert.equal(list[1][2],'dodge')
   assert.equal(list[1][3],undefined)
   assert.equal(list[1][5],undefined)
  }
  assert.ok(await page.evaluate(()=>ask(true)))
  const markerWindow=await page.locator('#manualAro').innerHTML()
  assert.doesNotMatch(markerWindow,/PRIVATE_FLAG|HIDDEN_WEAPON/)
  assert.equal(await page.locator('[data-aro-kind=shot]').count(),0)
  await click('[data-aro-kind=delay]');await click('#aroCommit')
  assert.match(await page.locator('#manualAro').innerText(),/PRIVATE_FLAG/)
  await click('[data-aro-kind=shot]');await click('#aroCommit')
  assert.equal(await page.evaluate(()=>result[0][2]),'shot')
  await page.evaluate(()=>ask(true,false))
  assert.equal(await page.locator('#manualAro').innerHTML(),markerWindow,'marker leaked its next action')
  await click('[data-aro-kind=delay]');await click('#aroCommit')
  assert.equal(await page.evaluate(()=>result[0][2]),'delay')
  await page.evaluate(()=>ask())
  await click('[data-aro-kind=lookOut]')
  await click('#aroCommit')
  assert.equal(await page.evaluate(()=>control.pending),true)
  await click('[data-aro-alert="1"]')
  await click('[data-aro-alert="2"]')
  assert.equal(await page.locator('[data-aro-unit="1"]').isDisabled(),true)
  assert.equal(await page.locator('[data-aro-alert-facing]').count(),0)
  await click('#aroCommit')
  assert.deepEqual(await page.evaluate(()=>result.map(r=>[r[0],r[2]])),[[0,'lookOut'],[1,'dodge'],[2,'dodge']])
  assert.equal(await page.evaluate(()=>result.at(-1)[3]),undefined)
  await page.evaluate(()=>ask())
  await page.keyboard.press('Escape')
  assert.ok(await page.evaluate(()=>control.pending&&modal.open))
  await click('#aroSkipAll');await click('#aroCommit')
  assert.deepEqual(await page.evaluate(()=>result.map(r=>r[2])),['none','none'])
  await page.evaluate(()=>ask());await click('#aroAutoOrder')
  assert.deepEqual(await page.evaluate(()=>result),[])
  assert.equal(await page.evaluate(()=>ask()),true)
  await click('#aroAutoRound')
  assert.equal(await page.evaluate(()=>ask()),false)
  assert.equal(await page.evaluate(()=>{window.round++;return ask()}),true)
  await click('#aroAutoOrder')
  assert.deepEqual(errs,[])
  console.log('Manual UI: desktop, compact, mobile, multi-target, fire lane, facing, privacy, delays, Escape, all-pass, one-order auto and round auto passed')
 }finally{await browser.close();stop()}
}
