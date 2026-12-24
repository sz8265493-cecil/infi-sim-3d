// A two-strut linkage leaves daylight through each calf and upper arm. The end
// bearings and feet use the same solved joint coordinates as the human rig.
const signs=[-1,1]
function bearing(parent,s,y,z,r,span,p,{pin}){
  const drum=(color,u,v,d)=>pin(parent,color,[u*span,y,z],[v*span,y,z],d*r,d*r,12)
  drum(p.ink,-1,1,1)
  for(const k of signs){
    drum(p.steel,.87*k,1.04*k,.91)
    drum(p.dark,1.04*k,1.12*k,.68)
  }
  drum(p.alloy,1.12*s,1.19*s,.495)
  drum(p.ink,1.19*s,1.22*s,.36)
  drum(p.light,1.22*s,1.24*s,.213)
}
function rod(g,from,to,r,{steel,ink,alloy},{pin}){
  const point=t=>from.map((v,i)=>v+(to[i]-v)*t)
  pin(g,alloy,from,to,r*.68,r*.68,10)
  for(const [a,b,color,q] of [[0,.57,steel,1],[.02,.17,ink,1.13],[.5,.63,ink,1.12],[.86,1,steel,1]]){
    pin(g,color,point(a),point(b),q*r,q*r,9)
  }
}
export function actuatorLeg({leg,thigh,calf,knee,ankle,hip,s,L,K,p,t}){
  const {group,pin,line,shell,plate,bar}=t
  const {ink,steel,c,rim,alloy,dark,light}=p
  const joint=group(leg,...knee.toArray())
  joint.rotation.y=-s*.19
  bearing(joint,s,0,0,.079,.088,p,t)
  bar(joint,steel,0,.009,-.078,.094,.073,.032)
  plate(joint,c,0,.024,-.101,[[-.053,.044],[-.028,.068],[.037,.064],[.062,.03],[.037,-.048],[0,-.08],[-.046,-.044]],.029,.007)
  for(let j=0;j<3;j++)bar(joint,j===0?light:ink,0,.051-.022*j,-.125,.065-.008*j,.008,.004)
  bearing(thigh,s,L,.001,.086,.075,p,t)
  shell(thigh,steel,[[.036,.035,.052,-.001],[.155,.063,.059,-.013],[.246,.059,.067,-.027],[L-.044,.039,.048,-.01]],10)
  shell(thigh,c,[[.117,.041,.031,-.048],[.184,.076,.048,-.062],[.286,.093,.053,-.073],[.362,.085,.054,-.062],[L-.047,.056,.033,-.054]],10)
  for(const k of signs){
    rod(thigh,[k*.065,.035,.013],[k*.059,L-.052,.047],.022,p,t)
    line(thigh,ink,[[k*.041,.055,.048],[k*.038,.126,.083],[k*.028,.22,.06],[k*.036,L-.05,.058]],.016)
    rod(calf,[k*.039,K-.031,.017],[k*.032,.031,.032],.023,p,t)
  }
  plate(thigh,dark,0,.258,-.12,[[-.016,.065],[.023,.083],[.041,.065],[.026,-.03],[0,-.069],[-.03,-.032],[-.04,.016]],.015,.004)
  for(let j=0;j<4;j++)bar(thigh,j?steel:light,0,.271-j*.016,-.134,.048-j*.006,.008,.005)
  rod(calf,[0,K-.037,-.051],[0,.009,-.01],.039,p,t)
  rod(calf,[0,K-.012,.052],[0,.018,.121],.015,p,t)
  pin(calf,steel,[0,.016,.12],[0,.023,0],.021,.033)
  shell(calf,c,[[.132,.026,.018,-.036],[.18,.042,.025,-.047],[.266,.071,.044,-.068],[.348,.077,.036,-.069],[.385,.042,.028,-.047]],10)
  const shin=group(calf,0,.278,-.102)
  shin.rotation.x=-.24
  plate(shin,dark,0,0,0,[[-.043,.034],[0,.023],[.044,.036],[.023,-.023],[0,-.102],[-.024,-.023]],.017,.004)
  bar(shin,rim,0,-.012,-.016,.013,.061,.005)
  const foot=group(leg,ankle.x,-hip.y,ankle.z);foot.name='boot'
  foot.rotation.y=-s*(s>0?.48:.105)
  bearing(foot,s,hip.y+ankle.y,0,.057,.058,p,t)
  shell(foot,ink,[[0,.048,.041,.043],[.021,.053,.056,.041],[.058,.042,.058,.03],[.094,.042,.04,.018]])
  for(const k of signs){
    const toe=group(foot,k*.031,0,.006)
    toe.rotation.y=-k*.134
    rod(toe,[0,.082,0],[0,.047,-.134],.023,p,t)
    shell(toe,ink,[[0,.037,.062,-.14],[.021,.04,.064,-.138],[.045,.037,.061,-.129]],8)
    shell(toe,c,[[.027,.041,.062,-.142],[.051,.037,.064,-.133],[.073,.029,.048,-.108],[.083,.024,.031,-.084]],8)
    bar(toe,alloy,0,.057,-.168,.047,.009,.035,-.32)
  }
}
export function chassis({torso,body,p,t}){
  const {group,pin,line,shell,plate,bar}=t
  const {ink,steel,c,rim,alloy,dark,light}=p
  shell(torso,dark,[[.822,.08,.067],[.878,.148,.104],[.936,.157,.115],[.992,.119,.074],[1.03,.083,.055]])
  plate(torso,c,0,.929,-.115,[[-.122,.038],[.119,.039],[.109,-.014],[.024,-.098],[-.025,-.097],[-.115,-.015]],.027,.009)
  for(let j=0;j<4;j++){
    const y=.986+j*.048
    shell(torso,ink,[[y,.072,.068,-.006],[y+.011,.093,.086,-.007],[y+.044,.086,.075,-.019]])
    bar(torso,j===2?light:steel,0,y+.021,-.096,.057,.011,.011)
    bar(torso,alloy,0,y+.039,.066,.109,.021,.022)
  }
  shell(torso,dark,[[1.115,.088,.095,-.046],[1.201,.152,.136,-.041],[1.408,.225,.138,-.034],[1.479,.129,.114,-.041]],12)
  shell(body,steel,[[1.418,.136,.11,-.034],[1.493,.079,.074,-.05],[1.559,.063,.062,-.069],[1.599,.062,.062,-.074]])
  for(let j=0;j<3;j++)pin(body,ink,[0,1.481+j*.025,-.061],[0,1.5+j*.025,-.064],.086-j*.006)
  const lens=group(torso,0,1.339,-.189)
  for(let j=0;j<4;j++)pin(lens,[ink,alloy,dark,light][j],[0,0,-.013*j],[0,0,-.013*j-.014],.081-j*.019,.076-j*.019,12)
  const pack=group(torso,0,1.302,.091)
  shell(pack,dark,[[-.187,.087,.048],[-.119,.153,.094],[.109,.155,.096],[.161,.116,.051]],12)
  for(let j=0;j<7;j++)bar(pack,j===2?light:steel,0,.081-j*.028,.095,.138,.011,.015,.29)
  for(const s of signs){
    rod(torso,[s*.118,1.273,-.095],[s*.092,.93,-.047],.027,p,t)
    rod(torso,[s*.104,.896,.045],[s*.133,1.236,.044],.027,p,t)
    line(torso,dark,[[s*.104,.902,.043],[s*.153,1.015,.131],[s*.134,1.201,.118],[s*.098,1.289,.094]],.021)
    const shellHalf=group(torso,0,1.351,-.184)
    shellHalf.rotation.y=-s*.26
    plate(shellHalf,c,0,0,0,[[.009,.094],[.113,.114],[.195,.071],[.174,-.039],[.071,-.112],[.093,-.004],[.066,.058]].map(([x,y])=>[x*s,y]),.032,.008)
    for(let j=0;j<4;j++)bar(shellHalf,j===0?light:ink,s*(.156-.014*j),.027-j*.013,-.029,.009,.048,.006,0,0,s*.271)
    line(torso,rim,[[s*.077,1.412,-.202],[s*.107,1.451,-.122],[s*.113,1.484,-.06],[s*.142,1.424,.082]],.012)
    const pod=group(pack,s*.142,.13,.019)
    pod.rotation.set(.213,0,-s*.367)
    shell(pod,steel,[[-.238,.037,.053],[-.117,.062,.069],[.116,.059,.056],[.226,.024,.037]],10)
    shell(pod,c,[[.014,.059,.071],[.091,.059,.066],[.208,.041,.054],[.268,.022,.033]])
    for(let j=0;j<4;j++)bar(pod,j===0?light:ink,0,.154-.023*j,-.061,.059,.012,.011,.101)
    pin(pod,ink,[0,.182,0],[0,.362,.037],.009,.004)
    pin(pod,rim,[0,.351,.032],[0,.369,.036],.007)
    line(pack,ink,[[s*.113,-.039,.095],[s*.137,-.146,.114],[s*.044,-.183,.121],[0,-.093,.091]],.018)
  }
}
export function actuatorArm({body,upper,lower,a,b,shoulder,twist,s,p,t}){
  const {group,pin,line,shell,plate,bar}=t
  const {ink,steel,c,rim,dark,light}=p
  bearing(upper,s,0,0,.061,.068,p,t)
  for(const k of signs){
    rod(upper,[k*.037,.039,.018],[k*.04,a-.056,0],.024,p,t)
    rod(lower,[k*.026,b-.015,0],[k*.02,.016,0],.023,p,t)
  }
  line(upper,ink,[[0,.039,-.019],[0,.109,-.054],[0,a-.045,-.029],[0,a,0]],.017)
  pin(lower,dark,[0,.003,0],[0,.054,0],.047,.037,10)
  shell(lower,c,[[.051,.041,.028,.016],[.11,.061,.047,.026],[b-.084,.07,.048,.026],[b-.016,.05,.029,.019]])
  for(let j=0;j<4;j++)bar(lower,j===1?light:ink,s*.064,.128+.018*j,.034,.01,.009,.052,.39)
  const pad=group(body,...shoulder.toArray())
  pad.rotation.set(.117,-twist,s*.31)
  bearing(pad,s,0,0,.091,.088,p,t)
  for(let k=0;k<3;k++){
    const q=group(pad,s*(.044-.017*k),.017+.037*k,-.011+.014*k)
    q.rotation.z=-s*.422
    shell(q,k===1?steel:c,[[-.041,.091,.098],[-.02,.099,.125],[.024,.103,.121],[.049,.071,.086]],8)
    bar(q,k===1?light:rim,0,-.004,-.125,.107,.011,.007)
  }
}
