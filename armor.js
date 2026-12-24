import {mountInfantry,rifleKit} from './loadouts18.js'
import {armorPiece,articulate} from './stride.js'
import * as T from 'three'
import {helmet} from './helmet.js'
import {seaLeg,seaCore,seaGun,seaArm} from './marine.js'
import {v,tooling,carbine} from './kit.js'
import {actuatorLeg,actuatorArm,chassis} from './actuator.js'
import {medicalPack,medicalBadge,mediKit,fieldSkirt} from './field-kit.js'

// Independent silhouettes. Columns: stance width, stride, hip height, torso
// rotation, butt height, firing elbow flare, shell size, gun cant.
const pose=[
  [.221,.194,.873,.295,1.423,.63,1.035, .03],
  [.151,.288,.816,.375,1.428,.43,.94,-.05],
  [.157,.148,.909,.162,1.356,.22,.78,.08],
  [.248,.157,.784,.266,1.414,.59,1.02,.06],
  [.201,.201,.881,.225,1.402,.82,1,-.08],
  [.168,.261,.786,.411,1.321,.29,.775,.11],
  [.194,.162,.895,.191,1.412,.45,.92,-.12],
  [.205,.261,.826,.34,1.416,.63,1.01,-.04],
  [.168,.24,.857,.293,1.37,.38,.91,.123],
  [.211,.138,.877,.202,1.417,.57,.87,-.1]
]
// Different weight transfers, looking over the sights from the shoulder.
const balance=[
  [-.021,.045,.191,-.042],[-.072,-.025,.225,.055],[.033,.036,.117,-.036],
  [-.064,.056,.281,.097],[.052,.06,.145,-.059],[-.06,-.03,.272,.089],
  [.031,.047,.137,-.053],[-.066,-.023,.213,.031],[-.045,.023,.194,.109],[.033,.084,.209,-.079]
]
// Cold ceramic shells, naval blue, graphite undersuit. The warm force uses
// mineral ochres, dark jade, patinated brass and ivory unit markings.
const enamel=[0xc77925,0xa75c28,0xb77430,0x333d41,0x426651,0xd9dbcc,0x7b958a,0xca8029,0xb86130,0x637153]
const opposed=[0x285577,0x264b68,0x426987,0x233c58,0x294965,0x426786,0x202d3c,0x314e6b,0x315878,0x3c6079]
const porcelain=[0xe4e5db,0xb8cbd2,0x90b3c4,0xcdd7d6,0xdcdfd9,0xe5e5d8,0x738da0,0xcbd3d3,0x96aeb9,0xabc3ce]
const edge=[0xe9ad53,0xc8ae77,0xdfa259,0xbc7236,0xd79345,0xd98939,0x9fcac3,0xe3b365,0xcad3c6,0xdc8d39]
const twill=[0x343c39,0x2d4539,0x454f45,0x222b32,0x393c3a,0x3d5748,0x263236,0x40332f,0x303f39,0x404c40]
const signs=[-1,1]

// This origin follows the actor's side of the screen in the existing shot FX.
// Lead, right offset and height are in tabletop inches, by tactical role.
const muzzle=[[.90,.027,1.25],[.80,.164,1.33],[.77,-.03,.99],[.91,.13,1.10]]

