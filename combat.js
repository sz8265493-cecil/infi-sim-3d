import {critical} from './legacy.js'
export const dodgeScore=u=>u.ph+u.traits.dodge+(u.ftLevel>=3?1:0)-(u.immA?6:0)-(u.stunned?3:0)
export function closeSave(a,b){
 const w=a.ccw
 if(w.para)return b.ph-6
 if(w.em)return w.ps+(b.traits.immuneBts?b.bts:Math.ceil(b.bts/2))
 return w.ps+(w.ap?Math.ceil(b.arm/2):b.arm)
}
export function penalty(u,kind){
 if(kind==='shot')return u.traits.bsPenalty
 return kind==='cc'?(u.traits.ma?-3:0)+u.ccPenalty:0
}
export const ccScore=u=>u.cc+(u.traits.ma>=2?3:0)
export const enemyMod=(u,kind,opponent,other)=>kind==='cc'&&u.traits.nbw?0:penalty(opponent,other)
// One extra die does not increase Burst. Discard failures first, then the
// lowest non-critical success. Keep the discarded die in the immutable log.
export const shotSD=u=>Number(!!u.traits.sd)+Number(u.ftLevel>=2)
export function skillDice(roll,u,kind,n,sv,assignedSD){
 const sd=assignedSD??(kind==='shot'?shotSD(u):Number(kind==='cc'&&u.traits.ma===3))
 const values=roll(n+sd),discarded=[]
 for(let j=0;j<sd;j++){
   const score=d=>d>sv?-1:critical(d,sv)?100:d
   const i=values.reduce((a,d,j)=>score(d)<score(values[a])?j:a,0)
   discarded.push(...values.splice(i,1))
 }
 return {values,discarded}
}

// Full BS Burst is a skill of a specific profile, not a property of all REMs.
export const reactiveBurst=(u,suppressive=false)=>suppressive?3:u?.skills?.some(v=>v.name==='Total Reaction')?Math.max(1,u.primary?.b||1):1
