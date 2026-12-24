// Individual hard-shell helmets. All coordinates in local millimetre-like model
// units with the face looking down -Z. The smallest lights are recessed in seals.
import {oceanHelm,sensorHead} from './visors.js'
import * as T from 'three'
const V=(...p)=>new T.Vector3(...p)
const axis=V(0,1,0)
const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
export function helmet({group,mesh,body,slot=0,side,c,ink,steel,rim,light}){
 const h=group(body,0,1.674,-.093)
 h.scale.setScalar(.000963)
 h.rotation.order='YXZ'
 h.rotation.x=-.045
 h.rotation.z=[-.055,.04,.017,-.037,.012,-.048,.028,.04,-.032,.05][slot]
 const gloss=0x111b28,black=0x070e17,bone=0xd9d7c8,titan=0x71808d,slate=0x37424d
 const face=([1,5,9].includes(slot)?(side?0x90969f:bone):[2,6].includes(slot)?slate:c)
 const lens=side?0xff6f25:slot===3?0xff5e25:0x32c5be
 const core=side?0xffdda8:slot===3?0xffb75f:0x8fe3d9
 const wide=[0,3,4,7].includes(slot),quiet=[5,8,9].includes(slot)
 const mix=(a,b,f)=>new T.Color(a).lerp(new T.Color(b),f).getHex()
 function surface(color,points,idx,smooth=false){
   let geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
   geo.setIndex(idx)
   if(!smooth)geo=geo.toNonIndexed()
   geo.computeVertexNormals()
   return mesh(h,geo,color,0,0,0)
 }
 // Closed radial loft with a shaped brow line and a narrower lower mandible.
 function loft(color,rows,n=16){
   const p=[],f=[]
   for(let [j,[y,w,d,z,ridge=0,chin=0]] of rows.entries()){
    for(let k=0;k<n;k++){
     let a=2*Math.PI*k/n,F=Math.max(0,Math.cos(a))
     p.push([Math.sin(a)*w,y+chin*F**5,z-d*Math.cos(a)-ridge*F**6])
     let l=j*n+k,r=j*n+(k+1)%n
     if(j)f.push(l-n,l,r-n,r-n,l,r)
     if(k>0&&k<n-1){if(!j)f.push(0,l,r);if(j===rows.length-1)f.push(j*n,r,l)}
    }
   }
   surface(color,p,f,true)
 }
 // Bevel the rim of each polygon. Keep a crisp transition to the inner surface.
 function shield(color,P,height=2,depth=4){
   let v=P.map(a=>V(...a)),mid=v.reduce((a,b)=>a.add(b),V()).multiplyScalar(1/v.length)
   let normal=V()
   for(let i=0;i<v.length;i++)normal.add(V().crossVectors(v[i],v[(i+1)%v.length]))
   if(normal.dot(mid)<0){normal.negate();v.reverse()}
   normal.normalize()
   const n=v.length,p=[],f=[]
   for(let [k,s] of [[-depth,.93],[0,1],[height,.84]]){
     for(let a of v)p.push(mid.clone().lerp(a,s).addScaledVector(normal,k).toArray())
   }
   p.push(mid.clone().addScaledVector(normal,height+.5).toArray())
   for(let i=0;i<n;i++){
     const j=(i+1)%n
     for(let l of [0,n])f.push(l+i,l+j,l+n+i,l+n+i,l+j,l+n+j)
     f.push(i+2*n,j+2*n,n*3)
     if(i&&i<n-1)f.push(0,j,i)
   }
   surface(color,p,f)
 }
 function pin(col,a,b,r,q=r,N=8){
   const u=V(...a),v=V(...b),g=mesh(h,new T.CylinderGeometry(q,r,u.distanceTo(v),N),col,...u.clone().lerp(v,.5).toArray())
   g.quaternion.setFromUnitVectors(axis,v.sub(u).normalize())
 }
 function path(color,points,r){
  for(let k=1;k<points.length;k++)pin(color,points[k-1],points[k],r,r,5)
 }
 const tools={slot,c,rim,ink,steel,loft,shield,pin,path,surface}
 if(side){oceanHelm(tools);return h}
 if(slot===6){sensorHead(tools);return h}
 loft(ink,[[-115,37,53,-29,5],[-96,63,76,-17,13],[-40,83,94,-4,14],[10,84,98,0,12],[64,82,93,8],[95,51,62,12],[105,4,4,12]])
 loft(slate,[[-94,63,68,3],[-81,71,75,7],[-42,88,94,5],[-25,87,101,5]],12)
 loft(black,[[-40,85,105,-1,9,-7],[12,95,112,-1,6,-7],[36,91,104,0,10]],16)
 // Reinforced spine and scalloped crown.
 loft(quiet?gloss:face,[[6,94,107,6,20,-12],[23,98,116,6,19,-10],[55,92,111,9,13],[86,76,96,12,6],[110,46,65,14],[119,19,31,15],[120,3,5,12]],20)
 const brow=slot===0||slot===4||slot===7
 for(const s of [-1,1]){
   const sidepanel=(color,p,b=2,d=5)=>shield(color,p.map(([x,y,z])=>[s*x,y,z]),b,d)
   const shift=slot===2||slot===5?-6:0
   // Long, folded cheek rather than a spherical jaw.
   sidepanel(steel,[[84,0,-47],[94,-31,-42],[74,-76,-57],[35,-105,-103],[26,-85,-120],[45,-49,-104]])
   sidepanel(wide?face:slate,[[86,-10,-56],[91,-28,-58],[69,-66,-79],[36,-89,-108],[30,-69,-119],[56,-42,-105]])
   sidepanel(gloss,[[32,-48,-121],[42,-39,-116],[80,-14,-70],[75,-29,-82],[52,-49,-108]],1)
   sidepanel(titan,[[32,-51,-115],[60,-37,-103],[69,-25,-94],[39,-41,-118]],1)
   sidepanel(black,[[8,-11+shift,-127],[70,14+shift,-91],[82,-3+shift,-76],[55,-22+shift,-106],[23,-35+shift,-126],[7,-26+shift,-128]],2)
   const optics=[3,6,9].includes(slot)
   if(!optics){
    sidepanel(lens,[[12,-15+shift,-131],[60,5+shift,-105],[70,3+shift,-97],[46,-10+shift,-117],[19,-20+shift,-131]],1)
    path(core,[[s*20,-18+shift,-134],[s*41,-11+shift,-124],[s*56,-2+shift,-112]],1.1)
   }else{
    for(let k=0;k<(slot===3?3:2);k++){
     const p=[s*(22+18*k),-12+shift+k*6,-123+k*8],v=[s*5,0,-11]
     pin(titan,p,add(p,...v),9-k*1.6)
     pin(black,add(p,...v),add(p,s*6,0,-13),8-k*1.6)
     pin(lens,add(p,s*6,0,-13),add(p,s*7,0,-15),6-k*1.35)
    }
   }
   sidepanel(face,[[2,3,-130],[6,23,-132],[50,39,-111],[86,39,-66],[84,19,-69],[53,11,-111],[12,-6,-132]],2)
   if(slot===2||slot===5||slot===4){
     sidepanel(0x1b2c36,[[0,-10,-139],[44,3,-122],[76,16,-91],[81,-14,-85],[60,-34,-111],[24,-40,-134],[0,-35,-139]],2)
     sidepanel(side?0xe07536:slot===4?0x54b9d0:0x64aaaf,[[0,-13,-143],[43,-1,-127],[75,11,-95],[74,-9,-98],[52,-29,-119],[22,-35,-138],[0,-28,-143]],1)
     path(side?0xffb177:0xc2ffff,[[s*20,-14,-144],[s*42,-8,-133],[s*66,1,-111]],1.55)
   }
   if(slot===1||slot===9){
     sidepanel(gloss,[[52,56,-97],[85,69,-27],[98,35,14],[99,13,-18],[83,25,-76]],2.3)
     sidepanel(face,[[58,53,-97],[81,67,-40],[101,40,-1],[97,23,-42],[87,27,-68]],2)
     path(steel,[[s*65,45,-96],[s*86,38,-70],[s*98,34,-50]],1.1)
   }
   if(slot===6||slot===9||slot===7){
     pin(gloss,[s*84,-42,18],[s*102,-42,23],21,17,10)
     for(let l=0;l<2;l++)pin(l?steel:rim,[s*(103+l*3),-42,23],[s*(106+l*3),-42,23],14-l*6)
   }
   if(brow){
    sidepanel(ink,[[1,8,-132],[3,84,-100],[37,111,-57],[69,84,-67],[64,45,-101],[22,15,-133]],2)
    sidepanel(face,[[4,5,-135],[9,62,-125],[6,92,-101],[47,104,-72],[70,60,-100],[47,29,-126]],3,12)
    sidepanel(mix(c,ink,.45),[[15,82,-92],[53,70,-81],[50,79,-76],[20,93,-81]],1)
   }
   sidepanel(quiet?steel:mix(face,gloss,.26),[[81,43,-57],[70,83,-35],[72,86,41],[85,37,65],[102,23,15],[100,34,-24]],3)
   sidepanel(ink,[[88,21,-35],[101,23,32],[83,-39,53],[75,-62,7],[84,-52,-29]],3)
   for(const [a,b,r,col] of [[84,100,27,steel],[100,104,21,black],[104,107,16,c],[107,109,8,ink],[109,110,4,light]]){
     pin(col,[s*a,-14,6],[s*b,-14,6],r,r,10)
   }
   if([0,4,8].includes(slot)||slot===6&&s>0){
     const ht=slot===4?117:slot===0?146:163
     sidepanel(steel,[[93,11,11],[100,46,28],[93,ht,96],[84,64,75],[82,-4,53]],4)
     sidepanel(c,[[98,17,21],[105,51,43],[98,ht-16,92],[92,44,69]],2)
   }
   // Ear seal plumbing, worn metal fasteners, rear ventilation.
   for(let j=0;j<2;j++){
     path(j?titan:ink,[[s*(72+j*5),-56,-43],[s*(83+j*5),-69,-10],[s*(82+j*5),-76,21],[s*(61+j*5),-68,58]],j?3.1:6)
   }
   sidepanel(quiet?c:slate,[[48,15,109],[85,7,68],[74,-48,63],[39,-63,92]],3)
   for(let j=0;j<3;j++)path(j===0?light:black,[[s*48,-1-j*12,109-j*2],[s*71,4-j*12,90-j*2]],2.9)
   if(wide||slot===6)for(let y of [0,10,20]){
     sidepanel(ink,[[72,58-y,-86],[89,56-y,-64],[91,49-y,-64],[75,52-y,-85]],.6,15)
   }
 }
 shield(ink,[[0,-10,-124],[18,-27,-126],[41,-51,-117],[38,-77,-122],[25,-108,-109],[0,-121,-102],[-25,-108,-109],[-38,-77,-122],[-41,-51,-117],[-18,-27,-126]],3)
 shield(wide?face:steel,[[0,-16,-135],[23,-41,-135],[18,-57,-138],[0,-48,-147],[-18,-57,-138],[-23,-41,-135]],2)
 for(let j=0;j<3;j++){
  const z=-139+j*4,y=-57-j*12
  path(j===0?steel:slate,[[-18,y-3,z+7],[0,y,z],[18,y-3,z+7]],1.9)
 }
 shield(wide?c:titan,[[-32,-84,-121],[0,-95,-126],[32,-84,-121],[24,-109,-116],[0,-122,-104],[-24,-109,-116]],3)
 const strip=slot===7?bone:slot===4?rim:quiet?slate:ink
 if(slot!==1&&slot!==2){
  const ridge=[[78,-100,11],[101,-81,14],[118,-48,16],[125,0,17],[123,47,18],[111,77,22],[77,108,23]]
  for(let i=1;i<ridge.length;i++){
   const [y,z,w]=ridge[i-1],[Y,Z,W]=ridge[i]
   shield(strip,[[-w,y,z],[-W,Y,Z],[W,Y,Z],[w,y,z]],1.5,10)
  }
 }
 if(slot===8||slot===5){
   const cape=slot===5?0xd7dbce:0x34433c
   loft(cape,[[26,109,134,2,19,-13],[47,109,130,8,10],[85,96,115,11,12],[120,64,84,10,9],[134,28,57,8],[136,6,12,0]],14)
   if(slot===5){
     const tape=[[24,-149],[46,-133],[84,-117],[118,-86],[135,-49],[139,8],[134,60],[119,87],[84,126]]
     for(let i=1;i<tape.length;i++){
       const [y,z]=tape[i-1],[v,w]=tape[i]
       shield(0x28755c,[[-14,y,z],[-14,v,w],[14,v,w],[14,y,z]],1.8,4)
     }
   }
   for(const i of [-1,1]){
     shield(cape,[[i*95,58,-84],[i*104,48,66],[i*116,-99,93],[i*137,-129,-49],[i*104,-50,-72]],4,14)
     for(let j=0;j<2;j++)path(titan,[[i*(81+j*8),28,-108+j*12],[i*(97+j*8),-46,-78+j*12],[i*(126+j*6),-119,-57+j*15]],2.9)
   }
 }
 shield(ink,[[-40,67,96],[40,67,96],[42,1,113],[32,-51,102],[-32,-51,102],[-42,1,113]],3)
 for(let i=0;i<5;i++)pin(i===1?lens:slate,[-24,40-12*i,116],[24,40-12*i,116],3.5)
 if([1,2,5,7].includes(slot)){
  const peak=slot===2||slot===5
  if(peak)shield(face,[[-95,35,-44],[-100,27,-131],[-57,19,-159],[48,19,-159],[100,27,-131],[95,35,-44]],4)
  pin(black,[-93,4,19],[-115,72,56],8,5)
  pin(steel,[-115,72,56],[-122,135,83],3,1.3)
 }
 if(slot===9){
  for(let i=0;i<3;i++)pin(slot===8?rim:titan,[-24+i*23,102,-59],[-24+i*23,122,7],5,4)
 }
 return h
}