export function suit({group,mesh,batch,root,body,i,slot=i,side,key,legs,paint,frame}){
  const tools=tooling(group,mesh)
  const {form,shell,bar,bone,pin,line,plate}=tools
  const station=side?[4,3,6,0,7,8,2,1,9,5][slot]:slot
  const [spread,stride,hips,twist,stockY,flare,size,cant]=pose[station]
  const [shift,recoil,lean,bank]=balance[station]
  const c=paint?.[0]??(side?opposed[slot]:enamel[slot]),rim=paint?.[1]??(side?porcelain[slot]:edge[slot])
  const light=slot===5?0x62e8c2:side?0xff8153:0x60e5cc
  const ink=0x141c23,dark=0x29353c,steel=0x536775,alloy=0x87949b
  const soft=side?0x263748:twill[slot],web=side?0x536070:slot===2?0x857253:0x505b53
  const heavy=(side?[0,1,3,4,7]:[0,1,3,4,6,7]).includes(slot)
  const scout=(side?[2,9]:[2,5,9]).includes(slot)
  const kit={ink,dark,steel,alloy,c,rim,light,soft,web,slot,trim:rim,side}
  const center=v(shift,hips,recoil)
  const stance=group(body,0,0,0)
  stance.rotation.set(-lean,0,bank)
  stance.position.copy(center).sub(v(0,.926,0).applyQuaternion(stance.quaternion))
  // Legs rotate at the hip, with the knee and ankle preserved in the rest pose.
  for(const s of signs){
    const hip=v(.101*s,0,s*stride*.16).applyQuaternion(stance.quaternion).add(center)
    const leg=group(root,...hip.toArray());legs.push(leg)
    const ankle=v(s*spread+.016*bank,.09,s*stride+.02).sub(hip)
    const axis=ankle.clone().normalize(),out=v(s*(s>0?.54+twist:.105+twist*.23),0,-1)
    out.addScaledVector(axis,-out.dot(axis)).normalize()
    const k=(.451**2-.416**2+ankle.lengthSq())/(2*ankle.length())
    const knee=axis.multiplyScalar(k).addScaledVector(out,Math.sqrt(Math.max(.001,.451**2-k**2)))
    const thigh=bone(leg,knee,v()),calf=bone(leg,ankle,knee)
    const L=knee.length(),K=knee.distanceTo(ankle)
    if(!side&&slot===6){
      actuatorLeg({leg,thigh,calf,knee,ankle,hip,s,L,K,p:kit,t:tools})
      articulate({leg,ankle,knee,calf,kit,s,mesh,batch,group})
      continue
    }
    form(thigh,soft,[[-.021,.06,.058],[.067,.069,.079],[.14,.079,.091],[L*.61,.092,.109],[L*.87,.091,.104,.006],[L+.006,.072,.084,.012]],12)
    form(calf,soft,[[-.012,.051,.064],[.079,.055,.063],[K*.56,.078,.092,.012],[K*.81,.075,.079],[K,.061,.069]])
    if(side)seaLeg({leg,thigh,calf,knee,ankle,hip,s,heavy,scout,p:kit,t:tools})
    else{
      for(let j=0;j<3;j++){
        const y=.034+j*.022
        shell(thigh,j===1?steel:dark,[[y,.073,.079],[y+.012,.075,.082],[y+.02,.072,.082]],8)
      }
      // Wraps have an exposed rear channel for flexion and a separate outer plate.
      if(!scout)shell(thigh,c,[[.093,.066,.048,-.038],[.134,.085,.069,-.031],[L*.61,.099,.079,-.037],[L-.075,.099,.078,-.032],[L-.051,.071,.057,-.035]])
      const guard=plate(thigh,heavy?steel:dark,s*.087,.214,-.011,
        [[-.066,-.041],[-.055,.095],[.019,.121],[.068,.077],[.056,-.092],[.013,-.107]],.016,.005,true)
      guard.rotation.z=-s*.054
      plate(thigh,heavy?c:soft,s*.102,.216,-.014,[[-.043,-.027],[-.039,.078],[.019,.093],[.052,.066],[.04,-.07],[.017,-.079]],.009,.003,true)
      bar(thigh,rim,s*.109,.238,-.02,.005,.016,.074,.19)
      pin(leg,ink,[knee.x-.071,knee.y,knee.z],[knee.x+.071,knee.y,knee.z],.078,.078,10)
      pin(leg,steel,[knee.x+s*.07,knee.y,knee.z],[knee.x+s*.082,knee.y,knee.z],.046,.041)
      pin(leg,ink,[knee.x+s*.082,knee.y,knee.z],[knee.x+s*.084,knee.y,knee.z],.024)
      const cap=group(leg,...knee.toArray());cap.rotation.y=-s*(s>0?.45:.13)
      cap.scale.setScalar(heavy?1.11:scout?.85:1)
      shell(cap,c,[[-.084,.038,.021,-.064],[-.054,.065,.038,-.067],[.027,.077,.047,-.065],[.083,.068,.026,-.063],[.092,.042,.025,-.062]],8)
      plate(cap,heavy?dark:rim,0,.019,-.109,[[-.046,.021],[0,.035],[.046,.021],[.024,-.009],[0,-.018],[-.024,-.009]],.005,.002)
      bar(cap,rim,0,.036,-.116,.046,.009,.004)
      if(!scout)shell(calf,c,[[.051,.049,.038,-.027],[.082,.066,.051,-.027],[K*.64,.081,.069,-.025],[K-.059,.078,.056,-.023],[K-.027,.061,.04,-.034]])
      plate(calf,dark,0,K*.5,scout?-.081:-.098,[[-.035,.08],[-.024,.119],[.025,.12],[.034,.081],[.018,-.086],[0,-.106],[-.018,-.086]],.009,.002).rotation.x=-.091
      legKit(thigh,calf,s,heavy,scout,slot,kit,tools)
      pin(calf,steel,[.058*s,.076,.02],[.076*s,K-.079,.018],.014,.018,7)
      pin(calf,ink,[.058*s,.084,.02],[.066*s,K*.48,.02],.017,.013,7)
      for(let j=0;j<2;j++)bar(calf,j?rim:steel,0,K-.103-j*.021,-.098,.053,.011,.009)
      for(let j=0;j<2;j++){
        const h=.025+j*.029
        shell(calf,j?dark:steel,[[h,.066,.072],[h+.01,.068,.077],[h+.02,.064,.074]])
      }
      const foot=group(leg,ankle.x,-hip.y,ankle.z);foot.name='boot';foot.rotation.y=-s*(s>0?.335+twist*.57:.068+twist*.15)
      shell(foot,ink,[[0,.066,.134,-.054],[.012,.073,.143,-.054],[.038,.073,.144,-.054],[.045,.068,.135,-.052]],12,.48)
      form(foot,dark,[[.029,.068,.139,-.052],[.063,.071,.136,-.052],[.084,.068,.111,-.032],[.126,.059,.072],[.157,.053,.065]],12,.56)
      shell(foot,scout?web:c,[[.036,.071,.064,-.136],[.055,.074,.066,-.136],[.084,.06,.057,-.126],[.094,.042,.033,-.11]],10,.61)
      for(let j=0;j<3;j++)bar(foot,steel,0,.085+j*.016,-.102+j*.016,.106,.014,.025,-.54)
      for(let j=0;j<5;j++)bar(foot,0x19232c,0,.015,.046-.046*j,.145,.02,.027)
      plate(foot,heavy?steel:web,0,.079,.078,[[-.056,.013],[-.041,.038],[.041,.038],[.056,.013],[.049,-.032],[-.049,-.032]],.013,.004)
      for(let j=0;j<2;j++)bar(foot,ink,0,.07+j*.018,.09,.062,.009,.008)
    }
    articulate({leg,ankle,knee,calf,kit,s,mesh,batch,group})
  }
  // Core fabric, flexible abdomen, plate carrier and external harness.
  const torso=group(body,0,0,0);torso.rotation.y=-twist
  if(side)seaCore({torso,body,heavy,scout,p:kit,t:tools})
  else if(slot===6)chassis({torso,body,p:kit,t:tools})
  else{
    form(torso,ink,[[.815,.1,.075],[.884,.16,.112],[.945,.172,.119],[1.082,.137,.094,-.013],[1.206,.157,.112,-.022],[1.38,.214,.133,-.039],[1.45,.197,.105,-.049],[1.506,.113,.085,-.055]],14)
    for(let j=0;j<4;j++){
      const y=1.012+j*.048,w=.144+j*.006
      shell(torso,j===3?steel:dark,[[y,w-.006,.096,-.014],[y+.026,w+.003,.112,-.016],[y+.042,w,.108,-.016]],12)
      plate(torso,j%2?steel:dark,0,y+.015,-.13-j*.005,[[-.071,.026],[.071,.026],[.048,-.009],[0,-.021],[-.048,-.009]],.015,.003)
    }
    shell(torso,scout?soft:dark,[[1.153,.149,.111,-.028],[1.231,.184,.136,-.029],[1.365,.223,.157,-.036],[1.421,.224,.142,-.048],[1.478,.171,.111,-.056],[1.507,.115,.091,-.056]],12)
    const breast=group(torso,0,1.329,-.179);breast.rotation.x=-.127
    for(const s of signs){
      const pec=group(breast,s*.005,0,-.019)
      pec.rotation.y=-s*.213
      const shape=[[-.002,.079],[.074,.12],[.153,.104],[.184,.051],[.162,-.04],[.071,-.09],[.006,-.057]].map(([x,y])=>[x*s,y])
      plate(pec,scout?soft:c,0,0,0,shape,scout?.021:.036,.008)
      plate(pec,heavy?rim:steel,s*.08,.064,-.029,[[-.057*s,-.004],[.002*s,.023],[.057*s,.008],[.015*s,.003],[-.056*s,-.019]],.003,.001)
      for(let j=0;j<3;j++)bar(pec,ink,s*(.103+j*.017),-.013+j*.008,-.029,.007,.034,.004,0,0,s*.39)
      bar(pec,light,s*.049,.006,-.03,.039,.009,.006)
      plate(torso,heavy?c:steel,s*.121,1.231,-.154,[[-.061*s,.013],[.041*s,.042],[.035*s,-.034],[-.033*s,-.063]],.025,.006).rotation.y=-s*.36
      line(torso,web,[[s*.122,1.389,-.167],[s*.127,1.466,-.125],[s*.131,1.486,-.023],[s*.144,1.439,.064]],.022,6,6)
      if(heavy){
        plate(pec,steel,0,0,-.029,[[.026,-.048],[.049,-.038],[.131,-.049],[.072,-.079]].map(([x,y])=>[s*x,y]),.005,.002)
        plate(pec,slot===4?alloy:dark,0,0,-.03,[[.014,.112],[.073,.136],[.142,.115],[.095,.089],[.062,.099],[.027,.088]].map(([x,y])=>[s*x,y]),.008,.003)
        for(const [x,y] of [[.021,.04],[.153,.054],[.103,-.053]])pin(pec,alloy,[s*x,y,-.03],[s*x,y,-.037],.006,.006,6)
        line(torso,dark,[[s*.153,1.259,-.113],[s*.172,1.18,-.09],[s*.164,1.062,-.063],[s*.131,1.005,-.077]],.021)
        for(let k=0;k<3;k++)pin(torso,steel,[s*.17,1.183-k*.044,-.093+k*.01],[s*.17,1.17-k*.044,-.09+k*.01],.025)
      }else{
        const strap=group(pec,s*.101,.005,-.029)
        strap.rotation.z=-s*.157
        bar(strap,web,0,0,0,.049,.239,.018)
        bar(strap,ink,0,.034,-.013,.059,.055,.012)
        bar(strap,alloy,0,.032,-.021,.046,.032,.007)
        bar(strap,web,0,.031,-.026,.033,.019,.006)
        for(let j=0;j<3;j++)bar(strap,dark,0,-.025-j*.025,-.012,.043,.014,.006)
      }
    }
    plate(breast,ink,0,-.04,-.051,[[-.036,.06],[0,.04],[.036,.06],[.029,-.053],[0,-.077],[-.029,-.053]],.016,.003)
    plate(breast,rim,0,-.02,-.064,[[-.014,.016],[.014,.016],[0,-.029]],.004,.001)
    shell(body,ink,[[1.429,.139,.112,-.048],[1.53,.078,.078,-.072],[1.586,.075,.065,-.083]])
    shell(body,steel,[[1.46,.153,.119,-.045],[1.5,.142,.122,-.051],[1.526,.119,.116,-.052]])
    for(let j=0;j<3;j++)pin(body,j===1?dark:ink,[0,1.523+j*.014,-.074],[0,1.534+j*.014,-.075],.082,.084,12)
    // Belt rests on the iliac crest, with a narrower articulated front flap.
    shell(torso,web,[[.936,.178,.131],[.949,.183,.136],[.998,.177,.134],[1.01,.165,.123]],12)
    plate(torso,steel,0,.97,-.139,[[-.049,.029],[.039,.029],[.052,.013],[.052,-.02],[.016,-.031],[-.043,-.029]],.02)
    bar(torso,ink,0,.973,-.155,.066,.028,.006)
    bar(torso,rim,0,.973,-.16,.034,.012,.005)
    plate(torso,dark,0,.967,.132,[[-.117,.042],[.119,.042],[.139,-.031],[.077,-.061],[0,-.083],[-.074,-.061],[-.139,-.031]],.033,.005)
    plate(torso,heavy?c:web,0,.964,.157,[[-.078,.031],[.078,.031],[.064,-.029],[0,-.05],[-.064,-.029]],.013,.003)
    for(let j=0;j<3;j++)bar(torso,j===0?rim:ink,0,.979-.016*j,.169,.084-j*.013,.007,.006)
    plate(torso,heavy?c:dark,0,.89,-.107,[[-.081,.039],[.081,.039],[.047,-.051],[0,-.091],[-.044,-.05]],.046,.005)
    if(heavy){
      plate(torso,dark,0,.892,-.136,[[-.047,.024],[.047,.024],[.035,-.032],[0,-.065],[-.03,-.034]],.008,.003)
      for(let k=0;k<3;k++)bar(torso,k===0?rim:steel,0,.897-.015*k,-.144,.054-.01*k,.007,.006)
    }
    for(const s of signs){
      const guard=group(torso,s*.178,.95,0);guard.rotation.z=s*.23
      for(let j=0;j<(heavy?3:scout?0:2);j++){
        const y=-.04-j*.052
        shell(guard,j===0?dark:c,[[y-.048,.031,.103],[y-.028,.032,.114],[y+.019,.024,.106]],8)
        bar(guard,j===0?rim:steel,.03*s,y-.024,0,.006,.009,.119)
      }
      if(heavy){
        plate(guard,dark,s*.026,-.052,0,[[-.078,.064],[.061,.064],[.116,.031],[.091,-.086],[-.026,-.117],[-.102,-.062]],.027,.006,true)
        for(let j=0;j<3;j++){
          plate(guard,j===1?steel:c,s*(.047+j*.004),-.031-j*.047,0,
            [[-.081,.014],[.054,.028],[.104,.008],[.077,-.019],[-.013,-.042],[-.079,-.025]],.008,.003,true)
        }
        bar(guard,rim,s*.061,-.08,-.046,.006,.01,.055,.178)
        pin(guard,alloy,[s*.039,.003,.04],[s*.058,.003,.04],.013)
      }else{
        pouch(torso,s*.12,1.003,.09,-s*.718,web,tools)
        if(scout)pouch(torso,s*.171,.957,0,s*1.54,web,tools)
      }
      for(let j=0;j<2;j++)pouch(torso,s*(.087+j*.053),.984,-.142+.029*j,s*.33,web,tools)
    }
    fieldGear(torso,kit,slot,tools)
  }
  if(frame)mountInfantry(frame,torso,kit,tools)
  if(slot===5)medicalPack(torso,kit,tools)
  fieldSkirt(torso,kit,tools)
  const head=helmet({group,mesh,body,slot,i,side,c,ink,steel,rim,light})
  // Tuck the chin into the raised collar. The right cheek moves toward the
  // stock while a low-ready rifle leaves the wearer looking downrange.
  const aimed=i<2,remote=!side&&slot===6
  head.position.set(remote?.013:aimed?.04:.024,remote?1.64:aimed?1.626:1.644,aimed?-.119:-.107)
  head.rotation.x+=.86*lean+(aimed?.021:-.024)
  head.rotation.y=[.117,-.04,.126,.058][i]-(side?.026:0)
  head.rotation.z-=.76*bank+(aimed?.114:.044)
  stance.add(...body.children.filter(obj=>obj!==stance))
  const top=new T.Box3().setFromObject(stance,true).max.y
  const scale=(40-3)/25.4/top
  const [lead,offset,height]=muzzle[i]
  const socket=v(.205,1.404,-.052).applyQuaternion(torso.quaternion)
  const stock=v(socket.x-(aimed?.069:.046),stockY,socket.z-(heavy?.111:scout?.078:.092))
  const muzzlePoint=v(offset,height-3/25.4,-lead).divideScalar(scale)
    .sub(stance.position).applyQuaternion(stance.quaternion.clone().invert())
  const rifle=group(body,...stock.toArray())
  rifle.quaternion.setFromUnitVectors(v(0,0,-1),muzzlePoint.clone().sub(stock).normalize())
  rifle.rotateZ(cant)
  const hands=(side?seaGun:carbine)(rifle,muzzlePoint.distanceTo(stock),key,slot,kit,tools)
  if(frame)rifleKit(frame,rifle,muzzlePoint.distanceTo(stock),kit,tools)
  // Solve the elbows from the stock and grips, not from a guessed hand position.
  for(const [j,s] of signs.entries()){
    const shoulder=v(s*.205,1.404,-.052).applyQuaternion(torso.quaternion)
    const plateMount=group(body,shoulder.x+s*(heavy?.138:.107),shoulder.y+.01,shoulder.z)
    plateMount.rotation.set(0,s*Math.PI/2,-s*.16)
    plateMount.scale.setScalar(heavy?1.12:scout?.8:.91)
    armorPiece(plateMount,'shoulder',kit,mesh)
    const hand=hands[j],axis=hand.clone().sub(shoulder),span=axis.length()
    axis.normalize()
    const arm=.314,fore=.281,d=(arm*arm-fore*fore+span*span)/(2*span)
    const reach=Math.sqrt(Math.max(0,arm*arm-d*d))
    const pole=v(s*(s>0?flare:.221+twist*.25),-1,s>0?.44:-.09)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const elbow=shoulder.clone().addScaledVector(axis,d).addScaledVector(pole,reach)
    const upper=bone(body,elbow,shoulder),lower=bone(body,hand,elbow)
    const a=elbow.distanceTo(shoulder),b=elbow.distanceTo(hand)
    if(slot===5&&s<0)mediKit(lower,kit,tools)
    if(side){
      seaArm({body,upper,lower,a,b,shoulder,twist,s,heavy,scout,p:kit,t:tools})
      continue
    }
    if(slot===6){
      actuatorArm({body,upper,lower,a,b,shoulder,twist,s,p:kit,t:tools})
      continue
    }
    form(upper,soft,[[-.054,.04,.047],[-.023,.061,.057],[.042,.058,.061],[.135,.071,.079],[a-.069,.077,.082],[a,.068,.07]])
    shell(upper,scout?web:dark,[[.062,.061,.071],[.084,.074,.074],[.14,.079,.085],[.17,.071,.074]])
    pin(upper,ink,[-.068,0,0],[.068,0,0],.055)
    pin(upper,steel,[s*.064,0,0],[s*.074,0,0],.034,.03)
    form(lower,ink,[[-.018,.035,.041],[.039,.044,.042],[b*.68,.061,.063],[b,.052,.056]])
    shell(lower,scout?web:c,[[.047,.045,.048],[.089,.054,.058],[b-.084,.071,.072],[b-.043,.061,.061]],10)
    for(const [h,r,col] of [[.017,.048,steel],[.036,.049,dark],[.063,.053,rim],[b-.066,.071,dark]]){
      shell(lower,col,[[h-.008,r*.95,r],[h,r,r*1.02],[h+.01,r,r]])
    }
    plate(lower,dark,s*.058,b*.49,0,[[-.031,.051],[.018,.065],[.034,.028],[.023,-.051],[-.019,-.056]],.008,.003,true).rotation.z=-s*.135
    bar(lower,slot===6?light:alloy,s*.067,b*.53,0,.006,.026,.033)
    const pad=group(body,...shoulder.toArray())
    pad.rotation.set(.04,-twist,s*.22)
    pad.scale.setScalar(size*(slot===7&&s<0?1.1:1))
    shell(pad,ink,[[-.117,.076,.085],[-.079,.103,.122],[.038,.102,.116],[.082,.056,.073]])
    shell(pad,c,[[-.053,.108,.136],[.009,.113,.13],[.062,.093,.108],[.094,.056,.076],[.104,.03,.044]],10)
    if(heavy){
      const over=group(pad,s*.019,.034,-.014)
      over.rotation.z=s*.092
      const lifted=slot===7||slot===0
      const scale=lifted?1.04:.96
      over.scale.setScalar(scale)
      plate(over,dark,0,-.019,-.109,[[-.091,.023],[-.052,.061],[.048,.061],[.096,.013],[.081,-.037],[0,-.066],[-.079,-.038]],.024,.006)
      plate(over,slot===4?0xc8cdc3:c,0,-.015,-.125,[[-.088,.013],[-.039,.055],[.049,.054],[.087,.013],[.066,-.021],[.008,-.042],[-.06,-.023]],.012,.006)
      for(let k=0;k<3;k++)bar(over,ink,s*(.068-.021*k),.001,-.138,.008,.028,.006,0,0,-s*.25)
      line(over,dark,[[s*.083,.018,-.103],[s*.079,.05,-.058],[s*.071,.061,.005],[s*.073,.044,.074],[s*.074,.018,.097]],.009,8)
      shell(over,c,[[-.006,.114,.108],[.018,.111,.115],[.059,.088,.09],[.077,.052,.059]],8,.53)
      for(let k=0;k<(lifted?3:2);k++){
        const y=-.061-k*.039
        const lower=group(pad,0,y,0)
        lower.rotation.z=-s*.15*k
        lower.scale.set(1-.042*k,1,1-.064*k)
        shell(lower,k===1?dark:c,[[-.034,.104,.127],[-.021,.112,.133],[.002,.105,.125]],10,.64)
        bar(lower,k===0?rim:steel,s*.076,-.022,-.108,.053,.007,.014,0,-s*.42)
      }
    }else{
      for(let k=0;k<3;k++){
        const sleeve=group(upper,0,.069+k*.041,0)
        sleeve.rotation.set(.19*Math.sin(k+.34),0,-s*.12*(k-1))
        form(sleeve,k===1?web:soft,[[-.013,.066,.067],[.003,.079,.083],[.021,.071,.074]],10,.82)
      }
      line(pad,web,[[-.041,.014,-.122],[-.048,.068,-.062],[-.053,.095,.024],[-.054,.049,.102]],.011)
    }
    const badge=group(pad,s*(heavy?.127:.106),heavy?.017:-.002,0)
    plate(badge,slot===4?0xd4dbce:dark,0,0,0,[[-.08,.022],[-.044,.047],[.035,.047],[.078,.019],[.045,-.038],[-.028,-.043]],.008,.003,true)
    if(slot===5)medicalBadge(pad,s,kit,tools)
    else{
      const marks=(slot%3)+1
      for(let k=0;k<marks;k++)bar(badge,rim,s*.009,.004,(k-(marks-1)/2)*.03,.006,.043,.016,-.29)
    }
    bar(pad,rim,0,.004,heavy?-.147:-.131,.072,.012,.008)
  }
  stance.add(...body.children.filter(obj=>obj!==stance))
  body.userData.muzzles=[muzzlePoint.clone().applyQuaternion(stance.quaternion).add(stance.position).toArray()]
  batch(body)
  root.scale.setScalar((40-3)/25.4/new T.Box3().setFromObject(root,true).max.y)
}
function pouch(parent,x,y,z,angle,color,{group,shell,bar}){
  const g=group(parent,x,y,z);g.rotation.y=-angle
  shell(g,color,[[-.055,.023,.024],[-.042,.026,.031],[.049,.026,.031],[.06,.021,.027]],8,.38)
  bar(g,0x212d32,0,.013,-.032,.047,.011,.005)
  bar(g,0x98a19b,0,.008,-.037,.012,.019,.004)
}
function fieldGear(torso,p,slot,tools){
  const {group,shell,plate,bar,pin,line}=tools
  const {ink,soft,steel,web,dark,c,alloy,rim,light}=p
  const pack=group(torso,0,1.29,.099)
  pack.rotation.x=-.095
  const recon=slot===2||slot===5||slot===9
  pack.scale.setScalar(recon?.83:slot===1||slot===8?.8:1)
  shell(pack,ink,[[-.198,.119,.074],[-.153,.161,.103],[.145,.163,.105],[.197,.123,.076]],12,.51)
  shell(pack,c,[[-.146,.107,.056,.059],[-.091,.14,.061,.059],[.139,.143,.062,.059],[.169,.095,.05,.056]],10)
  plate(pack,dark,0,0,.127,[[-.094,.113],[.081,.113],[.103,.063],[.084,-.093],[0,-.128],[-.092,-.092]],.024,.006)
  for(let j=0;j<7;j++)bar(pack,j===1?light:steel,0,.076-j*.024,.148,.124,.011,.012,.23)
  for(const s of signs){
    const pod=group(pack,s*.14,0,.04);pod.rotation.z=-s*.056
    shell(pod,dark,[[-.174,.031,.049],[-.11,.048,.059],[.125,.05,.064],[.157,.035,.059]],8)
    shell(pod,c,[[-.074,.052,.065],[.089,.051,.069],[.112,.05,.062]],8)
    bar(pod,rim,0,.047,.067,.053,.015,.01)
    if(slot===8){
      const vane=group(pod,0,.111,.057)
      vane.rotation.set(.524,0,-s*.96)
      shell(vane,dark,[[0,.042,.057],[.073,.049,.05],[.209,.028,.024],[.316,.012,.012]],8)
      plate(vane,alloy,0,.162,-.027,[[-.035,-.093],[.019,-.089],[.019,.061],[0,.128],[-.019,.058]],.01,.004)
      bar(vane,rim,0,.109,-.038,.041,.016,.007)
      line(pack,steel,[[s*.084,.042,.074],[s*.122,.084,.13],[s*.211,.065,.181],[s*.317,.009,.266]],.018)
    }
    if(slot===0||slot===3||slot===4){
      const tall=slot===3
      const spine=group(pod,0,.082,0)
      spine.rotation.z=-s*(slot===3?.34:.133)
      spine.rotation.x=slot===0?.36:.18
      const height=tall?.303:slot===4?.148:.225
      shell(spine,c,[[0,.046,.059],[.124,.047,.054],[height,.031,.035]],8)
      shell(spine,ink,[[height-.026,.035,.044],[height+.024,.036,.039],[height+.045,.025,.035]],8)
      bar(spine,light,0,height+.045,0,.038,.007,.038)
      if(slot===0)for(const offset of [-.018,.018]){
        pin(spine,steel,[offset,height+.023,0],[offset+s*.02,height+.131,.027],.012,.005)
      }
      if(tall)plate(spine,steel,s*.03,height,.012,[[-.026,-.058],[.026,-.024],[.026,.04],[.004,.11],[-.019,.098]],.012,.003,true)
    }
  }
  if(slot===4||slot===7){
    for(let k=-1;k<=1;k++){
      const x=k*.082
      pin(pack,ink,[x,-.19,.135],[x,-.046,.15],.038)
      pin(pack,rim,[x,-.092,.145],[x,-.074,.148],.04)
      pin(pack,steel,[x,-.052,.15],[x,-.034,.153],.027)
    }
    if(slot===4){
      for(const s of signs){
        pin(pack,ink,[s*.142,-.077,.046],[s*.152,-.131,.181],.022,.027)
        bar(pack,steel,s*.151,-.116,.143,.046,.074,.106,.31)
      }
      line(pack,ink,[[-.151,-.124,.174],[-.139,-.163,.188],[0,-.208,.189],[.139,-.163,.188],[.151,-.124,.174]],.018,12,6)
      for(let j=0;j<13;j++){
        const t=j/12,x=-.15+.3*t,y=-.136-.075*Math.sin(t*Math.PI)
        const round=group(pack,x,y,.192)
        round.rotation.z=.63*Math.cos(t*Math.PI)
        pin(round,0xc59556,[0,-.034,0],[0,.016,0],.011)
        pin(round,0x846333,[0,.016,0],[0,.034,0],.011,.005)
        bar(round,dark,0,0,.012,.022,.012,.006)
      }
    }
  }
  if(recon){
    pin(pack,web,[-.218,-.195,.03],[.218,-.195,.03],.073,.073,10)
    for(const s of signs){
      pin(pack,ink,[s*.119,-.195,.03],[s*.156,-.195,.03],.077,.077,10)
      for(let j=0;j<3;j++)pin(pack,j%2?web:soft,[s*(.217+j*.002),-.195,.03],[s*(.219+j*.002),-.195,.03],.058-.017*j)
      const tip=slot===9?.447:.353
      if(s<0){
        pin(pack,dark,[s*.135,.109,.076],[s*.19,tip,.139],.009,.004)
        pin(pack,rim,[s*.187,tip-.012,.135],[s*.191,tip+.006,.139],.006)
      }
    }
    for(let k=-1;k<=1;k++)pouch(torso,k*.067,1.145,-.159,k*.18,web,tools)
  }
  if(slot===1||slot===8||slot===9){
    const asym=slot===9
    const fall=slot===1?1.04:slot===8?.877:.432
    const sail=(u,t)=>{
      const x=u*2-1,edge=Math.abs(x)
      const wind=.108*Math.sin(3*t+.21)*t
      const ripple=.032*Math.cos(17*u+2*t)+.023*Math.sin(31*u-t)+.011*Math.sin(44*u+5*t)
      const w=.175+.118*Math.sin(1.8*t)+.076*t
      const a=asym?-.128+x*.75:x
      return [a*w+wind,1.471-fall*t*(1-.11*x+.045*Math.sin(8*u)+.32*ripple),
        .094+.178*Math.sin(t*2.57)+.197*t-.121*edge**2+(t+.39)*ripple]
    }
    cloth(torso,soft,32,14,sail)
    for(const k of [.025,.934])cloth(torso,k>.5?rim:web,2,10,(u,t)=>{
      const [x,y,z]=sail(k+.027*u,t);return [x,y,z+.006]
    })
    for(const k of [.918,.957])cloth(torso,k>.94?web:rim,32,1,(u,t)=>{
      const [x,y,z]=sail(u,k+.011*t);return [x,y,z+.004]
    })
    for(let j=0;j<2;j++){
      const h=1.439+j*.034
      shell(torso,j?soft:web,[[h,.173,.143,-.025],[h+.023,.179,.149,-.027],[h+.043,.139,.122,-.037]],12)
    }
    line(torso,web,[[-.132,1.446,.017],[-.107,1.467,.129],[.05,1.475,.143],[.183,1.436,.026]],.016)
  }
  function cloth(parent,color,cols,rows,f){
    const xyz=[],indices=[]
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
      const j=y*(cols+1)+x
      xyz.push(...f(x/cols,y/rows))
      if(y&&x)indices.push(j-cols-2,j-cols-1,j,j-cols-2,j,j-1)
    }
    for(const reverse of [false,true]){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setIndex(reverse?[...indices].reverse():indices);g.computeVertexNormals()
      tools.mesh(parent,g,color,0,0,0)
    }
  }
}

