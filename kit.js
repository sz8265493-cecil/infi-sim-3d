import * as T from 'three'

const Y=new T.Vector3(0,1,0)
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const between=(a,b,t)=>a.clone().lerp(b,t)
const signed=(u,p)=>Math.sign(u)*Math.abs(u)**p

// Sections: local height, half-width, half-depth, fore/aft and lateral offsets.
// Hard shells keep their planar normals. The textile lining uses shared normals.
export function tooling(group,mesh){
  function form(g,color,rows,n=10,exponent=.88,hard=false){
    const xyz=[],ix=[]
    for(let j=0;j<rows.length;j++){
      const [y,w,d,z=0,x=0]=rows[j]
      for(let k=0;k<n;k++){
        const a=(k+.5)*2*Math.PI/n
        xyz.push(x+w*signed(Math.sin(a),exponent),y,z+d*signed(Math.cos(a),exponent))
        const l=n*j+k,r=n*j+(k+1)%n
        if(j)ix.push(l-n,r-n,l,r-n,r,l)
        if(k>0&&k<n-1){
          if(!j)ix.push(0,r,l)
          if(j===rows.length-1)ix.push(j*n,l,r)
        }
      }
    }
    let geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setIndex(ix)
    geo.computeVertexNormals()
    // Keep the top and bottom cuts flat. Elsewhere interpolate the ring
    // normals, retaining a trace of the plane on forged, angular shells.
    geo=geo.toNonIndexed()
    const normal=geo.attributes.normal,vertex=geo.attributes.position
    const a=v(),b=v(),c=v(),face=v(),smooth=v()
    for(let i=0;i<vertex.count;i+=3){
      a.fromBufferAttribute(vertex,i)
      b.fromBufferAttribute(vertex,i+1).sub(a)
      c.fromBufferAttribute(vertex,i+2).sub(a)
      face.crossVectors(b,c).normalize()
      const weight=Math.abs(face.y)>.97?1:hard?.28:.035
      for(let j=i;j<i+3;j++){
        smooth.fromBufferAttribute(normal,j).lerp(face,weight).normalize()
        normal.setXYZ(j,smooth.x,smooth.y,smooth.z)
      }
    }
    return mesh(g,geo,color,0,0,0)
  }
  function shell(g,col,rows,n=10,exp=.68){return form(g,col,rows,n,exp,true)}
  function bar(g,col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const m=mesh(g,new T.BoxGeometry(w,h,d),col,x,y,z)
    m.rotation.set(rx,ry,rz)
    return m
  }
  function bone(parent,start,end){
    const g=group(parent,...start.toArray())
    g.quaternion.setFromUnitVectors(Y,end.clone().sub(start).normalize())
    return g
  }
  function pin(g,col,p,q,r,t=r,n=8){
    const a=v(...p),b=v(...q)
    const m=mesh(g,new T.CylinderGeometry(t,r,a.distanceTo(b),n),col,...between(a,b,.5).toArray())
    m.quaternion.setFromUnitVectors(Y,b.sub(a).normalize())
    return m
  }
  function line(g,col,points,r,steps=7,sides=5){
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)))
    return mesh(g,new T.TubeGeometry(curve,steps,r,sides,false),col,0,0,0)
  }
  // Front profile (X,Y), or side profile (distance toward the muzzle,Y).
  function plate(g,col,x,y,z,outline,depth,bevel=.004,side=false){
    const path=new T.Shape(outline.map(([u,h])=>new T.Vector2(u,h)))
    const geo=new T.ExtrudeGeometry(path,{depth,bevelEnabled:bevel>0,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel,steps:1})
    geo.translate(0,0,-depth/2)
    const m=mesh(g,geo,col,x,y,z)
    if(side)m.rotation.y=Math.PI/2
    return m
  }
  return {group,mesh,form,shell,bar,bone,pin,line,plate}
}

