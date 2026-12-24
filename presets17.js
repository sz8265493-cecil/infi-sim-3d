import {hacTao} from './hac20.js'
import * as T from 'three'
import {frameFor,machineKit,jointKit,canopy} from './loadouts18.js'
import {tooling} from './kit.js'
import {suit} from './armor.js'
import {bodyHeight,widthOf} from './scale.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Seven rigid silhouettes plus a super-heavy variant. The mesh can overhang
// the base but only the rules cylinder is used for movement and visibility.
export function preset(u,kit){
 const {root,body,legs,group,mesh,batch}=kit
 const s=u.s,[paint,trim]=u.colors||[0x285577,0xe4e5db],ink=0x162733,alloy=0x617480,light=0x69fff1
 const frame=frameFor(u)
 const tools=tooling(group,mesh),palette={ink,paint,trim,light:frame==='siege'?0xff6843:light,alloy}
 root.userData.frame=frame
 if(s===2&&(u.unitId===131||u.slug==='hac-tao-special-unit'))return hacTao(kit)
 const key=u.primary.b>=4?'hmg':/spitfire/i.test(u.gun)?'spitfire':'combi'
 if(s===2||s===5){
  const slot=s===5?0:u.traits.doctor?5:frame==='breacher'?1:frame==='guard'?0:frame==='launcher'?3:frame==='marksman'?9:u.type==='HI'?4:u.traits.camo?1:2
  suit({...kit,key,slot,i:u.i,side:Math.floor(u.factionId/100)===1?1:u.side,paint:u.colors,frame})
  if(s===5)root.scale.multiply(new T.Vector3(1.36,42/37,1.23))
  return
 }
 const shell=(parent,color,x,y,z,w,h,d,r=0)=>{
  const model=mesh(parent,new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.22),color,x,y,z)
  model.rotation.z=r;return model
 }
 const link=(parent,color,a,b,r,r2=r)=>{
  const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v)
  const o=mesh(parent,new T.CylinderGeometry(r2,r,d.length(),10),color,...v.addScaledVector(d,.5).toArray())
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
 }
 const optic=(x,y,z,size)=>{
  link(body,ink,[x,y,z],[x,y,z-.09],size)
  link(body,light,[x,y,z-.09],[x,y,z-.105],size*.72)
 }
 body.userData.muzzles=[]
 const barrel=(x,y,z,len)=>{
  body.userData.muzzles.push([x,y,z-len])
  link(body,ink,[x,y,z],[x,y,z-len],.058)
  for(const a of [.16,.29,.42,.91])link(body,a>.8?alloy:trim,[x,y,z-a*len],[x,y,z-a*len-.044],.073)
 }
 if(s<=4){
  const tank=s===4,min=s===1
  shell(body,ink,0,.51,0,.78,.37,1.12)
  shell(body,paint,0,.67,-.08,.79,.31,.83)
  shell(body,trim,0,.81,-.12,.22,.065,.69)
  shell(body,ink,0,.61,-.51,.47,.21,.16)
  optic(0,.61,-.58,.102)
  for(const sign of [-1,1]){
   const leg=group(root,sign*.34,.51,.03)
   legs.push(leg)
   if(tank){
    shell(leg,ink,sign*.29,-.27,0,.42,.44,1.4)
    for(let j=-4;j<=4;j++)shell(leg,alloy,sign*.31,-.47,.155*j,.41,.08,.093)
    for(let j=-2;j<=2;j++)link(leg,alloy,[sign*.46,-.264,.256*j],[sign*.52,-.264,.256*j],.105)
    shell(leg,paint,sign*.31,-.045,0,.45,.2,1.43)
    shell(body,paint,sign*.37,.87,.18,.39,.34,.76)
    for(let j=0;j<2;j++)optic(sign*(.29+.15*j),.89,-.18,.057)
   }else{
    for(const a of [-1,1]){
     const kn=[sign*.33,.04,.43*a],ft=[sign*.4,-.43,.51*a]
     link(leg,ink,[0,0,a*.24],kn,.104)
     link(leg,alloy,kn,ft,.109,.064)
     shell(leg,paint,sign*.33,-.03,.43*a,.208,.31,.26,sign*.23)
     shell(leg,ink,sign*.4,-.46,.51*a,.21,.1,.32)
     link(leg,trim,[sign*.41,.02,.43*a],[sign*.46,.02,.43*a],.062)
    }
   }
   shell(body,trim,sign*.26,.74,.46,.155,.17,.15)
   link(body,alloy,[sign*.26,.74,.46],[sign*.32,.98,.55],.018)
  }
  if(!min){shell(body,ink,0,.91,.05,.38,.2,.56)}
  else {body.userData.muzzles.push([0,.61,-.685]);shell(body,paint,0,.91,.12,.32,.22,.37);optic(0,.93,-.06,.11)}
 }else{
  const factor=s===6?.82:s===7?1:1.15
  shell(body,ink,0,1.28,0,.66,.82,.51)
  shell(body,paint,0,1.51,-.11,.92,.45,.55)
  shell(body,trim,0,1.52,-.4,.44,.074,.055)
  shell(body,alloy,0,1.02,-.07,.57,.2,.49)
  shell(body,ink,0,1.83,-.15,.32,.34,.38)
  shell(body,paint,0,1.94,-.18,.31,.12,.29)
  shell(body,light,0,1.83,-.35,.25,.058,.034)
  for(const sign of [-1,1]){
   const leg=group(root,sign*.212,.996,sign*.096)
   legs.push(leg)
   const hip=[0,0,0],knee=[sign*.085,-.46,-.12],foot=[sign*.15,-.90,.044]
   link(leg,alloy,hip,knee,.146);link(leg,ink,knee,foot,.126)
   shell(leg,paint,sign*.053,-.19,-.06,.29,.395,.34,sign*.17)
   shell(leg,paint,sign*.12,-.69,-.016,.31,.425,.35)
   shell(leg,trim,sign*.088,-.47,-.236,.21,.23,.127)
   shell(leg,ink,sign*.15,-.896,-.073,.333,.20,.54)
   for(const [a,b] of [[1.57,1.24],[1.24,1.15]])link(body,ink,[sign*.53,a,a>1.5?0:-.22],[sign*.58,b,b<1.2?-.57:-.22],.124)
   shell(body,paint,sign*.546*factor,1.63,0,.43*factor,.46,.61,sign*-.21)
   shell(body,trim,sign*.549*factor,1.74,-.289,.316,.072,.094,sign*-.21)
   shell(body,ink,sign*.585,1.21,-.39,.20,.24,.39)
   shell(body,ink,sign*.29,1.49,.36,.38,.87,.35)
   for(let j=0;j<4;j++)shell(body,alloy,sign*.29,1.59+.072*j,.55,.29,.041,.06)
   if(sign===1||s===8)barrel(sign*.58,1.23,-.62,s===6?.59:1)
   if(s>=7){
    shell(body,paint,sign*.36,1.95,.23,.28,.35,.65)
    for(const t of [-.065,.065])optic(sign*.36+t,1.98,-.11,.048)
   }
  }
 }
 legs.forEach((leg,i)=>jointKit(s,leg,i?1:-1,palette,tools))
 canopy(s,body,palette,tools)
 machineKit(frame,body,palette,tools,optic,barrel)
 batch(body)
 legs.forEach(batch)
 const bounds=new T.Box3().setFromObject(root,true)
 root.scale.setScalar((bodyHeight(u)-3/25.4)/bounds.max.y)
 // Keep the supports seated on their own disc, including the back feet.
 // The barrel is allowed to project beyond the rim, and its local socket
 // shares the same transform. Do not change the vertical silhouette.
 if(s<=4){
  const extent=s===4?1.135:1.095
  const scale=Math.min(root.scale.y,widthOf(u)*.985/extent)
  root.scale.x=root.scale.z=scale
 }
}
