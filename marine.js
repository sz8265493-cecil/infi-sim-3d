import * as T from 'three'
import {gloves} from './kit.js'
import {medicalBadge} from './field-kit.js'

// Rounded pressure shells, reinforced joints and a recessed red seal identify
// the maritime force. All the shapes are generated from local cross sections.
const both=[-1,1]
const ivory=0xe2e4dc,pearl=0x9eafb8,seal=0xbd382f,navy=0x16334b
const brass=0xb09057

function stud(g,x,y,z,s,r,ceramic,{pin}){
  const disk=(col,from,to,d)=>pin(g,col,[x+s*r*from,y,z],[x+s*r*to,y,z],d*r,d*r,12)
  disk(navy,-.14,.12,1)
  disk(ceramic,.12,.21,.77)
  disk(0x13222c,.21,.29,.52)
  disk(ceramic===navy?0x6f8d9e:pearl,.29,.35,.32)
  if(r>.038)for(const k of both){
    pin(g,0x162a3d,[x+s*r*.11,y+k*r*.62,z],[x+s*r*.24,y+k*r*.62,z],.005,.005,6)
  }
}

export function seaLeg({leg,thigh,calf,knee,ankle,hip,s,heavy,scout,p,t}){
  const {group,form,plate,bar,pin,line}=t
  const {ink,soft,steel,web,c,trim,slot}=p
  const enamel=slot===1||slot===7?0xb4c5cb:heavy?ivory:trim
  const shell=(g,col,rows,n=14)=>form(g,col,rows,n,.87)
  // Laminar thigh vambraces leave an open channel for the hamstring.
  if(!scout){
    shell(thigh,c,[[.051,.047,.038,-.041],[.091,.073,.059,-.035],[.174,.092,.088,-.026],
      [.257,.098,.102,-.021],[.346,.092,.091,-.017],[.388,.07,.049,-.022]])
    shell(thigh,trim,[[.111,.033,.024,-.017,.063*s],[.185,.034,.06,-.011,.072*s],
      [.301,.029,.082,-.01,.079*s],[.367,.021,.054,-.022,.074*s],[.38,.004,.016,-.026,.072*s]],12)
    line(thigh,navy,[[.064*s,.127,-.067],[.062*s,.176,-.093],[.068*s,.25,-.097],[.068*s,.314,-.083]],.004,5)
    if(heavy){
      shell(thigh,slot===4&&s<0?navy:enamel,[[.091,.006,.013,-.092],[.173,.036,.017,-.106],[.274,.06,.02,-.109],[.333,.047,.017,-.103],[.35,.017,.01,-.095]])
      for(let k=0;k<3;k++){
        const w=.024+.009*k
        bar(thigh,k===2&&slot===1?seal:navy,0,.194+k*.019,-.124-k*.0015,w,.007,.005,.026,0,-.28*s)
      }
      stud(thigh,.107*s,.304,-.02,s,.029,navy,t)
      pin(thigh,steel,[s*.076,.066,.048],[s*.091,.264,.044],.012,.021)
      pin(thigh,ink,[s*.078,.107,.047],[s*.09,.226,.045],.017)
      for(const j of both)pin(thigh,navy,[j*.034,.12,.046],[j*.036,.35,.098],.011,.019)
      for(let j=0;j<4;j++)bar(thigh,j===3?steel:ink,0,.236+j*.027,.107,.068,.013,.018,-.097)
    }else{
      for(const y of [.164,.307]){
        const w=y>.3?.098:.092
        shell(thigh,navy,[[y,w,.101,-.013],[y+.005,w+.006,.109,-.013],[y+.024,w+.002,.106,-.013]],12)
      }
    }
  }else{
    for(const y of [.12,.264,.301]){
      const width=y<.15?.088:.101
      shell(thigh,web,[[y,width,width+.008],[y+.006,width+.005,width+.011],[y+.024,width,width+.007]],12)
    }
    const pouch=group(thigh,s*.09,.229,-.009)
    shell(pouch,s>0?soft:navy,[[-.083,.019,.042],[-.069,.033,.06],[.069,.034,.069],[.087,.024,.041]],10)
    bar(pouch,steel,s*.034,.034,-.007,.011,.039,.087)
    bar(pouch,web,s*.041,.006,0,.008,.073,.022)
  }
  const joint=group(leg,...knee.toArray());joint.rotation.y=-s*(s>0?.36:.13)
  joint.scale.setScalar(heavy?1.03:scout?.85:.94)
  pin(joint,ink,[-.071,0,0],[.071,0,0],.078,.078,14)
  stud(joint,s*.07,0,0,s,.053,pearl,t)
  shell(joint,enamel,[[-.111,.023,.02,-.058],[-.087,.058,.04,-.066],[-.017,.079,.056,-.067],[.045,.078,.05,-.068],[.08,.063,.029,-.061],[.104,.011,.012,-.053]])
  shell(joint,navy,[[-.056,.013,.009,-.109],[-.012,.044,.011,-.117],[.033,.048,.01,-.11],[.054,.021,.008,-.098]],10)
  const badge=group(joint,0,.006,-.128);badge.rotation.x=.14
  for(const k of both){
    bar(badge,slot===5?seal:trim,.016*k,.013,0,.035,.009,.005,0,0,k*.41)
    pin(joint,steel,[k*.063,.033,-.082],[k*.063,.033,-.105],.006,.006,7)
  }
  bar(badge,steel,0,-.009,0,.011,.021,.004)
  // Narrow reinforced ankle, convex greave and a recessed, ribbed calf.
  shell(calf,c,[[.035,.046,.054],[.106,.062,.071,-.005],[.202,.076,.088,-.01],[.266,.082,.1,-.003],
    [.327,.079,.092],[.369,.065,.077],[.39,.05,.055]],16)
  shell(calf,scout||slot===6?c:enamel,[[.044,.029,.023,-.045],[.084,.052,.035,-.047],[.179,.051,.025,-.077],
    [.281,.068,.038,-.074],[.339,.07,.031,-.063],[.366,.045,.019,-.056],[.376,.019,.012,-.049]])
  for(const k of both){
    line(calf,scout?pearl:navy,[[k*.006,.082,-.082],[k*.015,.158,-.097],[k*.021,.25,-.108],[k*.052,.318,-.094]],.004,6)
  }
  const lip=group(calf,0,.262,-.111)
  lip.rotation.x=-.061
  plate(lip,heavy?navy:pearl,0,0,0,[[-.017,.019],[0,.003],[.017,.019],[.005,-.048],[0,-.067],[-.005,-.045]],.004,.001)
  pin(calf,steel,[s*.041,.074,.044],[s*.051,.274,.079],.013,.02,10)
  pin(calf,ink,[s*.047,.145,.061],[s*.051,.259,.078],.019,.02,10)
  for(let j=0;j<4;j++)bar(calf,j===0?trim:navy,s*.077,.208-j*.019,-.012,.01,.009,.065,.32)
  for(let j=0;j<3;j++)bar(calf,ink,0,.231+j*.022,.096,.063-j*.006,.01,.011,.043)
  for(const h of [.038,.071])shell(calf,navy,[[h,.064,.07],[h+.009,.071,.078],[h+.018,.065,.072]],12)
  stud(calf,.069*s,.283,-.011,s,.048,navy,t)
  const foot=group(leg,ankle.x,-hip.y,ankle.z);foot.name='boot';foot.rotation.y=-s*(s>0?.39:.07)
  form(foot,ink,[[0,.062,.135,-.052],[.017,.072,.146,-.052],[.038,.071,.143,-.052],[.047,.063,.12,-.044]],14,.47)
  form(foot,navy,[[.03,.07,.141,-.05],[.058,.069,.137,-.049],[.071,.067,.127,-.042],[.096,.063,.102,-.022],[.125,.059,.075],[.148,.048,.061]],14,.65)
  shell(foot,slot===2?web:trim,[[.034,.066,.075,-.127],[.059,.07,.075,-.124],[.079,.063,.057,-.111],[.095,.051,.041,-.099],[.111,.031,.025,-.079]])
  shell(foot,steel,[[.047,.054,.028,.061],[.077,.064,.039,.051],[.111,.051,.026,.051]],12)
  for(let j=0;j<3;j++)bar(foot,ink,0,.084+j*.012,-.136+.018*j,.085,.007,.009,-.59)
  for(let j=0;j<5;j++)bar(foot,0x1e262f,0,.012,.048-j*.048,.146,.019,.028)
}

