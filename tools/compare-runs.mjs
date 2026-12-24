// Compare every recorded event, round, outcome and statistic. Allow only
// sub-nanoinch differences in stored distances and derived route scores.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const names=process.argv.slice(2)
assert(names.length>0&&names.length%2===0,'Pass one or more pairs of JSON filenames')
let near=0,max=0
function compare(a,b,path='',key=''){
 if(a===b)return
 if(a&&b&&typeof a==='object'&&typeof b==='object'){
  assert.equal(Array.isArray(a),Array.isArray(b),path)
  assert.deepEqual(Object.keys(a),Object.keys(b),path)
  for(const k of Object.keys(a))compare(a[k],b[k],path+'/'+k,k)
  return
 }
 if(['distance','range','score'].includes(key)&&typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<1e-9){
   near++;max=Math.max(max,Math.abs(a-b));return
 }
 assert.fail(path+' differed: '+String(a)+' versus '+String(b))
}
let games=0
for(let i=0;i<names.length;i+=2){
 const [first,second]=names.slice(i,i+2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')))
 compare(first,second,names[i])
 games+=first.results.length
}
console.log('Verified',games,'games. Tolerated floating differences:',near,'maximum',max)
