// node burst-audit.cjs — fixed dice stay in this in-memory test bundle.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {buildSync} = require('esbuild')
const {chromium} = require('playwright-core')

// Hand-scored at 10" center-to-center, in the 8–16" range band.
// Slots 0..3: AP HMG, AP Spitfire, Combi, HMG. First responder is targeted.
// A save tuple lists the victim's limit, dice, and number of failed saves.
// Each final HP list is in actor, target, other observers order.
const shot = (slot,sv,values,kept,save=null) => ({slot,kind:'shot',sv,values,kept,save})
const dodge = (values,kept) => ({slot:2,kind:'dodge',sv:10,values,kept,save:null})
const cases = [
  ['AP HMG, ARM 5 rounds to 3',
    shot(0,13,[2,7,10,20],[7,10],[8,[8,9],1]), [shot(3,14,[6],[])], [3,2]],
  ['No cover when the base is 0.01 inches from the wall',
    shot(0,13,[2,7,10,20],[7,10],[8,[8,9],1]), [shot(3,14,[6],[])], [3,2], 'near'],
  ['AP Spitfire, one critical',
    shot(1,16,[9,8,7,16],[16],[9,[9,10],1]), [shot(3,14,[10],[])], [2,2]],
  ['Combi B3',
    shot(2,14,[2,12,6],[12,6],[12,[12,13],1]), [shot(3,14,[3],[])], [2,2]],
  ['HMG, equal normal dice cancel',
    shot(3,14,[7,8,11,20],[11],[10,[11],1]), [shot(3,14,[8],[])], [3,2]],
  ['Covered target, AP, two criticals and one hit',
    shot(0,10,[10,3,10,16],[10,3,10],[11,[10,11,12,9,13],2]), [shot(3,14,[2],[])], [3,1], 'target'],
  ['Two criticals vs one cancel everything',
    shot(0,13,[13,13,10,2],[]), [shot(3,14,[14],[])], [3,3]],
  ['Reactive HMG critical beats higher normal',
    shot(1,16,[15,13,12,1],[]), [shot(3,14,[14],[14],[9,[9,10],1])], [1,3]],
  ['Reactive AP HMG critical',
    shot(3,14,[8,12,16,11],[]), [shot(0,13,[13],[13],[8,[8,9],1])], [2,3]],
  ['Reactive AP Spitfire vs covered ARM 5',
    shot(3,14,[1,7,18,20],[]), [shot(1,13,[12],[12],[12,[13],1])], [2,2], 'actor'],
  ['Reactive Combi B1 from cover',
    shot(0,10,[3,5,17,20],[]), [shot(2,14,[8],[8],[11,[12],1])], [2,2], 'target'],
  ['Three reactive shots plus dodge, two independent attackers',
    shot(1,16,[12,20,4,7],[12],[8,[10],1]),
    [shot(0,13,[9],[]),shot(1,16,[11],[11],[8,[9],1]),dodge([17],[]),shot(3,14,[14],[14],[9,[10,9],1])],
    [0,2,2,2,3]],
  ['Four failed saves but only two HP remaining',
    shot(0,13,[8,11,6,10],[8,11,6,10],[7,[8,9,10,11],4]), [shot(1,16,[1],[])], [3,0]],
  ['Critical dodge blocks all ordinary hits',
    shot(3,14,[11,13,7,6],[]), [dodge([10],[10])], [3,2]],
  ['Firing unit and target both down',
    shot(2,14,[4,7,11],[4,7,11],[11,[12,13,14],3]),
    [shot(0,13,[1],[]),shot(3,14,[14],[14],[6,[7,8],2])], [0,0,3]],
  ['Two critical return shots against two HP',
    shot(1,16,[17,18,19,20],[]),
    [shot(0,13,[13],[13],[7,[8,9],2]),shot(3,14,[14],[14],[9,[10,11],2])], [0,3,3]],
  ['Both sides miss',
    shot(1,16,[17,18,19,20],[]), [shot(3,14,[15],[])], [2,3]]
]