// Woven split surcoat, with a separately shaded reverse face. The gap is
// wide enough to keep both central knee articulations readable.
function skirts(torso,s,p,{mesh,line}){
  const n=10,m=10,points=[],idx=[]
  const len=[.291,.207,0,.534,.239,0,.565,.387,0,0][p.slot]
  const weave=(a,u)=>{
    const f=Math.sin(6.28*a+u*1.33)
    const x=s*(.012+a*.125+u*(.046+a*.021)+.017*Math.sin(u*3.4))
    const y=.968-u*(len+.026*f+.045*(1-a)+s*.028)
    const z=-.14+.023*a-.121*Math.sin(u*2.35)+.025*f-.111*u*(s<0?1:-.42)+.012*Math.sin(15*a-u*3)
    return [x,y,z]
  }
  for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
    points.push(...weave(k/n,j/m))
    const l=j*(n+1)+k
    if(k&&j)idx.push(l-n-2,l-n-1,l,l-n-2,l,l-1)
  }
  for(const flip of [1,-1]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex(flip*s>0?idx:[...idx].reverse())
    g.computeVertexNormals()
    const color=p.slot===6?0x1d2530:p.slot===0?0x89353c:p.slot===3?0xd7dbd5:p.slot===7?0x29435b:navy
    mesh(torso,g,flip===1?color:p.soft,0,0,0)
  }
  const pattern=p.slot===3||p.slot===7?brass:p.slot===6?seal:p.slot===0&&s<0?navy:pearl
  const trim=(j,count,f,r)=>line(torso,pattern,Array.from({length:count+1},(_,k)=>f(k/count,j)),r,count*2)
  trim(.06,m,(u,a)=>weave(a,.07+u*.85),.005)
  trim(.92,n,(a,u)=>weave(.061+.81*a,u),.005)
  if(p.slot===3||p.slot===6)trim(.887,n,(a,u)=>weave(.061+.81*a,u),.002)
}

