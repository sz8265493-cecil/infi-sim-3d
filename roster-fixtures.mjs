// Only for local testing. Assemble real catalog keys that exercise the eight
// sizes. These synthetic lists are not tournament list recommendations.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {readArmy} from './army17.js'
import {encodeArmyCode} from './faq-sim/army-code.js'
export const d=JSON.parse(gunzipSync(readFileSync('army17.gz')))
export function buildList(fid,sizes){
 const f=d.factions[fid]
 const keys=[]
 const encode=()=>encodeArmyCode({factionId:fid,factionName:f.slug,name:'S fixtures '+fid,groups:[{id:1,members:keys.map(k=>{
   const [unitId,groupId,optionId]=k.split('/').map(Number)
   return {unitId,groupId,optionId}
 })}]})
 const rows=Object.entries(f.rows).filter(([k,v])=>v.minis===1&&!v.chars.includes('Peripheral')&&v.cost>0).sort((a,b)=>Number(!!a[1].includes)-Number(!!b[1].includes)||a[1].cost-b[1].cost)
 let army
 for(const size of [0,...sizes]){
  const prev=keys.length
  for(const [k,v] of rows){
   if(keys.includes(k)|| (size?v.s!==size:!v.sk.some(t=>t[1]==='Lieutenant')))continue
   keys.push(k)
   try{army=readArmy(encode(),d);break}catch{keys.pop()}
  }
  if(keys.length===prev)throw Error('missing S'+size+' in '+fid)
 }
 return {fid,army,code:encode()}
}
export const fixtures=[[101,[6,1,2,3,4,7]],[401,[8,3,2,5,4]],[501,[2,3,4,5,6,7]]].map(([fid,s])=>buildList(fid,s))