// These synthetic profiles each put exactly one normal hit through an
// ARM 5 defender. This probes B3 / B4 and AP independently on both sides.
for(const [slot,sv,b,safe,hp] of [[4,16,3,8,2],[5,15,3,12,2],[6,15,3,10,2],
                                [7,15,4,11,3],[8,16,4,9,2],[9,12,4,8,2]]){
  cases.push(['Reinforcement slot '+slot,
    shot(slot,sv,[8,...Array(b-1).fill(20)],[8],[safe,[20],1]),
    [shot(3,14,[1],[])],[hp,2]])
}

// This runs inside the game's closure. Place the actor in the objective
// circle so the real red AI fires immediately rather than changing range.
function mountAudit(){
  // Controlled attacker and defender values make the same arithmetic apply to
  // both sides. Real profiles and their asymmetries are checked in checks.js.
  const fixture=[
    ['hmg',13,4,3,true],['spitfire',13,4,2,true],['combi',11,1,2,false],
    ['hmg',14,5,3,false],['marksman',13,3,2,true],['combi',12,1,2,false],
    ['multi',12,2,2,true],['spitfire',12,3,3,false],['spitfire',13,2,2,true],
    ['hmg',12,4,2,true]
  ]
  window.runBurst = ({side,slots,coverAt,tape}) => {
    $('modal').close()
    mode='map'; enemy=false; end=''; ai=null; report=null; focus=null
    records=[]; logs=[]; orders=teamSize; round=1; points=[0,0]; keys={}; returnAt=Infinity
    for(const u of troops){
      const [key,bs,arm,max,ap]=fixture[u.slot]
      Object.assign(u,{key,bs,arm,max,ap,hp:0,state:'dead',slide:null,fall:null,swing:null,
        move:u.i===2?4:6,cc:u.i===2?15:19,ph:u.i===2?10:14,
        stat:'VITA',str:false,traits:{mim:0,dodge:0,ma:0,bsPenalty:0,albedo:0},
        shotPS:u.slot===4?5:WEAPONS[key].ps})
    }
    const sign=side?-1:1
    const units=slots.map((slot,j)=>troops.find(u=>u.side===(j?1-side:side)&&u.slot===slot))
    units.forEach((u,j)=>{
      u.state='normal';u.hp=u.max;u.x=sign*(j?11.8:1.8);u.y=sign*[0,0,-2,2,4][j]
    })
    walls.length=0
    if(coverAt){
      // Half the 25 mm base and half the obstacle width. The tiny
      // tolerance keeps both mirrored positions outside the collider.
      const offset=12.5/25.4+.25+(coverAt==='near'?.01:1e-8)
      const x=sign*(coverAt==='actor'?1.8+offset:11.8-offset)
      walls.push({x:x-.25,y:-.5,w:.5,h:1,tall:false})
    }
    if(!units.every(u=>can(u,u)))throw Error('Invalid test position')
    const calls=[]
    dice=n=>{
      if(n===0)return []
      const values=tape.shift()
      if(!values||values.length!==n)throw Error('Requested '+n+' dice, expected '+JSON.stringify(values)+' after '+JSON.stringify(calls))
      calls.push(values)
      return values.slice()
    }
    active=living(0)[0]
    if(side===0){activate();aim(units[1]);shoot()}
    else{startAI();clock=phase+.01;aiStep(.05)}
    if(records.length!==1||!report||tape.length)throw Error('Expected one complete order. Unused dice '+JSON.stringify(tape))
    const f=report.film
    return {
      enemy,action:f.action,actor:f.actor,target:f.target,
      rolls:f.rolls.map(({id,to,kind,sv,values,kept,opposed})=>({id,to,kind,sv,values,kept,opposed})),
      saves:f.saves.map(({from,id,sv,values,loss})=>({from,id,sv,values,loss})),
      names:troops.map(u=>u.name),states:units.map(u=>u.state),hpBefore:units.map(u=>f.before[u.id].hp),hpAfter:units.map(u=>f.after[u.id].hp),
      live:units.map(u=>u.hp),tags:units.map(u=>u.tag.querySelectorAll('.hp i:not(.lost)').length),
      panel:$('reactions').textContent,damage:report.damage
    }
  }
}

