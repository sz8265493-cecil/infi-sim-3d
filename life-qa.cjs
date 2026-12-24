// Render representative, deliberately constructed game states via the real
// damage and UI code in memory. Does not publish a debug API in index.html.
const {chromium}=require('playwright-core')
const {buildSync}=require('esbuild')
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(name,'utf8')
const run=`
window.healthDisplay=()=>{
 const [sj,df,z,h,hd,doctor,dk,hw,ys,zy]=blueTeam
 const group=blueTeam
 dk.useNwi=false
 for(const [u,n] of [[sj,1],[z,1],[h,2],[hd,1],[dk,2],[ys,2]]){
   incapacitate(u,n)
   if(!ready(u))u.fall=-3
 }
 active=df
 closeRound()
 active=df
 paint()
}
window.captureState=()=>blueTeam.map(u=>({name:u.name,hp:u.hp,status:statusName(u),canAct:ready(u),visible:u.root.visible,base:u.base.visible,angle:u.root.rotation.x,tag:u.tag.innerText}))
window.zoomToStates=()=>{pan.set(-12,0,14);zoom=.38;elevation=.63;start=true}
`
const js=buildSync({stdin:{contents:read('game.js')+run,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const html=read('shell.html').replace('/* team-style */',()=>read('team.css')).replace('/* bundle */',()=>js.replaceAll('</script','<\\/script'))
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:860}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.setContent(html)
  await p.evaluate(()=>window.healthDisplay())
  await p.waitForTimeout(650)
  const state=await p.evaluate(()=>window.captureState())
  for(const [slot,status] of [[2,'昏迷'],[3,'昏迷'],[4,'不怕疼'],[6,'昏迷 II'],[8,'阵亡']]){
    const u=state[slot],down=status.startsWith('昏迷'),b=p.locator('#roster button').nth(slot)
    assert.equal(u.status,status)
    assert.equal(u.hp,0)
    assert.equal(u.visible,status!=='阵亡')
    assert.equal(u.base,u.visible)
    assert.equal(u.angle>1.45,down||status==='阵亡')
    assert.equal(await b.isEnabled(),status==='不怕疼')
    assert.ok((await b.innerText()).includes(status))
    console.log(u.name,status,u.hp,u.canAct,u.visible,u.angle)
  }
  assert.equal(parseInt(await p.innerText('#orderCount')),6)
  await p.screenshot({path:'v11-states.png'})
  await p.evaluate(()=>window.zoomToStates())
  await p.waitForTimeout(500)
  await p.screenshot({path:'v11-prone.png'})
  await p.keyboard.press('3')
  assert.ok((await p.innerText('#bottom')).includes('盗匪'))
  await p.keyboard.press('5')
  assert.ok((await p.innerText('#bottom')).includes('海盗'))
  await p.keyboard.press('Space')
  assert.ok((await p.innerText('#bottom')).includes('剩余移动'))
  assert.deepEqual(errors,[])
  console.log('PASS 0 VITA lock, collapse, 0 STR II, removal, NWI action, pool = 6')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
