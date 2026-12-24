// Original hard-surface equipment. Axes are local to the rig, with the barrel on -Z.
// These mounts only affect the rendered miniatures. Rules and LOS use scale.js.
export function frameFor(u){
 if(u.s===3)return u.primary?.id===72?'relay':u.primary?.b>=4?'sentry':'tracker'
 if(u.s===4)return u.unitId===38||!u.primary?.b?'cargo':'pursuit'
 if(u.s===7)return u.unitId===34?'aero':'siege'
 if(u.s===2){
  if([89,58].includes(u.primary?.id))return 'launcher'
  if(u.traits?.doctor)return 'rescue'
  if(u.unitId===30)return 'breacher'
  if(u.unitId===6)return 'guard'
  if(u.primary?.id===36)return 'marksman'
 }
 return 'base'
}
export const frameLabel={relay:'通讯桅杆',tracker:'侦察光阵',sentry:'重机枪炮塔',cargo:'模块货舱',pursuit:'突击履带',aero:'翼式推进器',siege:'重装肩甲',launcher:'重型发射器',rescue:'医疗背架',breacher:'破袭护肩',guard:'护卫甲',marksman:'狙击瞄具'}

export function mountInfantry(frame,torso,p,{group,bar,plate,pin}){
 const {ink,steel,alloy,rim,c,light}=p
 if(frame==='launcher'){
  // Rounds in a two-cell carrier, offset to the non-firing shoulder.
  for(let i=0;i<2;i++){
   const x=-.21+.115*i,z=.19+i*.035,y=1.725-i*.05
   pin(torso,ink,[x,1.09,z],[x,y,z+.08],.057)
   pin(torso,c,[x,1.22,z+.017],[x,y-.05,z+.073],.062)
   for(const h of [y-.105,y-.04])pin(torso,alloy,[x,h,z+.072],[x,h+.019,z+.073],.064)
   pin(torso,0xffb05b,[x,y-.025,z+.076],[x,y-.01,z+.079],.058)
  }
  bar(torso,steel,-.155,1.43,.223,.261,.079,.15)
 }
 if(frame==='guard'||frame==='breacher'){
  const guard=frame==='guard'
  const brass=0xd4a159
  const face=group(torso,-.313,1.42,-.169)
  face.rotation.y=.32;face.rotation.z=.18
  const outline=[[-.103,.102],[.057,.12],[.104,.091],[.087,-.076],[.016,-.163],[-.089,-.098]]
  plate(face,guard?brass:steel,0,0,0,outline,.038,.008)
  plate(face,guard?ink:rim,0,0,-.026,outline.map(([x,y])=>[x*.88,y*.89]),.012,.003)
  for(const s of [-1,1]){
   bar(face,guard?rim:c,.03*s,.017,-.036,.024,.145,.009,0,0,s*.42)
   pin(face,brass,[s*.072,.075,-.031],[s*.072,.075,-.043],.009)
  }
  // Back-mounted scabbard, guard and wrap.
  const blade=group(torso,.113,1.343,.282);blade.rotation.z=-.643
  bar(blade,ink,0,-.27,0,.068,1.02,.05)
  for(const y of [-.744,.08,.17])bar(blade,brass,0,y,0,.08,.024,.063)
  bar(blade,steel,0,.257,0,.209,.031,.051)
  pin(blade,ink,[0,.262,0],[0,.5,0],.023)
  for(let j=0;j<7;j++)pin(blade,j===6?brass:alloy,[0,.282+.032*j,0],[0,.296+.032*j,0],.026)
 }
 if(frame==='marksman'){
  const scope=group(torso,-.18,1.42,.19)
  pin(scope,ink,[0,0,0],[0,.252,0],.018)
  bar(scope,c,0,.238,0,.102,.059,.122)
  bar(scope,light,0,.238,-.063,.074,.022,.012)
 }
}
export function rifleKit(frame,g,d,p,{bar,pin}){
 const {ink,steel,alloy,light,c}=p
 if(frame==='launcher'){
  const tube=(color,z,l,r)=>pin(g,color,[0,0,-z],[0,0,-(z+l)],r,r,14)
  tube(ink,.26,d-.26,.078)
  tube(c,.34,d-.48,.085)
  for(const z of [.3,.43,d-.19,d-.093])tube(steel,z,.041,.093)
  tube(alloy,d-.052,.035,.086)
  tube(ink,d-.017,.019,.067)
  for(const s of [-1,1])for(let j=0;j<4;j++)bar(g,ink,s*.086,.002,-d+.23+.05*j,.006,.062,.022)
 }else if(frame==='marksman'){
  bar(g,steel,0,.081,-.34,.055,.044,.136)
  pin(g,ink,[0,.119,-.178],[0,.119,-.468],.032,.05)
  pin(g,light,[0,.119,-.467],[0,.119,-.471],.035)
 }
}