async function runCase(page,side,[title,actor,reactions,hp,coverAt]){
  const entries=[actor,...reactions],slots=entries.map(r=>r.slot)
  const ids=slots.map((slot,j)=>(slot<4?slot+4*(j?1-side:side):slot+4+6*(j?1-side:side)))
  const tape=[actor.values],saves=[]
  function save(j){
    const s=entries[j].save
    if(!s)return
    const [sv,values,loss]=s
    tape.push(values)
    saves.push({from:ids[j],id:ids[j?0:1],sv,values,loss})
  }
  // Combat reads each observer's die, then any saves for this exchange.
  reactions.forEach((r,j)=>{tape.push(r.values);if(!j)save(0);save(j+1)})
  const got=await page.evaluate(c=>window.runBurst(c),{side,slots,tape,coverAt})
  assert.equal(got.enemy,!!side)
  assert.deepEqual([got.actor,got.target,got.action],[ids[0],ids[1],'shot'])
  assert.deepEqual(got.rolls,entries.map(({kind,sv,values,kept},j)=>({
    id:ids[j],to:ids[j?0:1],kind,sv,values,kept,opposed:j<2
  })))
  assert.deepEqual(got.saves,saves)
  assert.deepEqual(got.hpBefore,slots.map(i=>[3,2,2,3,2,2,2,3,2,2][i]))
  for(const key of ['hpAfter','live','tags'])assert.deepEqual(got[key],hp,key+' vs expected HP')
  for(const {values,sv} of [...got.rolls,...got.saves]){
    assert.ok(got.panel.includes('['+values.join(' ')+']≤'+sv),got.panel)
  }
  // Count failures per attack, but show one bounded HP change per victim.
  const names=got.names
  assert.deepEqual(got.states.map(x=>x==='normal'),hp.map(v=>v>0),title+' states')
  const damage=hp.flatMap((h,i)=>h===got.hpBefore[i]?[]:[names[ids[i]]+' VITA '+got.hpBefore[i]+' → '+h])
  assert.ok(Array.isArray(got.damage),'Missing report.damage in '+title)
  assert.equal(got.damage.length,damage.length,title+' damage count')
  for(const line of damage)assert.ok(got.damage.some(s=>s.includes(line)),title+' damage '+line)
  assert.doesNotMatch(got.panel,/保\[[^\]]+\]≤\d+\s*[−-]\d+/)
  for(const {id,sv,values,loss} of saves){
    const label=names[id]+' 保['+values.join(' ')+']≤'+sv+(loss?' 未过'+loss+'次':' 挡下')
    assert.ok(got.panel.includes(label),title+' expected '+label+' in '+got.panel)
  }
  const hpLost=got.hpBefore.reduce((n,h,i)=>n+h-got.live[i],0)
  return {active:actor.values.length,reactive:reactions.filter(r=>r.kind==='shot').length,
    dodge:reactions.filter(r=>r.kind==='dodge').length,saves:saves.reduce((n,s)=>n+s.values.length,0),
    hpLost,damageLines:damage.length}
}

async function audit(){
  const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
  const code=read('game.js').replace('let showMovies=true','let showMovies=false')
    .replaceAll('requestAnimationFrame(frame)','void 0').replaceAll('renderer.render(scene,cam)','void 0')
  const js=buildSync({stdin:{contents:code+'\n;('+mountAudit.toString()+')()',resolveDir:__dirname},
    loader:{'.glb':'binary'},bundle:true,minify:true,write:false}).outputFiles[0].text
  const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await b.newPage({viewport:{width:1366,height:820}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.setContent(read('shell.html').replace('/* bundle */',()=>js.replaceAll('</script','<\\/script')))
    assert.deepEqual(errors,[])
    for(const side of [0,1]){
      const totals={cases:0}
      for(const test of cases){
        try{
          const counts=await runCase(page,side,test)
          totals.cases++
          for(const [key,n] of Object.entries(counts))totals[key]=(totals[key]||0)+n
        }catch(err){errors.push((side?'red':'blue')+' / '+test[0]+'\n'+err.stack)}
      }
      console.log(side?'red AI':'blue player',totals)
    }
    if(errors.length)throw Error(errors.join('\n'))
    console.log('PASS: dice and HP in '+cases.length+' mirrored pairs in Chrome '+b.version())
  }finally{await b.close()}
}
audit().catch(err=>{console.error(err);process.exitCode=1})
