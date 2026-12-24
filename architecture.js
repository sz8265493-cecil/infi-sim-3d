// All dimensions are in table inches. Static solids are baked by the map batcher.
import {stairOffset} from './stairs.js'
export function architecture({T,scene,box,cyl,group,mesh}){
  const pi=Math.PI, iron=0x26333d, trim=0x53616a, zinc=0x909892, ice=0x58e9f7,
    ivory=0xece2c8, gold=0xffbd45, glass=0x163746, red=0xa33429, darkRed=0x64272a
  const shops=[
    ['南埠茶楼','茗茶','SOUTH PIER'],['蓝湾航运','快运','BLUE BAY'],['兴隆机修','维修','WORKS'],['东港海关','海关','CUSTOMS'],
    ['云记食堂','面馆','YUN KITCHEN'],['七号码头','集运','PIER 07'],['海岬能源','充能','CAPE GRID'],['临海医务','急诊','CLINIC'],
    ['灯市酒家','酒家','LANTERN'],['远洋仓储','冷链','FREIGHT'],['新城五金','五金','HARDWARE'],['港区通信','电讯','RELAY']
  ]
  const palette=[
    [red,darkRed,0xe6c897,'#821f1c'],[0x435673,0x293449,ivory,'#233458'],
    [0x577768,0x304c44,0xc7c7a8,'#184a43'],[ivory,0x365068,0x738c97,'#304a59']
  ]

  // Textured faces need UVs, so keep them separate from the vertex-color batch.
  function plaque(g,x,y,z,w,h,bg,text,sub){
    box(g,iron,x,y,z,w+.07,h+.07,.072)
    const vertical=h>w,canvas=document.createElement('canvas')
    canvas.width=vertical?160:640;canvas.height=vertical?512:160
    const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
    ctx.fillStyle=ctx.strokeStyle='#ffedc5';ctx.lineWidth=3
    ctx.strokeRect(8,8,W-16,H-16)
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='900 '+(vertical?114:104)+'px "PingFang SC","Microsoft Yahei",sans-serif'
    if(vertical){
      ;[...text].forEach((s,i)=>ctx.fillText(s,W/2,165+i*163,124))
      ctx.fillStyle='#ffc85e'
      for(const cy of [56,H-56]){ctx.beginPath();ctx.arc(W/2,cy,12,0,pi*2);ctx.fill()}
    }else{
      ctx.fillText([...text].join(' '),W/2,68,565)
      ctx.font='700 22px sans-serif';ctx.fillStyle='#ffcb65'
      ctx.fillText(sub,W/2,130,530)
      for(const a of [30,W-133])ctx.fillRect(a,129,103,3)
    }
    const tex=new T.CanvasTexture(canvas)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}))
    g.updateWorldMatrix(true,false)
    panel.position.set(x,y,z+.038).applyMatrix4(g.matrixWorld)
    g.getWorldQuaternion(panel.quaternion)
    scene.attach(panel)
  }
  function brace(g,c,x1,y1,x2,y2,z,t=.085){
    const b=box(g,c,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),t,.065)
    b.rotation.z=Math.atan2(y2-y1,x2-x1)
  }
  // All twelve roofs are playable. Ducting, solar cells and fan grilles
  // are embedded under a flush cover; no mast occupies the landing zone.
  function roofDeck(g,w,d,h,kind,light,paint,accent){
    const deck=group(g,0,h,0)
    const tile=(c,x,y,a,b,level=0)=>box(deck,c,x,.003+level*.004,y,a,.006,b)
    tile(0x607478,0,0,w-.09,d-.09)
    tile(iron,0,0,w-.62,d-.62,1)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      tile(0x83918d,i*(w-.71)/3,j*(d-.71)/3,(w-.79)/3,(d-.79)/3,2)
    // A short double chevron marks the landing edge on each facade.
    for(let i=0;i<4;i++){
      const a=group(deck);a.rotation.y=i*pi/2
      const z=(i%2?w:d)/2,half=(i%2?d:w)/2
      box(a,paint,0,.012,z-.15,half*2-.28,.007,.18)
      for(let f of [-1,1]){
        box(a,accent,f*(half/2+.17),.018,z-.15,half-.65,.008,.036)
        box(a,light,f*(half-.37),.022,z-.15,.18,.009,.09)
        for(let j=0;j<2;j++)box(a,gold,f*.115,.019,z-.16-j*.139,.266,.009,.055,f*.48)
      }
    }
    if(kind===1||kind===0){
      for(let i=-1;i<=1;i++){
        const x=i*w*.204
        tile(zinc,x,0,w*.191,d*.37,3)
        tile(kind===1?0x244365:0x824f36,x,0,w*.174,d*.344,4)
        for(let j=-2;j<=2;j++)tile(kind===1?0x477094:0xdfa260,x,d*.06*j,w*.171,.023,5)
        tile(trim,x,0,.021,d*.344,6)
      }
    }else{
      for(let f of [-1,1]){
        const x=f*w*.156,r=d*.126
        tile(trim,x,0,r*2.28,r*2.28,3)
        cyl(deck,zinc,x,.021,0,r,.009,24)
        cyl(deck,iron,x,.028,0,r*.86,.006,24)
        for(let j=0;j<6;j++)box(deck,trim,x,.035,0,r*1.65,.007,.045,j*pi/6)
        cyl(deck,accent,x,.043,0,r*.19,.009,10)
      }
    }
  }
  return function building(parent,w,d,h,id){
    const index=(id+11)%12,kind=index%4,[paint,shade,accent,bg]=palette[kind]
    const [name,short,roman]=shops[index],tea=kind===0,light=tea?gold:ice
    const tall=h>=4.65,base=tall?Math.min(3.55,h*.59):h
    function level(g,W,D,H,upper){
      box(g,iron,0,H/2,0,W-.18,H,D-.18)
      box(g,shade,0,.105,0,W,.21,D)
      box(g,trim,0,.264,0,W+.03,.094,D+.03)
      box(g,shade,0,H-.21,0,W+.055,.25,D+.055)
      box(g,iron,0,H-.057,0,W+.16,.114,D+.16)
      box(g,0x84908b,0,H-.022,0,W-.16,.043,D-.16)
      for(let k=0;k<4;k++){
        const width=k%2?D:W,depth=k%2?W:D,L=width/2
        const axis=group(g);axis.rotation.y=k*pi/2
        const f=group(axis,0,0,depth/2)
        const b=(c,x,y,z,s,t,r)=>box(f,c,x,y,z,s,t,r)
        const span=width-.52,bays=Math.max(3,Math.round(span/.99)),pitch=span/bays
        for(let j=0;j<bays;j++){
          const x=(j+.5)*pitch-span/2
          b(paint,x,H/2-.02,-.051,pitch-.024,H-.71,.1)
          b(shade,x,.44,.009,pitch-.059,.19,.04)
        }
        for(let s of [-1,1]){
          const x=s*(L-.154)
          b(iron,x,H/2,-.028,.226,H-.38,.147)
          b(upper?shade:trim,x,H/2,.055,.118,H-.54,.037)
          for(const y of [.49,H-.48])b(accent,x,y,.078,.186,.168,.042)
          b(light,x,H-.78,.081,.047,.225,.03)
        }
        b(shade,0,H-.408,.015,span,.093,.061)
        b(accent,0,H-.25,.039,span-.085,.058,.03)
        function windows(x,y,sw,sh,n,warm){
          b(iron,x,y,.018,sw+.08,sh+.105,.051)
          const pw=sw/n
          for(let j=0;j<n;j++){
            const cx=x-sw/2+(j+.5)*pw
            b(warm?0x955339:glass,cx,y,.048,pw-.057,sh,.032)
            b(warm?0xffbd6a:0x3f6878,cx,y+sh*.18,.067,pw-.086,sh*.45,.013)
            if(warm)b(darkRed,cx,y,.08,.037,sh,.018)
          }
          b(trim,x,y-sh/2-.044,.058,sw+.13,.061,.111)
          b(shade,x,y+sh/2+.077,.081,sw+.22,.084,.172)
        }
        if(!upper&&k===0){
          const top=Math.min(2.18,H-.91)
          if(tea){
            const n=width<4.4?2:3,p=(span-.12)/n
            for(let j=0;j<n;j++){
              const x=(j-(n-1)/2)*p
              b(darkRed,x,top/2,.015,p-.03,top,.062)
              windows(x,top*.5,p-.23,top*.63,2,true)
              for(const s of [-1,1]){
                b(red,x+s*(p/2-.062),top/2,.085,.093,top,.068)
                brace(f,accent,x+s*(p/2-.084),top-.48,x+s*(p/2-.4),top-.155,.098,.072)
              }
            }
            b(darkRed,0,top+.024,.2,span+.3,.127,.617)
            b(iron,0,top+.125,.17,span+.43,.106,.71)
            for(let j=0;j<n;j++){
              const x=(j-(n-1)/2)*p
              cyl(f,gold,x,top-.178,.375,.102,.207,8)
              cyl(f,darkRed,x,top-.299,.375,.083,.046,8)
            }
          }else{
            const sw=Math.min(2.86,span*.69)
            b(iron,0,top/2,.021,sw+.24,top,.074)
            for(let j=0;j<10;j++)b(j===1?shade:trim,0,(j+.5)*top/10,.069,sw,top/10-.021,.056)
            for(const s of [-1,1])b(accent,s*(sw/2+.066),top/2,.081,.06,top,.051)
            b(shade,0,top+.05,.13,sw+.35,.105,.42)
            b(light,0,top+.025,.347,sw*.66,.036,.026)
            b(iron,sw/2+.223,1.19,.056,.188,.355,.088)
            b(light,sw/2+.223,1.24,.105,.116,.093,.018)
          }
          if(!tea){
            for(let side of [-1,1]){
              const x=side*(Math.min(2.86,span*.69)*.5-.175)
              for(let j=0;j<4;j++)b(gold,x,.31+j*.175,.11,.159,.075,.014).rotation.z=.5
            }
            const w0=span*.22
            b(iron,0,top*.565,.11,w0+.11,.41,.03)
            for(let j=-1;j<=1;j++)b(kind===3?0x72e0de:gold,j*w0*.303,top*.565,.131,w0*.143,.221,.026).rotation.z=-.32
            if(id===8){
              b(0xf1ebd8,-L+.43,1.2,.18,.372,.44,.07)
              b(red,-L+.43,1.2,.224,.095,.348,.038)
              b(red,-L+.43,1.2,.224,.307,.109,.038)
            }
          }
          const sign=stairOffset(id,k)
          plaque(f,sign,top+.479,.095,Math.min(2.56,span-.14-2*Math.abs(sign)),.59,bg,name,roman+'   /   '+String(id).padStart(2,'0'))
        }else{
          const y=H*.583,sh=Math.min(.883,H*.275)
          windows(0,y,span-.35,sh,bays+1,tea)
          if(k%2===0||upper){
            b(iron,0,y-sh*.5-.118,.113,span,.077,.301)
            for(let s of [-1,1])brace(f,accent,s*(L-.34),H-.49,s*(L-.68),y+sh*.52,.077)
            for(let i=0;i<4;i++)b(trim,0,.587+i*.085,.047,span*.48,.043,.065)
          }else{
            const x=L-.527
            cyl(f,trim,x,H*.49,.042,.073,H-.51,8)
            for(const y0 of [.39,H*.41,H-.478])cyl(f,iron,x,y0,.04,.078,.11,8)
            b(iron,-x,.78,.032,.409,.67,.127)
            b(zinc,-x,.78,.094,.313,.576,.044)
            if(k===1&&!upper)plaque(f,-x,H-.72,.138,.405,1.294,bg,short)
            for(const s of [-1,1])brace(f,shade,s*(L-.31),.44,s*(L-.81),y-sh*.5-.11,.053,.117)
          }
        }
      }
    }
    level(parent,w,d,base,false)
    if(tall)level(group(parent,0,base,0),w,d,h-base,true)
    roofDeck(parent,w,d,h,kind,light,paint,accent)
    if(tea){
      for(let side of [-1,1]){
        const f=group(parent,0,0,0);f.rotation.y=side*pi/2
        const z=w/2+.14,top=base-.68
        box(f,darkRed,0,top,z,d*.84,.058,.27)
        for(let j=-1;j<=1;j++){
          const x=j*d*.259
          cyl(f,iron,x,top-.091,z+.09,.022,.21,6)
          cyl(f,0xdd3b20,x,top-.329,z+.09,.152,.316,10,.127)
          for(let dy of [-.16,.16])cyl(f,gold,x,top-.33+dy,z+.09,.113,.046,8)
        }
      }
    }
    return name
  }
}