// Heavy suits carry a powered brace beside the calf with the piston hidden
// behind the knee. Patrol uniforms instead expose cloth, pockets and webbing.
function legKit(thigh,calf,s,heavy,scout,slot,p,tools){
  const {c,dark,alloy,ink,steel,rim,web,soft}=p
  const {plate,shell,bar,pin,form,group}=tools
  if(heavy){
    const coat=slot===4?0xbcccc5:c
    const vane=plate(thigh,dark,0,.222,-.105,
      [[-.072,.079],[-.046,.129],[.021,.127],[.076,.075],[.058,-.067],[.018,-.114],[-.021,-.108],[-.056,-.037]],.022,.005)
    vane.rotation.x=-.063
    plate(thigh,coat,0,.236,-.121,
      [[-.059,.068],[-.039,.104],[.023,.105],[.056,.062],[.037,-.06],[.003,-.109],[-.043,-.037]],.011,.005).rotation.x=-.063
    plate(thigh,rim,0,.264,-.135,
      [[-.05,.03],[.05,.03],[.033,.014],[0,-.004],[-.034,.014]],.006,.001)
    for(let j=0;j<3;j++)bar(thigh,ink,0,.22-j*.016,-.133+j*.001,.048-j*.007,.008,.006,.05)
    pin(thigh,ink,[s*.082,.084,.045],[s*.1,.341,.065],.021,.027)
    pin(thigh,steel,[s*.084,.122,.048],[s*.097,.262,.059],.025,.029)
    pin(thigh,alloy,[s*.088,.272,.069],[s*.092,.313,.072],.021)
    pin(thigh,dark,[s*.083,.083,.046],[s*.047,.087,.014],.027)
    plate(thigh,dark,0,.239,.094,[[-.059,.038],[-.054,.102],[.057,.098],[.061,.026],[.036,-.094],[-.034,-.087]],.014,.003)
    for(let j=0;j<4;j++){
      const y=.282-.032*j
      bar(thigh,j===0?rim:steel,0,y,.109,.096-j*.011,.012,.012,-.128)
    }
    const mount=group(calf,s*.071,.198,.011)
    mount.rotation.z=-s*.068
    plate(mount,dark,0,0,0,[[-.066,.092],[-.036,.159],[.031,.147],[.06,.102],[.045,-.029],[.016,-.093],[-.021,-.095]],.018,.006,true)
    plate(mount,coat,s*.015,.008,0,[[-.048,.093],[-.028,.133],[.012,.129],[.054,.085],[.024,-.031],[.003,-.081],[-.022,-.046]],.011,.004,true)
    for(let j=0;j<3;j++)bar(mount,j?steel:rim,s*.023,.087-j*.02,.008,.006,.009,.05,-.34)
    pin(calf,ink,[s*.049,.088,.056],[s*.05,.302,.093],.02,.026)
    pin(calf,alloy,[s*.049,.111,.067],[s*.05,.268,.092],.016)
    pin(calf,steel,[s*.046,.206,.084],[s*.05,.305,.097],.024)
    bar(calf,alloy,0,.19,-.107,.011,.144,.006,-.092)
    plate(calf,steel,0,.227,.087,[[-.042,.063],[.009,.084],[.043,.056],[.047,.003],[.01,-.086],[-.029,-.056]],.017,.005)
    plate(calf,dark,0,.229,.101,[[-.034,.059],[0,.065],[.03,.043],[.023,-.013],[0,-.062],[-.024,-.041]],.006,.002)
    for(let j=0;j<3;j++)bar(calf,j===0?rim:steel,0,.257-j*.017,.109,.039,.007,.006)
  }else{
    const strap=(g,y,w,d)=>{
      shell(g,web,[[y,w,d],[y+.008,w+.005,d+.004],[y+.031,w+.003,d+.002],[y+.036,w,d]],10)
      bar(g,ink,s*.026,y+.021,-d,.039,.026,.01)
      bar(g,alloy,s*.026,y+.021,-d-.007,.016,.018,.006)
    }
    if(scout){
      for(let j=0;j<4;j++){
        const h=.081+j*.071,w=.071+.006*j
        const fold=form(thigh,soft,[[h,w,.083],[h+.018,w+.012,.098+.004*j],[h+.036,w+.006,.088+.004*j]],10,.77)
        fold.rotation.z=.063*(j%2?1:-1)
      }
      strap(calf,.241,.084,.097)
      strap(calf,.098,.068,.082)
      bar(calf,web,0,.153,-.089,.05,.14,.013,-.07)
      for(let j=0;j<5;j++)bar(calf,dark,0,.11+j*.019,-.099,.062,.006,.009,0,0,j%2?.105:-.13)
    }else{
      plate(thigh,dark,0,.25,-.111,[[-.054,.074],[.041,.084],[.059,.052],[.043,.006],[.002,-.048],[-.047,-.006]],.012,.004)
      bar(thigh,rim,0,.269,-.123,.059,.009,.004)
      bar(calf,steel,0,.199,-.106,.019,.107,.006,-.11)
    }
    strap(thigh,.125,.088,.105)
    strap(thigh,.298,.099,.116)
    const bag=group(thigh,s*.118,.23,.003)
    bag.rotation.y=s*Math.PI/2
    shell(bag,scout?web:dark,[[-.093,.041,.024],[-.071,.065,.031],[.071,.067,.036],[.093,.058,.031]],8,.32)
    bar(bag,scout?soft:steel,0,.036,.036,.125,.061,.012)
    for(const k of signs){
      bar(bag,ink,k*.029,.002,.044,.018,.105,.007)
      bar(bag,alloy,k*.029,.015,.049,.022,.025,.004)
    }
  }
}
