// Harbour deck. All drawing coordinates use the same inch scale as the board.
// A private seed keeps the print identical across matches without consuming dice.
export function pavement({T,scene,footprints=[]}) {
  const sheet=document.createElement('canvas'), px=64, N=48*px
  sheet.width=sheet.height=N
  const g=sheet.getContext('2d',{alpha:false}), pi=Math.PI
  g.setTransform(px,0,0,px,N/2,N/2)
  let seed=392617
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const choose=a=>a[Math.floor(rnd()*a.length)]
  const ink='#353f40', gold='#edb34e', ivory='#eee5c9'
  function at(x,y,a,fn){
    g.save();g.translate(x,y);g.rotate(a);fn();g.restore()
  }
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function line(points,c,w,dash=[]){
    g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    g.strokeStyle=c;g.lineWidth=w;g.setLineDash(dash);g.stroke()
  }
  function disc(x,y,r,c){g.beginPath();g.arc(x,y,r,0,2*pi);g.fillStyle=c;g.fill()}
  function label(s,x,y,size,w,c){
    g.textAlign='center';g.textBaseline='middle'
    g.font='900 '+size*px+'px "Arial Black","PingFang SC",sans-serif'
    g.save();g.scale(1/px,1/px);g.fillStyle=c;g.fillText(s,x*px,y*px,w*px);g.restore()
  }
  function plate(x,y,w,h,cut,c){
    g.beginPath();g.moveTo(x+cut,y);g.lineTo(x+w,y)
    g.lineTo(x+w,y+h-cut);g.lineTo(x+w-cut,y+h)
    g.lineTo(x,y+h);g.lineTo(x,y+cut)
    g.closePath();g.fillStyle=c;g.fill()
  }
  function caution(x,y,w,h){
    rect(x,y,w,h,ink)
    for(let i=0;i+h*1.85<w;i+=h*1.54){
      g.beginPath();g.moveTo(x+i,y+h);g.lineTo(x+i+h*.8,y+h)
      g.lineTo(x+i+h*1.8,y);g.lineTo(x+i+h,y)
      g.fillStyle=gold;g.fill()
    }
  }
  function drain(x,y,a){
    at(x,y,a,()=>{
      plate(-.67,-.216,1.34,.49,.09,'#c6bc9f')
      plate(-.67,-.25,1.34,.49,.09,ink)
      rect(-.56,-.18,1.12,.36,'#776e5e')
      for(let i=0;i<10;i++)rect(-.53+i*.11,-.143,.069,.287,'#2b3437')
    })
  }
  function hatch(x,y,a){
    at(x,y,a,()=>{
      disc(0,.025,.66,'#cdc19d');disc(0,0,.66,ink)
      disc(0,0,.61,'#827765');disc(0,0,.5,ink);disc(0,0,.46,'#6d7871')
      for(let k=0;k<12;k++)at(0,0,k*pi/6,()=>{
        disc(0,.56,.032,'#363839')
        if(!(k%3))rect(-.085,.398,.17,.09,ink)
      })
      for(let i=-2;i<=2;i++)rect(-.26,.11*i-.032,.52,.064,'#384343')
      rect(-.19,-.049,.38,.098,'#cf9e58')
    })
  }
  // Staggered, chamfered sheet metal with inset removable service plates.
  rect(-24,-24,48,48,'#42494a')
  for(let y=-25;y<24;){
    const h=1.9+rnd()*2.8
    for(let x=-25-rnd()*3;x<24;){
      const w=2.4+rnd()*4.1
      const c=choose(['#65827b','#688581','#65827e','#657573','#706f64','#88776a','#697671','#62898a','#79867a','#5b7173'])
      const cut=.12+rnd()*.26
      plate(x+.025,y+.044,w-.058,h-.057,cut,'#9c9d89')
      plate(x+.028,y+.078,w-.102,h-.122,cut,c)
      line([[x+.12,y+h-.26],[x+.12,y+cut+.1],[x+cut+.09,y+.16],[x+w-.28,y+.16]],'#30474d80',.023)
      if(rnd()<.58){
        rect(x+w-.53,y+.09,.39,h-.2,'#2e393c38')
        for(let q=y+.29;q<y+h-.4;q+=.48)rect(x+w-.48,q,.29,.034,'#30404395')
      }
      if(rnd()<.37){
        const p=x+.3,t=y+.33
        plate(p,t,1.61,1.12,.16,ink)
        plate(p+.044,t+.044,1.52,1.03,.135,'#887b67')
        drain(p+.78,t+.42,0)
        rect(p+.21,t+.85,.42,.06,gold)
        rect(p+.73,t+.85,.15,.06,ink)
      }
      if(rnd()<.19)hatch(x+w*.63,y+h*.59,pi*.5)
      for(const [u,v] of [[x+.22,y+h-.22],[x+w-.24,y+.25],[x+.5,y+.26],[x+w-.56,y+h-.25]]){
        disc(u,v+.028,.05,'#b2ac90');disc(u,v,.05,'#3c4845')
      }
      x+=w
    }
    y+=h
  }
  // Stroke all approaches together, so the margins stop at the junctions.
  const roads=[
    [2.25,[[-27,-11.5],[27,-11.5]]],[2.25,[[-27,11.5],[27,11.5]]],
    [2.8,[[-9.5,-27],[-9.5,27]]],[2.8,[[9.5,-27],[9.5,27]]],
    [4.75,[[-28,14],[28,-14]]],
    [5.2,[[0,-27],[0,-15],[-1.25,-12],[-1.25,-7],[0,-3.5],[0,3.5],[1.25,7],[1.25,12],[0,15],[0,27]]]
  ]
  g.lineJoin='round'
  for(const [offset,c] of [[.76,'#34333077'],[.56,'#554839'],[.47,'#99816a'],[.28,'#564a3f'],[.1,'#8e7961'],[0,'#c3ad8a'],[-.22,'#ae9274'],[-.29,'#bfab89'],[-.66,'#c9b693']]){
    for(const [width,path] of roads)line(path,c,width+offset)
  }
  // Hairline expansion joints, paired guide grooves and polished wheel tracks.
  for(const [width,path] of roads)for(let k=1;k<path.length;k++){
    const [x,y]=path[k-1],dx=path[k][0]-x,dy=path[k][1]-y,L=Math.hypot(dx,dy)
    at(x,y,Math.atan2(dy,dx),()=>{
      const w=width*.5-.21
      for(const s of [-1,1]){
        const z=s*w
        rect(0,z*.63,L,.2,'#76614c13')
        rect(0,z*.39,L,.12,'#fffae51a')
        line([[0,z],[L,z]],'#6d573b59',.032)
        line([[0,z*.93],[L,z*.93]],'#f3e2b58c',.025)
        if(width>4)line([[0,z*.877],[L,z*.877]],'#f8ecd1b6',.065,[1.2,.14,.22,.16])
      }
      for(let p=1.2;p<L;p+=2.25+rnd()*1.98){
        line([[p,-w],[p,-w*.55],[p+.18,-w*.55+.18],[p+.18,w]],'#66513d66',.03)
        rect(p+.21,-w*.55+.18,.036,1.55*w-.18,'#ffefd981')
        for(const s of [-1,1])rect(p+.36,w*s*.82,.11,.048,'#735c4a')
      }
      if(width>4&&L>6)line([[0,0],[L,0]],'#f6ecd3bf',.066,[.63,.42])
    })
  }
  function waymark(x,y,a,s){
    at(x,y,a,()=>{
      g.globalAlpha=.78
      const c='#ffefd0'
      line([[-.38,-.23],[0,-.62],[.38,-.23]],c,.158)
      line([[-.38,.14],[0,-.25],[.38,.14]],c,.158)
      rect(-.081,.03,.162,.46,c)
      if(s)label(s,0,.88,.33,1.5,'#604e3e')
    })
  }
  function crossing(x,y,a,w){
    at(x,y,a,()=>{
      g.globalAlpha=.78
      rect(-w/2,-.63,w,.074,ivory)
      const n=Math.floor(w/.46)
      for(let j=0;j<n;j++)rect(-w/2+(j+.18)*w/n,-.38,.56*w/n,.91,ivory)
    })
  }
  for(const s of [-1,1])at(0,0,s===1?0:pi,()=>{
    crossing(0,15.8,0,4.4);crossing(1.25,8.7,0,4.1)
    crossing(-12.65,6.325,Math.atan2(2,1),3.9)
    waymark(-.88,19.5,0,'中 继 站');waymark(.98,21.8,pi,s===1?'南 港':'北 港')
    waymark(1.96,6.21,pi-.32);waymark(-6.3,4.14,Math.atan2(2,1),'通 行')
    waymark(9.5,16.6,0);waymark(-9.5,8.67,pi)
    waymark(-5.4,11.5,pi/2);waymark(15.1,11.5,-pi/2)
    drain(-2.01,17.63,pi/2);drain(3.16,10.06,pi/2);drain(8.45,19.68,pi/2)
    hatch(-9.5,11.5,0);hatch(9.5,-4.75,-.464);hatch(1.13,17.83,0)
    for(const x of [-18,-7,5.1,17]){
      const c=s===1?'#20626a':'#943e2c'
      plate(x-1.44,12.13,2.88,.47,.12,c)
      label(s===1?'部署区  /  01':'部署区  /  02',x,12.37,.31,2.41,ivory)
    }
    line([[-24,12],[24,12]],s===1?'#20626ab0':'#943e2ca8',.07,[.5,.17,.12,.17])
    for(const [x,y,zone] of [[-16,13.9,'1'],[5.8,8.8,'2'],[16.3,1.3,'3'],[-5.9,21.74,'4']]){
      at(x,y,0,()=>{
        g.globalAlpha=.68
        label((s===1?'S':'N')+'–0'+zone,0,0,1.18,2.97,ivory)
        rect(-1.49,-.72,2.96,.05,ivory)
        label('货 运 区    /    CARGO',0,.79,.29,2.93,ivory)
      })
    }
    for(let j=-23;j<=21;j+=4){
      caution(j,23.53,2.96,.27)
      at(23.8,j,pi/2,()=>caution(0,0,2.96,.27))
    }
  })
  // Contact shade follows rotated footprints. Service aprons and abrasion collect
  // at wall edges, instead of forming a second set of orthogonal paving blocks.
  for(const f of footprints)at(f.x,f.y,-(f.rot||0),()=>{
    const w=f.w/2,h=f.d/2,building=f.type==='building'
    if(building){
      plate(-w-.33,-h-.33,w*2+.66,h*2+.66,.26,'#383f3e')
      plate(-w-.27,-h-.27,w*2+.54,h*2+.54,.22,'#927e63')
      for(const a of [0,pi])at(0,0,a,()=>{
        caution(-w+.13,h+.32,Math.min(1.84,w),.19)
        drain(w-.79,h+.33,0)
      })
    }
    for(let k=11;k>0;k--){
      const r=(building?.76:.43)*(k/11)**1.7
      g.lineWidth=r*2;g.strokeStyle=k>7?'#281e1410':'#1f191817'
      g.strokeRect(-w,-h,2*w,2*h)
    }
    for(let j=0;j<90;j++){
      const d=rnd()**3*.76,side=rnd()<.5?-1:1
      const [x,y]=rnd()<.5?[side*(w+d),(rnd()*2-1)*h]:[(rnd()*2-1)*w,side*(h+d)]
      rect(x,y,rnd()*.073,.02+rnd()*.036,'#30232059')
    }
  })
  // Multiscale weathering built from a small random field and print grain.
  const mask=document.createElement('canvas')
  mask.width=mask.height=384
  const m=mask.getContext('2d'),field=m.createImageData(384,384)
  for(let i=0;i<field.data.length;i+=4){
    const n=rnd()
    field.data[i]=n<.5?44:238;field.data[i+1]=n<.5?41:221
    field.data[i+2]=n<.5?37:197;field.data[i+3]=Math.abs(n-.5)*48
  }
  m.putImageData(field,0,0)
  g.save();g.resetTransform()
  for(const res of [21,83,384])g.drawImage(mask,0,0,res,res,0,0,N,N)
  g.restore()
  for(let i=0;i<21000;i++){
    const x=rnd()*48-24,y=rnd()*48-24
    rect(x,y,.018+rnd()**6*.19,.015+rnd()*.031,rnd()<.46?'#faf1d93c':'#3e322934')
  }
  const pixels=g.getImageData(0,0,N,N),data=pixels.data
  for(let i=0;i<data.length;i+=4){
    const v=(rnd()-.5)*17
    data[i]+=v;data[i+1]+=v;data[i+2]+=v
  }
  g.putImageData(pixels,0,0)
  const tex=new T.CanvasTexture(sheet)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  const floor=new T.Mesh(new T.PlaneGeometry(48,48),new T.MeshStandardMaterial({map:tex,roughness:.89,metalness:.04}))
  floor.rotation.x=-pi/2;floor.receiveShadow=true
  scene.add(floor)
  return floor
}
