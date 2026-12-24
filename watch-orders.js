import {inZone} from './rules2d/hacking.js'
import {asCounter,ready} from './life.js'
import {cautiousDeclaration} from './rules2d/awareness.js'
import {cancelSuppressive} from './rules2d/equipment.js'

export function clearFire(u){
 if(!u.suppressive)return
 const x=asCounter(u)
 x.suppressive=true
 cancelSuppressive(x)
 u.suppressive=!!x.suppressive
}
export function canHold(u){
 return ready(u)&&!u.wall&&!u.ftId&&!u.immA&&!u.immB&&!u.isolated&&!u.hidden&&
   (u.primary?.props?.includes('Suppressive Fire')||['combi','hmg','marksman','multi','spitfire'].includes(u.key))
}
export function canCross(u){
 return !u.ftId&&cautiousDeclaration(asCounter(u)).can
}
export function sentry({living,blocked,cyber,dist,R}){
 function safe(u,p){
  const t={...u,...p}
  for(const v of living(1-u.side)){
   if(v.hidden)continue
   if(!blocked(v,t))return false
   if(u.traits.stealth&&!u.targeted&&!v.traits.sixth&&!v.traits.instinct)continue
   if(inZone(v,t))return false
   if(!u.camo&&cyber.inArea?.(v,u,t))return false
  }
  return true
 }
 // Convert a route only when doing so actually avoids an interception.
 function plan(u,path){
  if(!path.length||!canCross(u)||!safe(u,u))return
  let prev=u,d=0,exposed=false,end=-1
  for(let i=0;i<path.length;i++){
   const p={...path[i],z:u.z||0}
   d+=dist(prev,p);if(d>u.move+.0001)break
   prev=p
   if(!safe(u,p))exposed=true
   else if(exposed)end=i
  }
  if(end>=0)return {kind:'cautious',path:path.slice(0,end+1),reason:'从掩护间隙穿过'}
 }
 return {safe,plan}
}