export function seaCore({torso,body,heavy,scout,p,t}){
  const {group,form,plate,bar,pin,line}=t
  const {ink,c,steel,soft,trim,web,slot}=p
  const knight=heavy||slot===6
  const shell=(g,col,rows,n=16)=>form(g,col,rows,n,.88)
  shell(torso,soft,[[.813,.102,.091],[.862,.154,.116],[.923,.167,.12],[1.05,.135,.1,-.009],[1.222,.16,.114,-.029],[1.381,.214,.134,-.045],[1.466,.141,.1,-.053]])
  for(let j=0;j<5;j++){
    const y=1+j*.041,w=.149+Math.abs(j-1)*.006
    shell(torso,j===4?trim:navy,[[y,w-.014,.098,-.016],[y+.009,w,.108,-.018],[y+.03,w+.004,.11,-.018],[y+.038,w-.002,.108,-.018]],12)
  }
  shell(torso,c,[[1.134,.087,.09,-.041],[1.206,.156,.124,-.034],[1.289,.194,.144,-.041],
    [1.366,.222,.162,-.043],[1.415,.218,.148,-.046],[1.469,.173,.119,-.048],[1.496,.101,.081,-.05]],18)
  shell(torso,heavy?ivory:trim,[[1.126,.022,.027,-.112],[1.197,.077,.034,-.139],[1.294,.123,.042,-.154],
    [1.362,.141,.048,-.167],[1.407,.126,.033,-.168],[1.45,.068,.022,-.144]])
  // Mantle and a raised sternum ridge replace the separate angular pectorals.
  for(const s of both){
    line(torso,navy,[[s*.124,1.452,-.12],[s*.112,1.405,-.185],[s*.051,1.353,-.209],[s*.014,1.269,-.194]],.014,7,6)
    line(torso,pearl,[[s*.142,1.446,-.121],[s*.13,1.395,-.17],[s*.078,1.343,-.207],[s*.052,1.307,-.203]],.006,6)
    const flank=group(torso,s*.15,1.227,-.075)
    flank.rotation.z=-s*.19
    shell(flank,trim,[[-.108,.017,.046],[-.041,.033,.076],[.044,.044,.09],[.091,.035,.058]],10)
    for(let j=0;j<3;j++)bar(flank,navy,.032*s,-.052+j*.03,0,.013,.011,.103,-.26)
  }
  pin(torso,ink,[0,1.356,-.209],[0,1.356,-.221],.039,.041,14)
  pin(torso,knight?brass:steel,[0,1.356,-.221],[0,1.356,-.226],.031,.031,12)
  pin(torso,seal,[0,1.356,-.226],[0,1.356,-.234],.02,.019,10)
  shell(body,ink,[[1.439,.124,.111,-.048],[1.506,.096,.086,-.064],[1.566,.074,.073,-.077],[1.603,.071,.061,-.079]])
  shell(body,navy,[[1.434,.17,.124,-.043],[1.487,.153,.123,-.05],[1.518,.126,.103,-.057]])
  shell(body,trim,[[1.487,.158,.125,-.05],[1.505,.153,.123,-.053],[1.523,.119,.102,-.057]])
  shell(torso,ink,[[.911,.173,.125],[.94,.181,.133],[.986,.167,.123],[1.003,.152,.114]])
  shell(torso,knight?brass:steel,[[.944,.183,.134],[.969,.179,.133],[.978,.17,.129]],14)
  plate(torso,ivory,0,.943,-.144,[[-.058,.027],[.058,.027],[.047,-.026],[0,-.058],[-.047,-.026]],.022,.004)
  bar(torso,navy,0,.948,-.158,.069,.018,.004)
  bar(torso,knight?brass:steel,0,.946,-.162,.021,.026,.005)
  for(const s of both){
    if(knight)skirts(torso,s,p,t)
    const hip=group(torso,s*.159,.913,0)
    hip.rotation.z=s*.209
    shell(hip,scout?web:c,[[-.127,.019,.061],[-.084,.044,.093],[-.031,.05,.113],[.026,.044,.102],[.064,.026,.059]],12)
    stud(hip,.044*s,0,0,s,.045,trim,t)
    for(const k of [-1,1]){
      const mag=group(torso,s*.12,.974,k*.106)
      mag.rotation.y=s*k*.59
      form(mag,scout?web:navy,[[-.057,.029,.026],[-.04,.044,.038],[.048,.043,.041],[.061,.032,.027]],8,.44)
      bar(mag,pearl,0,.018,k*.041,.067,.012,.005)
    }
  }
  const pack=group(torso,0,1.288,.101)
  if(scout)pack.scale.set(.84,.77,.78)
  shell(pack,navy,[[-.201,.077,.062],[-.143,.138,.09],[.015,.159,.105],[.124,.14,.093],[.186,.088,.053]])
  shell(pack,c,[[-.166,.04,.031,.074],[-.102,.089,.065,.079],[.037,.11,.069,.081],[.135,.074,.04,.078],[.161,.042,.019,.06]])
  const core=group(pack,0,.011,.144)
  for(let j=0;j<4;j++)pin(core,[ink,trim,navy,seal][j],[0,0,.013*j-.014],[0,0,.013*j+.001],.069-.015*j,.066-.015*j,16)
  for(let j=0;j<3;j++)bar(pack,navy,0,-.078-j*.018,.14-j*.005,.098-j*.012,.008,.009,.21)
  for(const s of both){
    const pod=group(pack,s*.135,.03,.028)
    const high=slot===3||slot===6||slot===7&&s===-1||slot===9&&s===1||slot===4&&s<0
    const h=high?.316:scout?.14:slot===0?.217:.157
    pod.rotation.z=-s*(high?.235:.101)
    pod.rotation.x=slot===4?.42:.21
    shell(pod,trim,[[-.185,.029,.048],[-.141,.055,.063],[.019,.064,.071],[h*.74,.045,.053],[h,.027,.037],[h+.011,.015,.024]],12)
    shell(pod,navy,[[-.201,.023,.042],[-.18,.04,.053],[-.143,.058,.066]],12)
    shell(pod,c,[[h*.23,.056,.068],[h*.56,.054,.064],[h*.8,.046,.053],[h+.015,.026,.039],[h+.033,.016,.022]],12)
    stud(pod,.052*s,.015,.014,s,.032,pearl,t)
    if(slot===6||slot===2||slot===9||slot===4&&s<0){
      const tip=slot===9&&s===1?h+.206:h+.16
      pin(pod,ink,[0,h*.76,.009],[s*.016,tip,.031],.008,.003)
      pin(pod,pearl,[s*.016,tip-.021,.031],[s*.016,tip,.031],.005)
    }
    if(slot===8||slot===1){
      // Paired intakes with ceramic vanes, armour rib and a dark exhaust.
      const wing=group(pod,0,.028,.079)
      wing.rotation.x=-.19
      wing.rotation.z=-s*(slot===8?.31:.057)
      const h=slot===8?.271:.169
      shell(wing,ivory,[[-.21,.036,.035],[-.171,.056,.057],[.041,.065,.056],[h-.026,.041,.031],[h,.021,.026]],12)
      shell(wing,navy,[[-.169,.041,.016,.041],[-.101,.054,.034,.038],[.054,.051,.033,.031],[h-.034,.026,.014,.019]],10)
      for(let j=0;j<4;j++)bar(wing,pearl,0,.017-.033*j,.07,.075,.009,.014,-.14)
      pin(wing,steel,[0,-.18,0],[0,-.224,0],.052,.041,12)
      pin(wing,ink,[0,-.222,0],[0,-.231,0],.035,.033,12)
      pin(wing,seal,[0,-.23,0],[0,-.232,0],.014)
    }
  }
  if(slot===9){
    const aid=group(pack,0,-.053,.137)
    form(aid,trim,[[-.116,.092,.028],[-.105,.109,.039],[.091,.109,.042],[.105,.086,.028]],12,.54)
    bar(aid,navy,0,.007,.043,.182,.13,.015)
    for(let k=0;k<4;k++)bar(aid,k===0?p.light:pearl,-.014,.044-.024*k,.054,.119-.019*k,.009,.006)
  }
}

