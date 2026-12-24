import * as T from 'three'

// Shared visual language for the two Doctors. The green rescue tab and the
// injector are separate from the weapon and do not change its grip targets.
const mint=0x1c806c, white=0xe3e9dc, rescue=0x6ef3ca
function aidTab(g,x,y,z,size,t){
  const {group,bar,pin}=t
  const face=group(g,x,y,z)
  face.scale.setScalar(size)
  pin(face,0x173638,[0,0,-.009],[0,0,0],.062,.061,12)
  pin(face,mint,[0,0,-.014],[0,0,-.008],.054,.056,12)
  bar(face,white,0,0,-.016,.079,.023,.004)
  bar(face,white,0,0,-.0165,.023,.079,.004)
}
export function medicalBadge(pad,s,p,t){
  const {group,bar}=t
  const front=group(pad,s*.082,-.003,p.side?-.101:-.095)
  front.rotation.y=-s*.827
  aidTab(front,0,0,0,1.075,t)
  for(let j=0;j<2;j++)bar(pad,mint,s*(p.side?.118:.108),-.014,.026+j*.024,.009,.046,.013,-.24)
}
export function medicalPack(torso,p,t){
  const {group,form,bar,pin,line}=t
  const pack=group(torso,0,1.285,p.side?.265:.218)
  pack.rotation.x=p.side?0:-.095
  const band=p.side?mint:0xba6a2d
  form(pack,p.ink,[[-.157,.072,.034],[-.144,.12,.062],[.098,.129,.059],[.149,.071,.034]],12,.55)
  form(pack,white,[[-.142,.085,.054],[-.115,.117,.07],[.076,.12,.073],[.122,.102,.055]],12,.56)
  form(pack,band,[[.067,.122,.074],[.085,.121,.073],[.1,.117,.069]],12,.56)
  line(pack,p.dark,[[-.056,.101,0],[-.047,.155,0],[.047,.155,0],[.056,.101,0]],.013,8)
  const face=group(pack,0,-.015,.072)
  face.rotation.y=Math.PI
  aidTab(face,0,0,0,1.19,t)
  for(const s of [-1,1]){
    bar(face,p.steel,s*.094,.003,.001,.014,.172,.009)
    bar(face,p.ink,s*.094,.049,-.007,.025,.031,.009)
    const valve=group(pack,s*.142,-.013,-.009)
    pin(valve,p.dark,[0,-.111,0],[0,.112,0],.038,.04,10)
    pin(valve,mint,[0,-.084,0],[0,.09,0],.041,.041,10)
    pin(valve,rescue,[0,-.032,0],[0,.063,0],.042,.042,10)
    for(const a of [-1,1])pin(valve,white,[0,a*.075,0],[0,a*.109,0],.044,.043,10)
    pin(valve,p.steel,[0,.11,0],[0,.131,0],.029,.021)
    line(pack,p.dark,[[s*.14,.117,-.009],[s*.146,.145,-.047],[s*.106,.141,-.085],[s*.086,.103,-.112]],.009,7)
  }
  // Front-access side pouch: gauze roll, two locking clips and rescue badge.
  const bag=group(torso,p.side?.151:.14,.924,-.128)
  bag.rotation.y=-.413
  form(bag,p.soft,[[-.091,.067,.034],[-.065,.079,.049],[.061,.076,.052],[.085,.057,.041]],10,.45)
  bar(bag,white,0,.036,-.05,.138,.072,.016)
  for(const s of [-1,1])bar(bag,p.ink,s*.055,.011,-.061,.012,.083,.007)
  aidTab(bag,0,-.009,-.064,.723,t)
  pin(bag,white,[-.061,-.087,0],[.061,-.087,0],.028,.028,10)
  for(const s of [-1,1])pin(bag,band,[s*.032,-.087,0],[s*.047,-.087,0],.03)
}

