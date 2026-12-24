// Reproduce the local MIT-licensed 2D engine snapshot. Not needed at play/build time.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const hashes={}
function read(name){
 const raw=fs.readFileSync(source+'/'+name)
 hashes[name]=createHash('sha256').update(raw).digest('hex')
 return raw.toString()
}
const source=process.argv[2]||'../infi-sim-github-live/dist'
fs.mkdirSync('rules2d',{recursive:true})
const edits=[
 ['export const inside=(p,t,pad=0)=>p.x>=','export const inside=(p,t,pad=0)=>{p=local(p,t);return p.x>='],
 ['p.y<=t.y+t.h-pad+1e-6;','p.y<=t.y+t.h-pad+1e-6;};'],
 ['export function pointRect(p,r){',`// The 3D board has yaw-rotated buildings. Convert rays into their local frames.
function local(p,r){
 if(!r.rot)return p
 const x=p.x-r.cx,y=p.y-r.cy
 return {x:r.cx+x*r.cs-y*r.sn,y:r.cy+x*r.sn+y*r.cs,z:p.z}
}
export function pointRect(p,r){p=local(p,r);`],
 ['export function segmentRect(a,b,r,pad=0){','export function segmentRect(a,b,r,pad=0){a=local(a,r);b=local(b,r);'],
 ['function rayInterval(a,b,t){','function rayInterval(a,b,t){a=local(a,t);b=local(b,t);'],
 // Cache only for the exact pair during a single equipment calculation.
 ['export function visibility(a,b,terrain){',`export function visibility(a,b,terrain){
 const memo=terrain.memo
 if(!memo)return sampleSight(a,b,terrain)
 if(memo.a!==a||memo.b!==b){memo.a=a;memo.b=b;memo.result=sampleSight(a,b,terrain)}
 return memo.result
}
function sampleSight(a,b,terrain){`]
]
const ports=new Set(['combat','awareness','equipment','joint-movement','movement','terrain-rules','fireteams','hacking','hidden-placement','targetless','engine','states','skills','support-actions','extra-actions','recovery-resolution'])
for(const name of ports){
 let body=read(name+'.js').replaceAll('.js?v=122','.js')
 for(const d of body.matchAll(/from ['"]\.\/([\w-]+)\.js['"]/g))ports.add(d[1])
 // The upstream health() retains NWI at negative hp unless its marker is cleared.
 // Failed MediKit PH is lethal, just as failed Doctor WIP is.
 if(name==='extra-actions'){
   const hit="==='medikit'){next.hp=-"
   if(body.split(hit).length!==3)throw Error('Review 2D MediKit failure handling')
   body=body.replaceAll(hit,"==='medikit'){next.states=next.states.filter(k=>k!=='nwi');next.hp=-")
 }
 if(name==='engine')for(const [match,edit] of edits){
   if(!body.includes(match))throw Error('Check 2D rule change: '+match)
   body=body.replace(match,edit)
 }
 fs.writeFileSync('rules2d/'+name+'.js','// infi-sim working tree · MIT · see tools/sync-rules.mjs\n'+body)
}

// Copy the original regression fixtures unchanged except for module paths.
fs.mkdirSync('tests2d',{recursive:true})
for(const name of ['split-burst','friendly-fire80','hacking','fireteam66','extra-actions','support-actions','multiple-kits110','ranged-recovery111']){
 const body=read('../tests/'+name+'.test.mjs').replaceAll('../dist/','../rules2d/')
 fs.writeFileSync('tests2d/'+name+'.test.mjs',body)
}
fs.writeFileSync('rules2d/upstream-sha256.json',JSON.stringify(hashes,null,2)+'\n')