export function seaArm({body,upper,lower,a,b,shoulder,twist,s,heavy,scout,p,t}){
  const {c,soft,ink,steel,trim,slot}=p
  const {group,form,pin,line,bar,plate}=t
  const shell=(g,col,rows,n=14)=>form(g,col,rows,n,.922)
  shell(upper,soft,[[-.042,.039,.04],[.01,.061,.06],[.102,.059,.063],[.169,.074,.079],
    [a-.066,.077,.084],[a,.063,.068]])
  shell(upper,scout?navy:c,[[.042,.058,.066],[.064,.067,.072],[.137,.077,.081],[.186,.066,.072]])
  stud(upper,s*.06,.009,-.003,s,.049,pearl,t)
  shell(lower,navy,[[-.022,.031,.035],[.042,.044,.045],[b*.67,.061,.064],[b,.049,.054]])
  shell(lower,trim,[[.038,.043,.049],[.066,.053,.058],[b*.53,.069,.073],[b-.063,.067,.066],[b-.041,.042,.052]])
  shell(lower,c,[[.069,.026,.039,.022,s*.019],[.127,.051,.058,.024,s*.026],
    [b-.058,.052,.066,.019,s*.017],[b-.009,.029,.044,.011,s*.016]])
  pin(lower,ink,[0,.01,0],[0,.039,0],.047,.05,12)
  pin(lower,steel,[0,.029,0],[0,.04,0],.052,.052,12)
  stud(lower,s*.068,.16,.021,s,.033,ivory,t)
  if(slot===9&&s<0){
    const gauntlet=group(lower,-.071,.131,.022)
    gauntlet.rotation.y=-Math.PI/2
    gauntlet.rotation.z=Math.PI/2
    const screen=[[-.084,-.049],[-.097,-.028],[-.087,.048],[.077,.056],[.093,.023],[.09,-.037]]
    plate(gauntlet,steel,0,0,0,screen,.024,.007)
    plate(gauntlet,ink,0,0,.018,screen.map(([x,y])=>[x*.92,y*.88]),.007,.004)
    for(let j=0;j<6;j++)bar(gauntlet,j===2?p.light:pearl,.026-.009*j,.033-.013*j,.027,.051+.012*j,.007,.005)
    bar(gauntlet,p.light,-.057,.014,.028,.028,.034,.005)
  }
  for(let j=0;j<3;j++)bar(lower,j===0?steel:ink,-s*.037,.112+j*.023,-.054,.037,.008,.009,.26,-s*.428)
  // The bell profile and floating lower rim of the pauldron are unrelated
  // to the overlapping lamellar shoulder plates on the opposing force.
  const pad=group(body,...shoulder.toArray())
  pad.rotation.set(.071,-twist,s*.282)
  const weight=heavy?(s<0?1.12:1.05):scout?.78:.91
  pad.scale.set(weight,weight*(slot===3?1.14:1),weight)
  shell(pad,ink,[[-.116,.064,.091],[-.091,.098,.114],[.035,.097,.108],[.083,.054,.068]])
  shell(pad,c,[[-.082,.113,.132],[-.047,.122,.141],[.012,.121,.136],
    [.057,.105,.122],[.094,.07,.084],[.109,.029,.037]],18)
  shell(pad,trim,[[-.084,.114,.136],[-.068,.127,.144],[-.046,.123,.142]],18)
  shell(pad,heavy&&![1,3,4].includes(slot)||slot===5?ivory:c,[[.014,.121,.14],[.049,.112,.13],[.078,.094,.111],
    [.099,.066,.076],[.114,.036,.041],[.117,.009,.009]],18)
  if(heavy){
    shell(pad,navy,[[-.119,.073,.097],[-.108,.106,.124],[-.088,.117,.132],[-.078,.108,.127]])
    const herald=group(pad,s*.115,-.012,-.017)
    herald.rotation.x=.135
    const escutcheon=[[-.057,.043],[.044,.043],[.059,.027],[.048,-.026],[.006,-.073],[-.035,-.047],[-.057,-.007]]
    plate(herald,slot===3?brass:pearl,0,0,0,escutcheon,.013,.004,true)
    plate(herald,slot===1?ivory:navy,s*.01,0,0,escutcheon.map(([x,y])=>[x*.87,y*.87]),.007,.002,true)
    const badge=slot===1?seal:ivory
    for(let k=0;k<1+slot%3;k++)bar(herald,badge,s*.017,.019-.021*k,0,.005,.011,.053,-.29)
    pin(herald,seal,[s*.014,-.034,0],[s*.02,-.034,0],.01,.009,8)
  }else if(slot===5)medicalBadge(pad,s,p,t)
  else stud(pad,s*.11,-.003,0,s,.049,ivory,t)
  line(pad,pearl,[[0,.048,-.129],[s*.059,.079,-.074],[s*.087,.079,0],[s*.062,.079,.073],[0,.048,.129]],.005,9)
  if(slot===0||slot===3||slot===4){
    for(let j=0;j<2;j++){
      const x=.028-.022*j
      line(pad,slot===4?brass:slot===0?navy:trim,[[s*x,.052,-.121],[s*x,.102,-.067],[s*x,.115,0],[s*x,.102,.067],[s*x,.052,.121]],.006,10)
    }
  }
  if(slot===3||slot===1){
    const guard=group(pad,s*.005,-.081,.011)
    guard.rotation.z=s*.11
    shell(guard,slot===3?brass:ivory,[[-.059,.080,.091],[-.031,.116,.131],[-.026,.119,.132],[-.018,.117,.131]],16)
    shell(guard,c,[[-.09,.071,.077],[-.052,.103,.111],[-.028,.114,.121]],14)
  }
  if(slot===7&&s<0){
    const guard=group(pad,s*.025,-.103,-.083)
    plate(guard,c,0,0,0,[[-.111,.077],[.092,.071],[.082,-.046],[.028,-.148],[-.047,-.111]],.043,.009)
    bar(guard,trim,-.016,-.024,-.036,.067,.119,.008,0,0,.251)
  }
}