export function mediKit(lower,p,t){
  // A short, covered dispensing head points toward the hand. Interlocking
  // ferrules flank the bright fluid cell on the outer side of the forearm.
  const {group,form,bar,pin}=t
  const pod=group(lower,-.072,.145,.019)
  pod.rotation.y=Math.PI/2
  const ferrule=(color,a,b,r,q=r)=>pin(pod,color,[0,a,-.023],[0,b,-.023],r,q,10)
  form(pod,p.dark,[[-.084,.038,.021],[-.066,.052,.023],[.076,.052,.021],[.092,.032,.022]],10,.61)
  ferrule(p.steel,-.117,-.094,.013,.022)
  ferrule(mint,-.096,-.073,.024,.031)
  ferrule(white,-.078,-.039,.033,.035)
  ferrule(rescue,-.041,.049,.025)
  ferrule(white,.047,.083,.035,.032)
  ferrule(p.steel,.083,.107,.026,.016)
  for(const s of [-1,1])bar(pod,p.ink,s*.027,0,-.027,.01,.11,.012)
  for(let j=0;j<4;j++)bar(pod,mint,.006,-.025+.019*j,-.048,.015,.005,.004)
}

// Split hanging cloth: each fold is sampled in 3D, coloured on both sides.
// Back panels clear the hip brace. The central tab hangs free of the knees.
export function fieldSkirt(torso,p,t){
  const {slot,side}=p
  const spec=side?{
    0:[.428,0x7e2830,0xc6c7ae],1:[.502,0x1d2f45,0xa63331],2:[.232,0x48617c,0xb44836],
    3:[.659,0xdbded5,0x5385a0],4:[.432,0x9baab5,0x233749],5:[.474,white,mint],
    6:[.564,0x151f28,0x728079],7:[.416,0x192935,0xbfc6be],9:[.278,0x823236,0xd2aa72]
  }:{
    5:[.214,0xdedcce,0xb4763d],6:[.276,0x524461,0x918d9f],7:[.391,0x433a5a,0x86a292],
    8:[.403,0xc8cabe,0x9c572d],9:[.563,0x45513f,0xc58d4a]
  }
  if(!spec[slot])return
  const [length,cloth,edge]=spec[slot]
  const tab=(!side&&[6,7].includes(slot))||(side&&[2,9].includes(slot))
  const cape=side&&[1,3,6].includes(slot)
  const hem=slot===5
  const sections=tab?[1]:[-1,1]
  for(const s of sections){
    const kx=tab?.086:hem?.122:.157
    function fall(a,u){
      const w=Math.sin(u*1.6),pleat=Math.sin((a*2+.23*u)*Math.PI)
      const x=tab?(a-.5)*kx*1.8+.029*w:s*(.004+kx*a+.023*u)+w*(s*.059+.023)
      const y=.956-u*(length+.033*pleat-.062*a+.028*s)
      const z=tab?-.149-.077*w+.015*pleat:.135-.062*a+w*(Math.min(.184,length*.33)+.022*s)-.028*pleat
      return [x,y,z]
    }
    const n=9,m=9,P=[],I=[]
    for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
      P.push(...fall(k/n,j/m))
      const q=j*(n+1)+k
      if(k&&j)I.push(q-n-2,q-n-1,q,q-n-2,q,q-1)
    }
    for(const flip of [-1,1]){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(P,3))
      g.setIndex(flip===1?I:I.slice().reverse())
      g.computeVertexNormals()
      t.mesh(torso,g,cloth,0,0,0)
    }
    for(const a of tab?[.11,.88]:[.918])t.line(torso,edge,Array.from({length:10},(_,j)=>fall(a,j/9)),.006,12)
    t.line(torso,edge,Array.from({length:10},(_,j)=>fall(j/9,.937)),.005,11)
    if(cape)t.line(torso,edge,Array.from({length:10},(_,j)=>fall(.854,j/9)),.003,12)
  }
}