// Weapon local origin is the rear face of the butt pad. The ballistic axis is
// local -Z. Both grip shapes and both wrist targets use this same coordinate frame.
export function carbine(g,length,key,slot,p,tools){
  const {bar,pin,plate,group,line,shell}=tools
  const {ink,steel,alloy,c,rim,light,dark}=p
  const heavy=key==='hmg',compact=key==='combi',fast=key==='spitfire',precision=slot===3||slot===9
  const grip=heavy?(slot===3?.449:.471):compact?.422:.441
  const handguard=Math.min(length-.132,heavy?.721:compact?.594:.658)
  const casing=heavy?steel:slot===6||slot===5?alloy:c
  const profile=(color,points,width,x=0,r=.003)=>plate(g,color,x,0,0,points,width,r,true)
  const coax=(color,start,end,r,t=r,y=0,n=10)=>pin(g,color,[0,y,-start],[0,y,-end],r,t,n)
  // Heel, comb and skeletonized shoulder stock.
  profile(ink,[[0,.018],[.023,.039],[.041,.034],[.057,-.076],[.031,-.106],[.012,-.103]],.049)
  profile(dark,[[.024,.027],[.205,.036],[.241,.008],[.167,-.031],[.1,-.035],[.052,-.084]],.042)
  profile(steel,[[.048,.026],[.071,.044],[.16,.042],[.197,.027],[.166,.016],[.053,.014]],.052)
  pin(g,ink,[0,-.081,-.041],[0,-.031,-.224],.012,.011)
  // Upper and lower receivers, with a separate, swept pistol grip.
  profile(ink,[[.163,.032],[.209,.051],[.466,.046],[.51,.015],[.498,-.038],[.41,-.048],[.384,-.084],[.309,-.087],[.294,-.039],[.209,-.032],[.173,-.021]],.064)
  profile(dark,[[.174,.035],[.213,.052],[.439,.052],[.46,.03],[.418,-.015],[.254,-.015],[.23,-.026],[.173,-.016]],.076)
  profile(ink,[[.219,-.02],[.261,-.024],[.236,-.145],[.196,-.142],[.205,-.105]],.035)
  line(g,steel,[[0,-.041,-.288],[0,-.07,-.288],[0,-.076,-.276],[0,-.076,-.24]],.005,5)
  pin(g,ink,[0,-.039,-.273],[0,-.063,-.264],.004)
  for(let s of [-1,1]){
    profile(steel,[[.197,.026],[.232,.038],[.383,.035],[.401,.016],[.388,-.006],[.295,-.006],[.28,.006],[.207,.006]],.004,s*.04,.001)
    bar(g,ink,s*.044,.018,-.321,.004,.019,.116)
    bar(g,alloy,s*.046,.018,-.347,.003,.011,.059)
    bar(g,light,s*.043,.018,-.224,.004,.007,.025)
    for(let j=0;j<3;j++)pin(g,ink,[s*.039,.003,-.402-j*.018],[s*.044,.003,-.402-j*.018],.005)
  }
  // Rail and magnified optic or reflex sight.
  bar(g,ink,0,.054,-.368,.039,.014,.324)
  for(let j=0;j<13;j++)bar(g,steel,0,.066,-.218-j*.025,.046,.007,.014)
  profile(dark,[[.237,.069],[.325,.069],[.306,.1],[.244,.098]],.042)
  if(precision||heavy||slot===1){
    const stop=precision?.439:.366
    coax(ink,.18,stop,.022,.022,.099)
    coax(dark,.179,.223,.029,.028,.099)
    coax(steel,stop-.051,stop,.025,.034,.099)
    coax(ink,stop,stop+.009,.034,.034,.099)
    coax(light,stop+.009,stop+.01,.025,.025,.099)
    pin(g,dark,[0,.118,-.275],[0,.137,-.275],.015)
    pin(g,steel,[-.037,.1,-.275],[.037,.1,-.275],.013)
  }else{
    profile(steel,[[.248,.087],[.262,.116],[.283,.116],[.296,.085]],.043)
    bar(g,light,0,.102,-.291,.032,.019,.005,-.33)
  }
  // Composite heat shroud around the barrel. Wide inset cutouts read from
  // either side, including the camera angle used for an incoming response.
  const h=handguard
  profile(dark,[[.417,.026],[.448,.05],[h-.032,.042],[h,.013],[h,-.018],[h-.033,-.046],[.445,-.048],[.414,-.024]],.068)
  for(let s of [-1,1]){
    profile(casing,[[.427,.029],[.465,.052],[h-.038,.047],[h-.01,.024],[h-.028,.003],[.475,-.002]],.007,s*.038)
    for(let j=0;j<(heavy?7:4);j++)bar(g,ink,s*.044,.025,-(.482+j*.027),.005,.021,.013,.35)
    bar(g,alloy,s*.037,-.017,-(h+.46)/2,.009,.006,h-.466)
  }
  bar(g,ink,0,-.046,-grip,.046,.018,.125)
  profile(dark,[[grip-.021,-.039],[grip+.018,-.042],[grip+.013,-.148],[grip-.022,-.143]],.033)
  if(heavy){
    profile(ink,[[.307,-.059],[.4,-.059],[.43,-.092],[.438,-.18],[.323,-.184],[.304,-.148]],.113)
    for(const s of [-1,1]){
      profile(dark,[[.316,-.079],[.401,-.078],[.422,-.1],[.425,-.165],[.334,-.166],[.317,-.141]],.006,s*.06)
      for(let j=0;j<4;j++)bar(g,steel,s*.065,-.125,-.349-j*.02,.005,.065,.006,.12)
    }
    for(let j=0;j<6;j++)pin(g,0xbc8743,[.064,-.094,-.32-j*.016],[.067,-.045,-.32-j*.016],.006,.005,6)
    coax(steel,.581,h+.111,.018,.012,-.04)
    if(slot===0||slot===4)for(let s of [-1,1])pin(g,ink,[s*.032,-.013,-.585],[s*.035,-.055,-h-.119],.009)
  }else if(fast){
    // Forward-canted, double-depth cassette and bridge give the Spitfire a
    // squat silhouette without changing grip or firing origin.
    profile(ink,[[.291,-.039],[.366,-.042],[.396,-.169],[.32,-.194]],.096)
    for(const s of [-1,1]){
      profile(c,[[.306,-.079],[.362,-.071],[.382,-.157],[.337,-.172]],.008,s*.049)
      for(let j=0;j<3;j++)bar(g,ink,s*.055,-.098-j*.022,-.344-j*.006,.005,.008,.04,-.276)
      line(g,dark,[[s*.034,.046,-.399],[s*.042,.084,-.451],[s*.041,.079,-.583],[s*.024,.021,-.666]],.013,7)
    }
    coax(steel,.481,h+.04,.025,.018,-.039)
  }else{
    profile(ink,[[.309,-.065],[.378,-.066],[.39,-.122],[.42,-.185],[.362,-.208],[.326,-.15]],.046)
    for(let j=0;j<3;j++)bar(g,j===2?steel:dark,0,-.116-j*.036,-.354-j*.016,.051,.01,.074,-.35)
    if(slot===6){
      coax(ink,.508,h+.094,.032,.028,-.055)
      coax(alloy,h+.041,h+.076,.031,.031,-.055)
      coax(0x47756d,h+.093,h+.096,.02,.02,-.055)
    }
  }
  coax(ink,h-.014,length-.035,.021,.014)
  coax(steel,h-.004,h+.037,.031,.025)
  const brake=precision?.142:compact?.066:fast?.094:.117
  if(heavy){
    const start=h+.033,end=length-brake-.015
    if(end-start>.045){
      for(let k=0;k<5;k++)coax(steel,start+k*(end-start)/5,start+.008+k*(end-start)/5,.023)
    }
  }
  coax(dark,length-brake,length-.014,precision?.032:.029,.03)
  coax(steel,length-brake-.012,length-brake+.006,.029,.033)
  coax(ink,length-.014,length,.031,.032)
  coax(0x04090d,length,length+.001,.022)
  for(let s of [-1,1])for(let j=0;j<(precision?2:3);j++)bar(g,ink,s*.029,.002,-length+.027+j*.015,.004,.02,.008)
  bar(g,rim,0,.052,-h+.046,.036,.005,.016)
  return gloves(g,grip,p,tools)
}

