import fs from 'node:fs'
import assert from 'node:assert/strict'

const {results,total}=JSON.parse(fs.readFileSync('advanced-results.json'))
const seeds=new Set()
const counts={games:0,rounds:0,orders:0,reactions:0,dice:0,tactics:[{},{}]}
for(const g of results){
 assert(!seeds.has(g.seed))
 seeds.add(g.seed)
 assert(g.rounds>0&&g.rounds<=5&&g.orders>0&&g.orders<=20*g.rounds)
 assert(g.outcome&&g.tactics.length===2&&g.dice>=0&&g.reactions>=0)
 for(const [i,actions] of g.tactics.entries()){
  const sum=counts.tactics[i]
  for(const [k,n] of Object.entries(actions)){
   assert(Number.isInteger(n)&&n>0)
   sum[k]=(sum[k]||0)+n
  }
  if(!g.lab){
   assert(!actions.smoke&&!actions['aro-smoke'])
   if(i===1)assert(!actions.camo&&!actions.hidden&&!actions.recamo)
  }
 }
 counts.games++
 for(const k of ['rounds','orders','reactions','dice'])counts[k]+=g[k]
}
assert.deepEqual(counts,total)
for(const side of counts.tactics){
 assert.equal(side.relay,(side.relayActive||0)+(side.relayARO||0))
 assert.equal(side.discoverShot,(side.bypass||0)+(side.cancelled||0)+(side.tested||0))
 assert(side.deployed<=side.pitcher&&side.destroyed<=side.destroyRepeater)
}
assert(counts.tactics[1].doubleFormation>0)
assert(counts.tactics[1].relayActive>0&&counts.tactics[1].relayARO>0)
assert(results.filter(g=>g.lab).length===total.games/2&&total.games>=32)
for(const side of counts.tactics)for(const key of ['fireteam','climb','jump','hack','smoke','hidden','camo','recamo','discoverShot','reset','stairs','pitcher','formation','destroyRepeater','relay','aro-shot','aro-hack','splitFire','vaulted','group-jump','suppressive','aro-lookOut']){
 assert(side[key]>0,key+' missing in completed matches')
}
console.log('Verified combined 3D scenarios',JSON.stringify(counts))
