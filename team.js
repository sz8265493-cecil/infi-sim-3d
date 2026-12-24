// The positions and AI policies are scenario data. All attributes and weapon
// profiles come from a selected, reproducible CB Army extract (tools/army.py).
import army from './army-data.json' with {type:'json'}
export const armyVersion=army.version
export const teams=army.teams
export const number=slot=>String(slot+1).padStart(2,'0')
const formation=[[0,-11,12.6],[1,-1.1,13],[2,4,12.6],[3,18,15.1],[0,-20,17],[2,-5,13],[1,-10,17],[1,8.6,13.5],[3,13.65,16],[3,21.5,12.9]]
export const gunName={2:'重机枪',3:'AP 重机枪',157:'AP Spitfire',74:'Spitfire',33:'复合步枪',169:'MULTI 精射步枪',41:'MULTI 步枪'}
export const termName=w=>w.name+(w.mod.length?' ('+w.mod.join(', ')+')':'')+(w.q>1?' ×'+w.q:'')
export function profile(p){
 const all=p.skills.concat(p.equip)
 const has=(name,mod)=>all.some(w=>w.name===name&&(!mod||w.mod.includes(mod)))
 const val=name=>Number(all.find(w=>w.name===name)?.mod[0]||0)||0
 const ma=Number(all.find(w=>w.name.startsWith('Martial Arts L'))?.name.slice(-1)||0)
 const traits={
  camo:has('Camouflage'),hidden:has('Hidden Deployment'),stealth:has('Stealth'),
  surprise:val('Surprise Attack'),sixth:has('Sixth Sense'),instinct:has('Combat Instinct'),discover:val('Discover'),
  mim:val('Mimetism'),msv:has('Multispectral Visor L2'),albedo:val('Albedo'),
  visor360:has('360º Visor'),visor:has('X Visor'),limited:has('Limited Cover'),immuneCrit:has('Immunity','Critical'),
  immuneShock:has('Immunity','Shock'),immuneBts:has('Immunity','BTS'),
  nwi:has('No Wound Incapacitation'),remote:p.str&&has('Remote Presence'),
  doctor:has('Doctor'),medikit:has('MediKit'),ma,dodge:has('Dodge','+3')?3:0,
  bsPenalty:has('BS Attack','-3')?-3:0,sd:has('BS Attack','+1SD'),
  shock:has('BS Attack','Shock'),nbw:has('Natural Born Warrior'),lt:has('Lieutenant')
 }
 const ccPenalty=Number(p.weapons.find(w=>w.id===p.ccw.id)?.mod.find(v=>/^-\d+$/.test(v))||0)
 const [move,second]=p.mov.map(n=>n/2.5)
 const evade=2+(has('Dodge','+5')?2:has('Dodge','+2.5')?1:0)
 return {...p,traits,move,second,evade,ccPenalty,
  stat:p.str?'STR':'VITA',max:p.w,key:p.primary.key,ap:p.primary.ap,shotPS:p.primary.ps,
  gun:gunName[p.primary.id],state:'normal',useNwi:true}
}
export function deployment(hash){
 const size=['#drill','#peek','#classic','#basic4'].includes(hash)?4:10
 const units=[]
 for(const start of [0,4])for(const side of [0,1]){
   for(let slot=start;slot<Math.min(start===0?4:10,size);slot++){
     const [i,x,y]=formation[slot],sign=side?-1:1
     units.push({...profile(teams[side].units[slot]),i,slot,side,facing:side?90:-90,x:sign*x,y:sign*y})
   }
 }
 return {size,units}
}