export function gloves(g,grip,p,tools){
  const {bar,plate,group,line,shell}=tools
  const {dark,steel,alloy}=p
  // Gloves wrap both grips. Palm, back plate, folded fingers, and a separate
  // index finger through the trigger guard keep the wrists visibly continuous.
  const wrists=[]
  for(const s of [-1,1]){
    const d=s<0?grip:.231
    const palm=group(g,0,-.095,-d)
    shell(palm,dark,[[-.05,.02,.028,0,s*.021],[-.029,.025,.038,0,s*.024],[.027,.026,.037,0,s*.022],[.045,.019,.027,0,s*.018]],8)
    plate(palm,steel,s*.047,0,.004,[[-.026,-.02],[-.02,.028],[.012,.029],[.024,.011],[.017,-.031],[-.011,-.034]],.006,.002,true)
    for(let j=0;j<4;j++){
      const y=-.035+.022*j
      const index=j===3&&s>0
      line(palm,j===3?steel:dark,[[s*.036,y,.002],[s*.031,y,-.023],[s*.008,y+.002,index?-.041:-.032],[-s*.018,y+.004,index?-.039:-.021],[-s*.023,y+.004,index?-.026:-.006]],.009,5,6)
      bar(palm,j===3?alloy:steel,s*.032,y,-.02,.016,.014,.018,0,s*.49)
    }
    line(palm,dark,[[s*.032,.012,.023],[s*.011,.031,.032],[-s*.018,.03,.018],[-s*.026,.016,-.004]],.012,5,6)
    wrists.push(v(s*.034,-.103,-d+.032).applyQuaternion(g.quaternion).add(g.position))
  }
  return wrists
}