export function seaGun(g,length,key,slot,p,t){
  const {ink,c,steel,trim,dark,light}=p
  const {group,form,bar,plate,pin,line}=t
  const heavy=key==='hmg',long=key==='marksman',multi=key==='multi'
  const fast=key==='spitfire'
  const grip=heavy?.469:long?.462:fast?.44:.419
  const shroud=Math.min(length-(long?.201:.117),heavy?.73:long?.622:fast?.674:.614)
  const top=heavy?.077:.059
  const barrel=group(g,0,0,0)
  barrel.rotation.x=-Math.PI/2
  const swept=(color,rows,n=12)=>form(barrel,color,rows,n,.64)
  const tube=(color,a,b,r,q=r,y=0)=>pin(g,color,[0,y,-a],[0,y,-b],r,q,12)
  const cheek=(color,outline,thickness,x=0,r=.003)=>plate(g,color,x,0,0,outline,thickness,r,true)
  // Polymer thumbhole stock and an enclosed receiver with a top-feed rail.
  swept(ink,[[0,.026,.067,-.032],[.012,.033,.076,-.031],[.035,.031,.077,-.031],[.047,.023,.065,-.031]])
  swept(dark,[[.03,.029,.056,-.008],[.078,.036,.047,.001],[.133,.031,.034,.014],[.19,.03,.033,.009],[.254,.032,.037]])
  line(g,steel,[[0,-.082,-.035],[0,-.119,-.079],[0,-.137,-.133],[0,-.127,-.213]],.012,7,7)
  cheek(ink,[[.211,-.02],[.252,-.024],[.233,-.139],[.197,-.134]],.038)
  line(g,navy,[[0,-.025,-.291],[0,-.073,-.282],[0,-.081,-.267],[0,-.079,-.236]],.006,6)
  pin(g,steel,[0,-.035,-.267],[0,-.065,-.262],.005)
  swept(ink,[[.153,.031,.033,.008],[.195,.038,.047],[.285,.043,.062],[.388,.044,.057],[shroud,.027,.032]])
  swept(c,[[.153,.025,.013,.027],[.195,.039,.032,.027],[.275,.048,.041,.029],[.377,.049,.039,.033],[.457,.042,.033,.029],[.476,.036,.013,.026]])
  swept(trim,[[.385,.044,.021,.026],[.422,.052,.043,.021],[.503,.05,.047,.015],[shroud-.033,.043,.041,.01],[shroud,.031,.028,.005]])
  for(const s of both){
    cheek(dark,[[.202,.009],[.24,.032],[.342,.032],[.416,.011],[.385,-.026],[.275,-.025]],.008,s*.047)
    bar(g,steel,s*.054,.009,-.321,.006,.009,.127)
    pin(g,seal,[s*.05,.001,-.24],[s*.055,.001,-.24],.011)
    for(let k=0;k<(heavy?6:4);k++)bar(g,navy,s*.049,.019,-.45-k*.023,.006,.023,.009,.38)
  }
  cheek(dark,[[grip-.025,-.034],[grip+.019,-.032],[grip+.016,-.139],[grip-.014,-.143]],.034)
  if(heavy){
    pin(g,navy,[-.078,-.107,-.349],[.078,-.107,-.349],.074,.074,16)
    for(const s of both)stud(g,s*.078,-.107,-.349,s,.066,pearl,t)
    tube(steel,.548,shroud+.081,.019,.014,-.042)
    for(const s of both)line(g,steel,[[s*.021,.039,-.413],[s*.031,.108,-.474],[s*.041,.098,-.657],[s*.023,.037,-.725]],.013,9)
  }else if(multi||long){
    cheek(navy,[[.065,-.019],[.139,-.018],[.133,-.103],[.072,-.095]],.054)
    bar(g,pearl,0,-.093,-.099,.059,.016,.079,.09)
    for(let k=0;k<2;k++)tube(steel,shroud-.055,shroud+.057,.012,.012,-.018-k*.023)
    if(long){
      tube(pearl,shroud+.041,length-.159,.024,.019)
      for(const s of both)pin(g,navy,[.028*s,-.015,-.564],[.038*s,-.056,-.804],.009)
    }else{
      cheek(navy,[[.283,-.037],[.381,-.042],[.387,-.112],[.297,-.129]],.061)
      for(const s of both)for(let j=0;j<2;j++)bar(g,j===0?seal:pearl,.034*s,-.077-j*.019,-.337,.004,.007,.062,.113)
    }
  }else if(fast){
    cheek(navy,[[.291,-.042],[.361,-.043],[.387,-.083],[.375,-.155],[.314,-.162]],.073)
    for(const s of both){
      pin(g,steel,[s*.037,-.108,-.341],[s*.043,-.108,-.341],.048,.046,12)
      pin(g,ink,[s*.043,-.108,-.341],[s*.048,-.108,-.341],.036,.034,12)
      pin(g,navy,[s*.048,-.108,-.341],[s*.054,-.108,-.341],.022,.021,12)
      cheek(c,[[.465,.056],[.521,.097],[.624,.091],[.662,.026],[.628,.032],[.544,.064]],.018,s*.025)
    }
    tube(steel,.518,shroud+.061,.024,.018,-.036)
  }else{
    cheek(navy,[[.29,-.051],[.368,-.048],[.395,-.14],[.326,-.159]],.046)
    bar(g,steel,0,-.151,-.36,.054,.017,.078,-.24)
    if(slot===9){
      tube(ink,.506,.684,.032,.029,-.051)
      tube(pearl,.606,.651,.034,.034,-.051)
      tube(seal,.682,.685,.021,.021,-.051)
    }
  }
  // Variable optic, heat jacket and muzzle extension distinguish fire modes.
  cheek(ink,[[.226,top-.007],[.353,top-.008],[.328,top+.026],[.253,top+.032]],.038)
  const lens=long?.466:heavy?.387:.335
  tube(navy,long?.151:.215,lens,.025,.022,top+.036)
  tube(steel,lens-.049,lens,.023,.032,top+.036)
  tube(ink,lens,lens+.007,.03,.03,top+.036)
  tube(light,lens+.007,lens+.008,.02,.02,top+.036)
  if(long)pin(g,steel,[0,.118,-.288],[0,.138,-.288],.019)
  tube(steel,shroud-.014,length-.018,.019,.015)
  const brake=long?.143:fast?.073:.088
  tube(ink,length-brake,length-.011,long?.026:.029,.028)
  tube(steel,length-.016,length-.006,.029,.029)
  tube(ink,length-.006,length,.031,.03)
  tube(0x03080c,length,length+.001,.019)
  for(let k=0;k<3;k++)tube(dark,length-.029-k*.018,length-.023-k*.018,.031)
  return gloves(g,grip,p,t)
}
