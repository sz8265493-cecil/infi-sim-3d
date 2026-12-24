// New geometry for helmets with a rolled outer shell. Local front is -Z.
// Plates follow the underlying curve so their edges stay thin in the portraits.
export function oceanHelm({slot,c,rim,ink,steel,loft,shield,pin,path,surface}){
 const knight=[0,1,3,4,7].includes(slot),light=slot===2||slot===9
 const base=0x0c1922,alloy=0x7d929e,porcelain=0xdeddd0,seal=0x101c22
 const top=[c,0x253745,0x234f6e,0xc7c9ba,0x294459,porcelain,0x232c32,0xd8ddd8,0x315774,c][slot]
 const lower=slot===1||slot===6?0x273039:slot===5||slot===7?porcelain:knight?c:0x475e69
 const eye=slot===5?0x87ddd1:0xff7040,reflect=slot===5?0xc2fff8:0xffc567
 const stripe=slot===5?0x1c806c:slot===7?0x47525b:slot===3?0x9b7637:0xd7dcce
 const scale=knight?1:.94
 function patch(color,rows,angle,depth=0,n=18){
   const points=[],indices=[]
   for(const [j,[y,w,l,z,tip=0]] of rows.entries()){
     for(let i=0;i<=n;i++){
       const a=angle*(2*i/n-1),k=Math.cos(a)
       points.push([Math.sin(a)*(w+depth),y+tip*k**5,z-(l+depth)*k])
       const m=points.length-1
       if(i&&j)indices.push(m-n-2,m-1,m-n-1,m-1,m,m-n-1)
     }
   }
   surface(color,points,indices,true)
 }
 loft(base,[[-119,41,56,-11,6],[-98,62,79,-16,10],[-63,79,89,-9,11],[-25,88,99,-5,9],[38,90,103,2,8],[85,64,79,9],[109,16,24,12]],20)
 loft(steel,[[-84,66,76,0],[-78,80,91,7],[-44,86,99,12],[-29,88,98,8]],24)
 loft(base,[[-45,91,108,-1,9,-9],[12,95,117,2,6,-6],[34,93,114,0,2]],24)
 // Visor is a continuous smoked band under the brow. Two edges catch light.
 const slit=knight?9:light?27:17,high=knight?1:7
 patch(0x101f2a,[[high-slit-6,92,126,0,-3],[high,96,127,0,-5],[high+6,94,124,0,-5]],1.2)
 patch(knight?0xb73d22:0x405465,[[high-slit,94,126,0,-3],[high-1,96,128,0,-5]],1.06,1)
 patch(eye,[[high-5,97,129,0,-4],[high-1,97,129,0,-5]],1.02,1)
 patch(reflect,[[high-4,97,129,0,-5],[high-2,97,129,0,-5]],.86,1.7)
 loft(ink,[[high,97,115,1,16,-3],[high+7,98,120,4,13,-4],[high+11,93,114,4,9],[39,86,108,4,6],[82,65,92,6],[108,32,45,3]],28)
 loft(top,[[high+6,97,122,3,11,-4],[high+11,99,123,5,11,-5],[36,100,119,6,10],[59,94,117,6,8],[81,84,103,7,6],[98,68,85,8,3],[110,48,62,10],[119,23,28,8],[120,3,3,6]],28)
 if(slot===5){
   patch(stripe,[[16,100,121,0],[37,99,124,0],[58,93,118,0],[78,84,105,0],[97,66,84,0],[110,45,64,0],[120,24,29,0]],.194,3,8)
 }
 // One-piece hinged front plate, with a narrow vertical radiator for the heavy suits.
 const z=knight?-136:-129,upper=high-slit-3
 loft(lower,[[-115,27,49,-40,10],[-106,53,69,-30,10],[-77,74,89,-20,17],[-49,82,105,-9,14],[upper-8,90,113,-4,11,-2],[upper,92,112,-3,14,-3]],24)
 if(knight){
  shield(base,[[-10,2,-130],[10,2,-130],[14,-48,-133],[4,-94,-125],[-4,-94,-125],[-14,-48,-133]],1.5)
  shield(eye,[[-2,0,-134],[2,0,-134],[3,-46,-136],[0,-68,-133],[-3,-46,-136]],1)
  shield(stripe,[[-3,6,-130],[3,6,-130],[3,44,-119],[1,65,-109],[-2,65,-109],[-3,44,-119]],1,6)
 }else{
  shield(seal,[[-38,-60,-117],[0,-51,-133],[38,-60,-117],[29,-91,-110],[0,-107,-115],[-29,-91,-110]],2,4)
  for(let i=0;i<3;i++)path(i===0?alloy:steel,[[-26,-67-i*10,-127+3*i],[0,-62-i*10,-137+4*i],[26,-67-i*10,-127+3*i]],2.1)
 }
 for(const s of [-1,1]){
  const side=(col,A,b=2,d=4)=>shield(col,A.map(([x,y,z])=>[x*s,y,z]),b,d)
  side(steel,[[83,4,-60],[97,-8,-31],[88,-55,-28],[51,-97,-80],[38,-80,-110],[73,-45,-82]],2,9)
  side(lower,[[91,-9,-57],[97,-21,-33],[87,-50,-45],[55,-90,-91],[39,-68,-112],[73,-32,-87]],2,10)
  if(knight){
   side(top,[[12,-17,z+6],[63,-12,-99],[74,-30,-81],[50,-84,-97],[15,-104,-113],[8,-64,z+6]],2,7)
   for(let j=0;j<4;j++){
    const x=18+8*j,y=-48+j*3,a=-132+j*5
    path(ink,[[s*x,y,a],[s*(x+1),y-13,a+1],[s*(x+1),y-20,a+3]],1.8)
   }
   side(stripe,[[46,21,-118],[62,36,-102],[82,52,-64],[92,31,-46],[72,35,-87]],1,3)
  }
  side(base,[[87,36,-46],[100,33,-23],[101,-17,7],[95,-65,18],[80,-53,58],[81,32,60]],4,6)
  side(top,[[90,34,-32],[102,13,-16],[103,-32,-7],[94,-52,17],[84,-43,61],[85,18,69]],3)
  for(const [x,r,col] of [[91,26,base],[104,21,alloy],[108,17,lower],[110,10,seal],[111,4,eye]]){
    pin(col,[x*s,-13,-9],[(x+(x===91?14:4))*s,-13,-9],r,r*.96,14)
  }
  path(seal,[[s*69,67,-73],[s*83,65,-38],[s*89,60,12],[s*81,58,56],[s*62,54,95]],1.6)
  for(let k=0;k<3;k++)pin(k?seal:steel,[s*93,-13+10*k,51],[s*60,-8+10*k,90],2.7)
  if(knight||slot===8||s===1&&slot===9){
    const height=[144,169,0,127,151,0,0,160,115,96][slot]
    const span=[136,100,0,127,120,0,0,141,95,108][slot]
    const P=q=>[(87+q*(span-87))*s,1+height*q,42+q*(slot===1?43:23)]
    pin(ink,P(0),P(.26),16,13,10)
    pin(alloy,P(.24),P(.88),11,7,9)
    pin(c,P(.31),P(.61),12,10,9)
    pin(seal,P(.69),P(1),10,6,9)
    pin(eye,P(.75),P(.8),10,10,9)
    pin(rim,P(.83),P(.87),9,9,9)
  }
  if(slot===6||slot===9){
    const x=s*44
    pin(seal,[x,-4,-98],[x,-4,-133],22,19,16)
    pin(alloy,[x,-4,-133],[x,-4,-135],18,16,16)
    pin(base,[x,-4,-135],[x,-4,-137],14,14,14)
    pin(eye,[x,-4,-137],[x,-4,-139],9,9,14)
  }
  path(ink,[[s*82,-44,-25],[s*84,-70,-5],[s*75,-79,31],[s*53,-77,57]],6)
  if(slot===6)side(0x1a242e,[[87,31,-76],[86,77,-27],[96,49,57],[107,-94,84],[115,-128,-40],[90,-61,-64]],5,13)
 }
 if(light)shield(top,[[-86,26,-58],[-94,21,-134],[-51,14,-149],[51,14,-149],[94,21,-134],[86,26,-58]],4)
 if(slot===6)loft(0x20272c,[[32,111,128,5,23,-14],[72,103,128,9,14],[109,74,94,12,10],[131,43,66,8],[135,10,19,6]],18)
 if([0,4,7].includes(slot)){
  shield(steel,[[-12,78,-103],[-15,102,-78],[-16,124,-14],[16,124,-14],[15,102,-78],[12,78,-103]],3,7)
  path(stripe,[[0,89,-97],[0,106,-75],[0,126,-23],[0,125,29],[0,105,80]],3)
 }
 for(let j=0;j<4;j++)pin(j===2?eye:base,[-26,22-j*12,121],[26,22-j*12,121],3,3,6)
}
export function sensorHead({c,steel,loft,shield,pin,path}){
 const dark=0x0b171e,caseColor=0x354536
 loft(dark,[[-114,37,51,-7],[-88,47,65,4],[-54,64,72,7],[0,85,91,8],[34,79,88,13],[70,36,45,25]],12)
 loft(caseColor,[[-14,86,99,8,8],[21,95,116,4,23],[59,89,104,12,16],[72,65,79,11,14],[79,20,27,13]],10)
 shield(dark,[[-64,20,-116],[-36,33,-126],[44,30,-122],[74,8,-105],[68,-31,-99],[16,-87,-107],[-55,-51,-102]],3)
 for(const [x,y,r] of [[-17,-8,31],[36,-5,16],[29,-44,11],[-11,-60,7]]){
   for(const [z,k,col] of [[-100,1.19,steel],[-131,1.06,dark],[-135,.78,0x1d5d60],[-138,.54,0x64f5cb],[-140,.26,0xbefff0]]){
    pin(col,[x,y,z],[x,y,z-(z===-100?32:4)],k*r,k*r,14)
   }
 }
 for(const s of [-1,1]){
  pin(steel,[s*70,12,26],[s*89,-45,0],23,12,8)
  pin(c,[s*78,42,24],[s*101,8,66],16,12,8)
  pin(dark,[s*80,31,47],[s*98,128,93],5,2)
  for(let i=0;i<4;i++)path(i===2?c:steel,[[s*(26+i*7),-29,-68],[s*(41+i*7),-80,-49],[s*(23+i*7),-112,-21]],3)
 }
}
