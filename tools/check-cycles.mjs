// Cross-check saved order and medical counts without running the browser again.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const initial=read('results.json'),cycles=read('cycles.json')
const games=[...initial.results,...cycles.results]
const unique=new Set()
const sum=(list,get)=>list.reduce((n,v)=>n+get(v),0)
function verify(stats,list){
 assert.equal(list.length,stats.games)
 assert.equal(sum(list,g=>g.round),stats.rounds)
 for(const [k,n] of Object.entries(stats.audit)){
  assert.equal(sum(list,g=>g.audit[k]),n,k)
 }
 for(const s of stats.rescues){
  const actions=list.flatMap(g=>g.care).filter(r=>r.side===s.side)
  assert.equal(actions.length,s.attempts)
  for(const k of ['doctor','contactKit','medikit','revived','dead','miss']){
   assert.equal(actions.filter(r=>r.kind===k||r.result===k).length,s[k],k)
  }
  assert.equal(sum(actions,r=>r.rerolls),s.commandTokens)
 }
}
assert.deepEqual(initial.checks.rescue.rates,cycles.checks.rescue.rates)
assert.equal(sum(initial.checks.rescue.rates,t=>t.trials),1240)
verify(initial.stats,initial.results)
verify(cycles.stats,cycles.results)
for(const {batch,stats} of cycles.batches){
 const list=cycles.results.filter(g=>Math.floor(g.seed/1000)===batch)
 assert.equal(list.filter(g=>g.teamSize===4).length,16)
 assert.equal(list.filter(g=>g.teamSize===10).length,48)
 verify(stats,list)
}
for(const g of games){
 const id=g.teamSize+'/'+g.seed
 assert(!unique.has(id),'repeated match '+id)
 unique.add(id)
 assert(g.round>=1&&g.round<=5&&g.result)
 assert.equal(g.rounds.length,g.round)
 assert.equal(sum(g.rounds.flat(),phase=>phase.spent),g.audit.orders)
 for(const phase of g.rounds.flat())assert(phase.spent>=0&&phase.spent<=phase.pool)
 assert.equal(g.care.length,g.audit.medicalOrders)
 assert.equal(sum(g.care,r=>r.aro),g.audit.medicalARO)
 assert.equal(sum(g.care,r=>r.rerolls),g.audit.medicalRerolls)
 assert.equal(g.audit.revivals+g.audit.treatmentDeaths+g.audit.medikitMisses,g.care.length)
 for(const side of [0,1])assert(sum(g.care.filter(r=>r.side===side),r=>r.rerolls)<=4)
 for(const c of g.care){
  assert(c.result!=='miss'||c.kind==='medikit')
  assert(c.kind==='doctor'||!c.rerolls)
  assert(c.range<=24.00001)
  if(c.kind!=='medikit')assert(c.range<=.0001)
  assert.equal(c.patientAfter,{revived:'normal',dead:'dead',miss:'unconscious'}[c.result])
 }
}
assert.equal(initial.results.length,80)
assert.equal(games.length,80+64*cycles.batches.length)
const counts=Object.fromEntries(Object.keys(initial.stats.audit).map(k=>[k,sum(games,g=>g.audit[k])]))
console.log(JSON.stringify({games:games.length,rounds:sum(games,g=>g.round),ten:games.filter(g=>g.teamSize===10).length,...counts}))