export function machineKit(frame,body,colors,t,optic,barrel){
 const {ink,paint,trim,light,alloy}=colors
 const {bar,group,pin,plate,line}=t,amber=0xf59040,steel=0x385362
 const pair=[-1,1]
 if(['relay','tracker','sentry'].includes(frame)){
  for(const s of pair){
   const shield=group(body,s*.29,.646,-.492)
   shield.rotation.y=-s*.31
   plate(shield,paint,0,0,0,[[-.124,.091],[.072,.13],[.147,.028],[.1,-.096],[-.1,-.115]],.06,.009)
   for(let j=0;j<3;j++)bar(shield,j===1?light:ink,0,.044-j*.036,-.04,.156,.019,.015)
  }
 }
 if(frame==='sentry'){
  for(const s of pair){
   const hub=(color,a,b,r)=>pin(body,color,[s*a,.901,.017],[s*b,.901,.017],r,r,16)
   hub(steel,.16,.43,.178);hub(paint,.27,.39,.194);hub(trim,.395,.411,.19);hub(ink,.429,.448,.14);hub(alloy,.448,.461,.084)
  }
  for(let j=0;j<5;j++)bar(body,alloy,0,1.033,.16-j*.082,.248,.031,.032)
  barrel(0,.94,-.22,.88)
  pin(body,steel,[0,.94,-.23],[0,.94,-.61],.11,.086)
  for(const s of pair)bar(body,paint,.093*s,.951,-.4,.028,.095,.382)
 }else if(frame==='tracker'||frame==='relay'){
  pin(body,steel,[0,.8,0],[0,.972,0],.117,.081)
  const receiver=group(body,0,.998,-.064)
  bar(receiver,ink,0,0,0,.53,.186,.191)
  bar(receiver,paint,0,.089,0,.59,.051,.262)
  for(const s of pair){
   optic(s*.169,.993,-.15,.076)
   if(frame==='relay'){
    pin(body,alloy,[s*.244,.878,.142],[s*.368,1.206,.22],.026,.013)
    bar(body,amber,s*.366,1.195,.22,.052,.066,.05)
   }
  }
  if(frame==='relay'){
   bar(receiver,trim,0,.016,-.1,.12,.114,.032)
   bar(receiver,amber,0,.016,-.119,.09,.067,.018)
   body.userData.muzzles.push([0,1.014,-.19])
  }else barrel(0,.94,-.16,.55)
 }else if(frame==='cargo'){
  for(const s of pair){
   const cargo=group(body,.45*s,.96,.091)
   bar(cargo,ink,0,0,0,.473,.48,.97)
   for(let j=0;j<2;j++){
    const z=-.243+j*.486
    bar(cargo,paint,0,.014,z,.485,.496,.449)
    for(const a of pair){
     bar(cargo,alloy,.208*a,.265,z,.043,.032,.446)
     bar(cargo,trim,0,-.004,z+.142*a,.508,.57,.038)
    }
    bar(cargo,steel,0,.269,z,.212,.019,.106)
    bar(cargo,amber,0,.283,z,.128,.01,.059)
   }
   bar(cargo,ink,0,0,-.478,.36,.361,.028)
   for(let j=0;j<3;j++)bar(cargo,j===1?amber:steel,0,.095-j*.098,-.495,.262,.049,.022)
  }
  body.userData.muzzles.push([0,.61,-.685])
 }else if(frame==='pursuit'){
  barrel(0,.94,-.22,.79)
  for(const s of pair){
   const fin=group(body,.641*s,.786,.055)
   fin.rotation.z=-s*.126
   plate(fin,paint,0,0,0,[[-.61,-.144],[-.48,.191],[.139,.232],[.614,.028],[.49,-.131]],.142,.017,true)
   for(let j=0;j<4;j++)bar(fin,j===0?amber:alloy,0,.159-.033*j,.013+.138*j,.186,.042,.066,.38)
   line(body,steel,[[.214*s,.836,.27],[.24*s,1.093,.31],[.593*s,.956,.443]],.033)
  }
 }else if(frame==='aero'||frame==='siege'){
  const aero=frame==='aero'
  plate(body,alloy,0,1.375,-.388,[[-.271,.118],[.271,.118],[.163,-.049],[0,-.196],[-.163,-.049]],.061,.013)
  for(const s of pair){
   const mount=group(body,s*.51,1.65,.34)
   if(aero){
    for(let j=0;j<3;j++){
     const fin=group(mount,s*(.15+j*.079),.066-j*.15,.032*j)
     fin.rotation.z=-s*(.58+.27*j)
     const h=.719-j*.115
     plate(fin,trim,0,0,0,[[-.08,0],[-.088,h*.74],[.047,h],[.101,.124],[.05,-.062]],.119,.01)
     bar(fin,paint,0,.307,0,.131,.49,.168)
     bar(fin,light,0,.346,-.091,.041,.302,.016)
    }
    pin(mount,ink,[0,-.39,.13],[0,.188,.074],.193,.134)
    pin(mount,light,[0,-.407,.13],[0,-.38,.13],.148)
   }else{
    const shoulder=group(mount,.068*s,0,-.678)
    shoulder.rotation.z=-s*.21
    plate(shoulder,steel,0,0,0,[[-.23,.193],[.203,.224],[.26,-.015],[.12,-.216],[-.194,-.14]],.11,.019)
    for(let i=0;i<3;i++)bar(shoulder,i?trim:amber,0,.108-i*.094,-.078,.29,.038,.038)
    for(let i=0;i<4;i++)bar(mount,alloy,.205*s,.092-i*.098,0,.138,.054,.55,.37)
   }
   bar(body,paint,.106*s,1.356,-.438,.128,.041,.026,0,0,.52*s)
   for(let k=0;k<3;k++)bar(body,k===1?light:steel,.58*s,1.276-k*.052,-.671,.181,.023,.037)
  }
  if(!aero)optic(0,1.839,-.404,.076)
 }
}

