import {architecture} from './architecture.js'
import {pavement} from './pavement.js'
import {offboard} from './offboard.js'
import {drawStairs,planStairs} from './stairs.js'

// x and y are tabletop coordinates. Local +z is the front of each storefront.
// Angles in the plan are in degrees and follow Three's positive Y rotation.
export function harbor(kit){
 const {T,scene,geo,group,box,cyl,mesh,ring}=kit
 const build=architecture(kit),footprints=[],walls=[],pi=Math.PI
 const steel=0x425363,bronze=0x975f37,alu=0xa8b6b8,ink=0x1b2a37,ice=0x77eeef
 const ivory=0xe8d9af,brass=0xe9ae3e,verdigris=0x277e80,red=0xaf3935,navy=0x384b62
 box(geo,ink,0,-.88,0,49.04,1.42,49.04)
 // Depth is encoded once. Rendering, pathing and the rules see the same footprint.
 function place(type,x,y,w,d,h,degrees){
   const rot=degrees*pi/180
   const p=group(geo,x,0,y);p.rotation.y=rot
   const id=type+'-'+(walls.length+1)
   footprints.push({type,x,y,w,d,h,rot,id})
   walls.push({id,kind:type,height:h,x:x-w/2,y:y-d/2,w,h:d,tall:h>1.4,cx:x,cy:y,cs:Math.cos(rot),sn:Math.sin(rot),rot})
   return p
 }
 let count=0
 const tower=(x,y,w,d,h,angle)=>{
   const p=place('building',x,y,w,d,h,angle)
   walls.at(-1).name=build(p,w,d,h,++count)
 }
 // Commercial spine aligned to the diagonal tram road. The western quays
 // run on an orthogonal grid. Keep a clear strip in the drill deployment.
 tower(14,5,5.92,4.95,5.55,189)
 tower(-5.88,5.91,5.06,4.45,3.12,155)
 tower(-16.07,17.38,5.89,4.95,5.6,165)
 tower(6.55,18.72,5.06,4.96,3.29,153)
 tower(-20.3,.52,4.12,5.34,3.12,83)
 tower(17.04,19.94,5.8,4.42,5.35,199)
 tower(-14,-5,5.92,4.95,3.34,9)
 tower(5.88,-5.91,5.06,4.45,5.07,-25)
 tower(16.07,-17.38,5.89,4.95,5.6,-15)
 tower(-6.55,-18.72,5.06,4.96,3.29,-27)
 tower(20.3,-.52,4.12,5.34,5.08,-97)
 tower(-17.04,-19.94,5.8,4.42,3.33,19)
 // Perimeter rail, recessed hazard chevrons, berthing lights, service panels.
 for(let i=0;i<4;i++){
  const edge=group(geo);edge.rotation.y=i*pi/2
  box(edge,steel,0,-.26,24.28,49.08,.58,.54)
  for(let k=-6;k<6;k++){
   const x=k*4+2
   box(edge,ink,x,.03,24.24,3.96,.08,.46)
   box(edge,alu,x,.073,24.41,3.46,.025,.04)
   box(edge,brass,x,.073,24.074,3.92,.021,.048)
   box(edge,navy,x,-.69,24.54,3.79,.97,.13)
   box(edge,ink,x,-.63,24.62,3.41,.58,.1)
   box(edge,alu,x,.107,24.26,.46,.13,.32)
   box(edge,i%2?brass:ice,x,.18,24.26,.36,.04,.19)
   for(let s of [-1,1]){
    box(edge,steel,x+s*1.78,-.65,24.72,.22,1.46,.32)
    box(edge,brass,x+s*1.78,-.32,24.91,.21,.39,.09)
    for(let m=0;m<3;m++)box(edge,brass,x+s*(1.18+m*.231),.08,24.25,.102,.02,.29,.48)
   }
  }
 }
 // Air condensers, cargo hulls, municipal planters and armored service carts.
 function freight(p,w,d,h,c){
   box(p,ink,0,h*.5,0,w-.07,h-.08,d-.06)
   box(p,c,0,h*.51,0,w-.19,h-.19,d)
   for(let t of [-1,1]){
    box(p,steel,0,h*.5+t*(h*.5-.052),0,w,.104,d+.02)
    for(let j of [-1,1]){
     box(p,steel,t*(w*.5-.066),h*.5,j*(d*.5-.06),.132,h,.12)
     box(p,ivory,t*(w*.5-.066),h*.8,j*(d*.5-.06),.139,.11,.145)
    }
    const n=Math.max(3,Math.floor(w/.28))
    for(let j=1;j<n;j++)box(p,c,(j/n-.5)*w,h*.5,t*d/2,.097,h-.255,.057)
    for(let j=0;j<2;j++)box(p,alu,t*w*.5,h*.5,(j-.5)*d*.45,.052,h*.68,.063)
    box(p,ink,t*w*.275,h*.52,t*d*.51,.57,.314,.062)
    box(p,brass,t*w*.275,h*.54,t*(d*.51+.042),.49,.21,.025)
    for(let j=0;j<3;j++)box(p,ink,t*w*.275+(j-1)*.132,h*.54,t*(d*.51+.059),.06,.21,.019).rotation.z=-.29
   }
   box(p,c,0,h-.032,0,w-.33,.085,d-.3)
   for(let j of [-1,1])box(p,ivory,j*w*.33,h+.025,0,.108,.035,d)
 }
 function vent(p,w,d,h){
   box(p,steel,0,h/2,0,w,h,d)
   const n=Math.max(1,Math.floor(w/d))
   for(let s of [-1,1]){
    box(p,ink,0,h/2,s*d*.5,w-.12,h-.18,.028)
    for(let j=0;j<5;j++)box(p,alu,0,.2+j*(h-.32)/5,s*(d*.5+.03),w-.16,.048,.083)
   }
   for(let j=0;j<n;j++){
    const x=(j+.5-n/2)*w/n,r=Math.min(d,w/n)*.426
    cyl(p,alu,x,h,0,r,.011,16);cyl(p,ink,x,h+.008,0,r*.88,.008,16)
    for(let k=0;k<5;k++)box(p,steel,x,h+.015,0,r*1.72,.009,.039,k*pi/5)
    cyl(p,brass,x,h+.021,0,r*.26,.011,8)
   }
 }
 const leaf=new T.IcosahedronGeometry(1,0)
 function hedge(p,w,d,h){
   box(p,steel,0,.28,0,w,.56,d)
   for(let s of [-1,1]){
    box(p,ivory,0,.37,s*d*.49,w-.14,.29,.062)
    box(p,verdigris,0,.54,s*d*.49,w,.065,.076)
   }
   for(let j=0;j<w*5;j++){
    let m=mesh(p,leaf,[0x517044,0x61935c,0xa4b250,0x2c6550][j%4],(j/w/5-.5)*(w-.49),.67+Math.sin(j*5)*.07,Math.sin(j*11)*.18)
    m.scale.set(.281,h*.23,.29);m.rotation.y=j*2.37
   }
   // A flat maintenance grate bears the base instead of floating it on leaves.
   for(let i=-2;i<=2;i++)box(p,steel,0,h-.022,i*d*.23,w,.044,.052)
   for(let i=-3;i<=3;i++)box(p,alu,i*w*.159,h-.016,0,.047,.032,d)
 }
 function hauler(p,w,d,h){
   box(p,ink,0,.31,0,w-.1,.42,d-.16)
   box(p,brass,0,.55,0,w,.27,d)
   box(p,navy,w*.29,.788,0,w*.26,.36,d-.14)
   box(p,brass,0,h-.032,0,w,.064,d)
   for(let j=-2;j<=2;j++)box(p,navy,j*w*.18,h,0,.074,.014,d*.83)
   box(p,ivory,-w*.15,.793,0,w*.54,.29,d-.24)
   for(let j of [-1,0,1])box(p,bronze,-w*.15+j*w*.2,.81,0,.12,.31,d-.19)
   for(let s of [-1,1]){
    for(let j of [-1,1]){
     const x=j*w*.327
     cyl(p,ink,x,.255,s*(d/2-.079),.255,.196,12).rotation.x=pi/2
     cyl(p,alu,x,.255,s*d/2,.158,.08,12).rotation.x=pi/2
    }
    box(p,ice,w*.5,.531,s*d*.31,.02,.125,.22)
   }
 }
 for(let s of [-1,1]){
   function item(x,z,w,d,h,r,fn,c){
     const g=place('crate',s*x,s*z,w,d,h,r+(s===1?0:180))
     fn(g,w,d,h,c)
   }
   item(10.85,11,3.65,1.86,2,20,freight,s===1?verdigris:red)
   // At standard deployment the near edge touches a 25 mm base at y = 12.6.
   const coverRow=12.6-.5-12.5/25.4-.000001
   item(-11.12,coverRow,3.68,1,1,0,hauler)
   item(-6.35,14.7,3.86,1.94,2,-22,freight,s===1?navy:bronze)
   item(18.34,13.91,3.84,1,1,0,vent)
   item(20.36,7.38,3.2,1.93,2,28,freight,red)
   item(-18.95,9.33,4,1,1,27,hedge)
   item(11.66,20.32,3.36,1.74,2,-14,freight,verdigris)
   item(-2.8,17,3,1,1,0,vent)
   item(4,coverRow,3,1,1,0,hedge)
   item(-12.9,1.22,3,1,1,8,vent)
   item(16.05,.78,1.83,.97,1,9,hedge)
   item(2.18,14.07,1.94,1,1,0,freight,red)
   item(3.56,6.33,3.12,1.01,1,-23,freight,brass)
   item(-9.49,8.91,2.62,1,1,27,freight,navy)
   item(7.8,1.68,3.48,1.19,1,24,hauler)
   item(-3.98,.38,1.69,1,.93,23,vent)
   item(1.42,3.7,1.57,.88,.91,-15,hedge)
   item(-17.86,5.77,1.98,1.41,1.86,15,freight,navy)
   item(21.4,16.92,3.05,1,1,71,vent)
   item(-21.82,14.39,2.86,1,1,72,freight,red)
 }
 pavement({T,scene,footprints})
 // The older 4v4 and rescue scenes retain their published lanes.
 walls.stairs=['#basic','#basic4','#classic','#drill','#peek','#rescue'].includes(globalThis.location?.hash)?[]:planStairs(walls)
 for(const stair of walls.stairs)drawStairs(geo,stair,kit)
 offboard(kit)
 // Relay platform and animated signal. The center post has a 0.64" solid radius.
 cyl(geo,ink,0,.026,0,2.82,.052,64);cyl(geo,steel,0,.062,0,2.56,.052,64)
 for(let i=0;i<48;i++){
   const a=i*pi/24, x=Math.sin(a),z=Math.cos(a)
   box(geo,i%3?alu:brass,2.687*x,.058,2.687*z,i%3?.051:.21,.04,i%3?.119:.226,a)
   if(i%6===0)box(geo,ink,x*1.565,.09,z*1.565,.083,.013,1.74,a)
 }
 ring(scene,0xffd35c,0,.096,0,2.555,.047)
 ring(scene,0xfac25d,0,.104,0,1.39,.028)
 cyl(geo,ink,0,.17,0,.64,.23,12)
 cyl(geo,brass,0,.33,0,.51,.18,12)
 cyl(geo,ink,0,.49,0,.435,.21,12)
 for(let j=0;j<3;j++)ring(scene,0x7bffff,0,.628+j*.1,0,.39-.03*j,.025)
 const beacon=mesh(scene,new T.OctahedronGeometry(.422),brass,0,1.3,0)
 beacon.material=new T.MeshBasicMaterial({color:0xffcd39})
 const wire=new T.Mesh(new T.OctahedronGeometry(.539),new T.MeshBasicMaterial({wireframe:true,color:0xfffcce}))
 beacon.add(wire)
 return {walls,beacon,footprints}
}