// Mechanical pivots belong to their moving leg. Never weld them across the hip.
export function jointKit(s,leg,sign,p,{bar,group,pin,plate,shell}){
 const {ink,alloy,trim,paint,light}=p
 const hub=(parent,x,y,z,r)=>{
  const disc=(color,lo,hi,radius)=>pin(parent,color,[x+sign*lo,y,z],[x+sign*hi,y,z],radius,radius,12)
  disc(ink,0,.028,r);disc(alloy,.028,.043,r*.78)
  disc(ink,.043,.048,r*.55);disc(light,.048,.05,r*.24)
 }
 if(s>=6){
  const g=group(leg,.116*sign,-.696,-.003)
  shell(g,ink,[[-.206,.156,.187],[-.082,.157,.158],[.132,.181,.206],[.173,.148,.191]],9,.53)
  shell(g,paint,[[-.167,.143,.168],[-.034,.182,.182],[.104,.186,.213]],8,.65)
  plate(g,trim,0,.04,-.202,[[-.097,.088],[.096,.088],[.053,-.129],[0,-.193],[-.054,-.136]],.027,.007)
  bar(g,ink,0,.004,-.229,.063,.15,.021)
  for(const i of [-1,0,1])bar(g,i?alloy:light,0,.004+i*.042,-.242,.043,.023,.013)
  hub(leg,.222*sign,-.432,-.109,.132)
  const sole=group(leg,.149*sign,-.919,-.182)
  sole.rotation.y=sign*-.145
  shell(sole,alloy,[[-.073,.167,.237],[-.013,.192,.251],[.075,.18,.19,.025],[.105,.144,.168,.041]],8,.49)
  for(let j=-1;j<=1;j++)bar(sole,ink,.086*j,-.023,-.217,.038,.083,.081,-.32)
  for(const i of [-1,1])pin(g,alloy,[.134*i,-.145,.109],[.139*i,.186,.188],.031)
 }else if(s<4){
  for(const a of [-1,1]){
   const g=group(leg,sign*.357,-.19,.47*a)
   g.rotation.z=sign*.145
   hub(g,sign*.07,.156,-.026*a,.133)
   shell(g,paint,[[-.194,.069,.086,.033*a],[-.08,.092,.113],[.103,.109,.118,-.01*a]],8)
   for(const y of [-.075,-.013,.049])bar(g,y<0?trim:ink,.005*sign,y,-.102,.126,.019,.022)
   pin(leg,alloy,[sign*.205,.05,a*.395],[sign*.318,-.302,a*.522],.024,.031)
   bar(leg,alloy,sign*.395,-.41,a*.561,.161,.069,.196,a*-.24)
  }
 }else{
  for(const a of [-1,1]){
   const g=group(leg,sign*.495,-.205,a*.496)
   hub(g,sign*.022,-.062,0,.119)
   plate(g,trim,0,.084,0,[[-.144,.08],[.132,.081],[.121,-.007],[-.066,-.042]],.035,.006,true)
  }
 }
}
export function canopy(s,body,p,{shell,bar,plate,group,pin}){
 const {ink,trim,alloy,paint,light}=p
 if(s>=6){
  shell(body,ink,[[1.645,.149,.131,-.13],[1.771,.215,.24,-.18],[1.943,.204,.235,-.193],[2.031,.16,.172,-.174]],10,.54)
  shell(body,paint,[[1.92,.221,.26,-.205],[1.991,.217,.243,-.2],[2.089,.113,.155,-.133]],10,.61)
  plate(body,alloy,0,1.786,-.411,[[-.113,.027],[.114,.027],[.068,-.079],[0,-.091],[-.086,-.071]],.022,.006)
  for(const a of [-1,1]){
   bar(body,light,a*.094,1.86,-.429,.162,.039,.036,0,-a*.18,a*.183)
   const g=group(body,a*.281,1.583,-.345)
   g.rotation.y=-a*.26
   plate(g,trim,0,0,-.034,[[-.158,.073],[-.119,.141],[.134,.122],[.202,-.026],[.098,-.1],[-.141,-.051]],.072,.01)
   for(let j=0;j<3;j++)bar(g,ink,0,.064-j*.041,-.08,.212-j*.025,.026,.03,0,0,.084)
   const sh=group(body,a*.59,1.206,-.407)
   shell(sh,paint,[[-.187,.132,.204],[-.107,.178,.263],[.066,.169,.258],[.159,.132,.209]],9,.53)
   for(const i of [-1,0,1])bar(sh,i?ink:paint,.164*a,0,.118*i,.038,.179,.063,.347)
   pin(body,ink,[a*.685,1.599,0],[a*.76,1.599,0],.181)
   pin(body,alloy,[a*.76,1.599,0],[a*.81,1.599,0],.145)
   pin(body,paint,[a*.804,1.599,0],[a*.827,1.599,0],.11)
   pin(body,ink,[a*.31,1.073,.121],[a*.33,1.409,.202],.071,.063)
   bar(body,trim,a*.31,1.031,-.186,.104,.179,.172,0,0,a*.33)
  }
  pin(body,alloy,[.58,1.23,-.658],[.58,1.23,-.904],.103,.083)
  pin(body,ink,[.58,1.23,-.896],[.58,1.23,-1.008],.091)
 }else if(s===3||s===4){
  plate(body,alloy,0,.54,-.595,[[-.35,.086],[-.24,.145],[.226,.145],[.356,.047],[.205,-.125],[-.204,-.125]],.038,.011)
  for(const a of [-1,1]){
   bar(body,ink,.198*a,.556,-.619,.142,.09,.026)
   bar(body,light,.198*a,.554,-.636,.097,.039,.013)
   pin(body,trim,[a*.335,.337,-.355],[a*.383,.606,-.476],.048,.037)
   for(let j=0;j<4;j++)bar(body,alloy,.371*a,.553+j*.054,.051,.1,.029,.236)
  }
 }
}
