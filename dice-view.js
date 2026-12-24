import {IcosahedronGeometry, Matrix4, Quaternion, Vector3} from 'three'
import {impact} from './impact.js'
import {describeDice,faceLight,revealLight,stageLight,dieAura,dieLabel,outcomeRing,readout} from './roll-light.js'

// Keep the twenty physical faces fixed throughout the toss. Opposites sum to 21.
const geometry = new IcosahedronGeometry(1, 0)
const faces = [], orientations = []
const V = (...coords) => new Vector3(...coords)
for (let i=0; i<20; i++) {
  const points = [0,1,2].map(j=>V().fromBufferAttribute(geometry.attributes.position, i*3+j))
  const normal = V().add(points[0]).add(points[1]).add(points[2]).normalize()
  const top = points.reduce((u,v)=>u.y>v.y ? u : v)
  const up = top.clone().projectOnPlane(normal).normalize()
  const right = V().crossVectors(up,normal)
  const opposite = faces.find(f=>f.normal.dot(normal)<-.9999)
  const number = opposite ? 21-opposite.number : faces.filter(f=>f.first).length + 1
  const basis = new Matrix4().makeBasis(right,up,normal)
  orientations[number] = new Quaternion().setFromRotationMatrix(basis).invert()
  faces.push({normal,points,up,number,first:!opposite})
}
geometry.dispose()

const sun=V(-.51,.65,.59).normalize()
const palette=[
 {ink:'#88e1ff',bright:'#48baff',deep:'#0a54bb',hue:209,rgb:'38,144,255'},
 {ink:'#ffac9b',bright:'#ff6e57',deep:'#bf182e',hue:354,rgb:'240,57,61'}
]
const type='system-ui,"PingFang SC",sans-serif'
const clamp=a=>Math.min(1,Math.max(0,a))
const smooth=v=>{v=clamp(v);return v*v*(3-2*v)}
const jump=x=>x>=0&&x<=1?4*x*(1-x):0
const TAU=2*Math.PI
function polygon(g,points){
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()
}
function text(g,str,x,y,size,color,weight=650,maxWidth=2000,font=type){
 g.fillStyle=color;g.font=weight+' '+size+'px '+font
 g.fillText(str,x,y,maxWidth)
}
function glow(g,x,y,r,rgb,alpha){
 const halo=g.createRadialGradient(x,y,0,x,y,r)
 halo.addColorStop(0,'rgba('+rgb+','+alpha+')');halo.addColorStop(1,'rgba('+rgb+',0)')
 g.fillStyle=halo;g.fillRect(x-r,y-r,2*r,2*r)
}
function drawDie(g,x,y,r,value,side,t,i,status,reveal,loft){
 const theme=palette[side],sign=side?1:-1
 const local=t-.017*(i%4)
 if(local<0)return
 const settle=clamp(local/1.205),remain=(1-settle)**1.56
 const h=loft*(.69+.12*Math.cos(i*4+1))*(1-clamp(local/.68)**2)
          +r*(.87*jump((local-.68)/.29)+.29*jump((local-.97)/.205))
 const axis=V(.65,sign*(.89+.28*Math.cos(i*3.7)),.61*Math.sin(i*5+.73)).normalize()
 const spin=new Quaternion().setFromAxisAngle(axis,TAU*(1.58+i%3*.28)*remain)
 spin.multiply(orientations[value])
 const resting=settle===1
 const light=faceLight(status,side)
 const faded=status==='失败'||status==='抵消'
 const lit=reveal<0?0:smooth(reveal/.175)
 const win=!faded&&status!=='未过'
 const edgeRoom=side?g.canvas.clientWidth-x:x
 x+=remain*sign*Math.min(r*(1.6+.21*Math.cos(i)),Math.max(0,edgeRoom-1.4*r))
 g.save()
 g.globalAlpha=smooth(local/.135)
 if(!lit&&local>1.1)glow(g,x,y,r*1.65,theme.rgb,.13)
 dieAura(g,x,y,r,light,lit,reveal)
 // A soft contact shadow and three short rings share their timing with the soundtrack.
 g.save();g.translate(x,y+r*.85);g.scale(1,.26)
 glow(g,0,0,r*1.18,'0,0,0',.96-.68*clamp(h/120))
 for(const [j,t0] of [.68,.97,1.175].entries()){
   const k=(local-t0)/.235;if(k<0||k>1)continue
   g.beginPath();g.arc(0,0,r*(.33+k*(1.37-.22*j)),0,TAU)
   g.strokeStyle='rgba('+theme.rgb+','+(.86*(1-k))+')';g.lineWidth=4-j;g.stroke()
 }
 g.restore()
 g.save()
 const scale=r*(1+.32*remain+.053*jump(reveal/.28)*(win?1:0))
 g.translate(x,y-h)
 g.scale(scale,scale);g.lineJoin='round'
 for(const face of faces){
   const n=face.normal.clone().applyQuaternion(spin)
   if(n.z<.0001)continue
   const pts=face.points.map(p=>p.clone().applyQuaternion(spin)).map(a=>[a.x,-a.y])
   const cx=pts.reduce((v,p)=>v+p[0]/3,0),cy=pts.reduce((v,p)=>v+p[1]/3,0)
   const focus=resting&&face.number===value
   const shade=Math.min(57,Math.max(20,31+23*n.dot(sun)+7*n.z))
   const base=(focus?44:shade)*(1-lit*(faded?.31:status==='未过'?.17:0))
   const sat=84-(faded?28:0)*lit
   polygon(g,pts)
   const grad=g.createLinearGradient(cx-.39,cy-.39,cx+.33,cy+.43)
   const pigment=(l,delta=0)=>'hsl('+(theme.hue+delta)+','+sat+'%,'+l+'%)'
   grad.addColorStop(0,pigment(base+13,side?10:-10));grad.addColorStop(.58,pigment(base+1));grad.addColorStop(1,pigment(base-10))
   g.fillStyle=grad;g.fill()
   if(lit>0&&focus){
    // The center enamel changes with the outcome. Keep the colored body and
    // edge facets intact, even for a blue model suffering a wound.
    g.save();g.globalAlpha=lit
    const enamel=g.createLinearGradient(0,-.55,0,.52)
    enamel.addColorStop(0,light.ink)
    enamel.addColorStop(.37,light.icon==='miss'?'#455c72':'rgb('+light.rgb+')')
    enamel.addColorStop(1,faded?'#203345':status==='暴击'?'#b7760c':status==='挡下'||status==='成功'?'#09877c':status==='未过'?'#911d49':theme.deep)
    g.fillStyle=enamel;g.fill();g.restore()
   }
   g.lineWidth=.025;g.strokeStyle=side?'#631329':'#092862';g.stroke()
   polygon(g,pts.map(([x,y])=>[x*.943+cx*.057,y*.943+cy*.057]))
   g.strokeStyle='rgba(207,241,255,'+(.22+.26*n.z)+')';g.lineWidth=.013;g.stroke()
   if(lit&&focus){
    g.save();g.globalAlpha=lit;g.strokeStyle=light.ink;g.lineWidth=.038;g.stroke();g.restore()
   }
   if(n.z>.34&&!focus){
     const up=face.up.clone().applyQuaternion(spin)
     const right=V().crossVectors(up,n)
     // Use the full projected tangent basis: digits stay glued to a
     // slanted facet, even close to the silhouette.

     g.save();g.clip();g.translate(cx,cy);g.transform(right.x,-right.y,-up.x,up.y,0,0);g.scale(.020,.020)
     text(g,String(face.number),0,0,15,'rgba(245,253,255,'+(resting?.29:.82)+')',800)
     if(face.number===6||face.number===9)g.fillRect(-3,7,6,1)
     g.restore()
   }
 }
 if(resting){
   // The team enamel remains visible under cancelled hits, crits and failed saves.
   const digit=value>9?.0285:.031
   g.save();g.scale(digit,digit)
   const dark=lit>.55&&['crit','guard','cancel'].includes(light.icon)
   g.shadowColor='#061426';g.shadowBlur=dark?0:4
   text(g,String(value),0,0,20,dark?'#091624':'#ffffff',900,27)
   g.restore()
 }
 g.restore()
 if(lit)dieLabel(g,x,y+r*1.41+(1-lit)*4,r,status,light,lit)
 g.restore()
}
const aidRoles={doctor:'医生救治',medikit:'医疗枪射击',patient:'伤员体质'}
const aidCondition=patient=>patient.state==='nwi'?'不怕疼':'昏迷'
const aidStats={pitcher:'BS',destroyRepeater:'BS',doctor:'WIP',medikit:'BS',patient:'PH',shot:'BS',cc:'CC',dodge:'PH',hack:'WIP',reset:'WIP',smoke:'PH',discover:'WIP'}
const tasks={pitcher:'投放中继器',destroyRepeater:'清除中继器',shot:'射击',cc:'近战',dodge:'闪避',hack:'黑客攻击',reset:'重启',smoke:'投烟',discover:'发现'}
const passive=k=>['dodge','reset','discover','smoke'].includes(k)
const saveName=g=>g.kind==='hack'?'BTS 过保':g.para?'束缚检定':'护甲过保'
const effects={isolated:'孤立',immB:'束缚 B',targeted:'标记'}
function role(g){
 if(g.medical)return aidRoles[g.kind]
 if(g.held)return '沿用'+tasks[g.kind]+'骰'
 if(g.save)return saveName(g)
 return (g.follower?'组员':g.active?'主动':'反应')+(g.kind==='shot'&&!g.active?'还击':tasks[g.kind]||'检定')
}
// The unoccupied half becomes a treatment readout, never an enemy portrait.
function carePanel(g,s,w,h,t,k,reveal){
 const slot=s.groups[0],{patient,medic,kind}=s.medical
 const x=w*(slot.side?.25:.75),flip=slot.side?1:-1
 const patientTest=slot.kind==='patient',dart=slot.kind==='medikit'
 const color='#76f9da',failed=reveal>=0&&!slot.kept.length
 const accent=failed?slot.nextAttempt?'#ffda85':'#ffb99e':color
 const field=g.createLinearGradient(0,0,0,h)
 field.addColorStop(0,'#05121d');field.addColorStop(.37,'#093238');field.addColorStop(.76,'#061725');field.addColorStop(1,'#050b16')
 g.save()
 polygon(g,[[x+flip*w*.22,0],[x-flip*w*.25,0],[x-flip*w*.25,h],[x+flip*w*.28,h]])
 g.clip();g.fillStyle=field;g.fillRect(0,0,w,h)
 const pitch=Math.max(12,22*k)
 g.fillStyle='#96ffef0b'
 for(let j=0;j<w;j+=pitch)g.fillRect(j,0,1,h*.87)
 for(let j=0;j<h*.87;j+=pitch)g.fillRect(0,j,w,1)
 const y=.29*h,r=Math.min(48*k,w*.081)
 glow(g,x,y,r*2.8,'47,224,178',.16)
 g.lineWidth=k*2
 for(const index of [0,1]){
   const start=t*.97+index*Math.PI
   g.beginPath();g.arc(x,y,r,start,start+Math.PI*.82)
   g.strokeStyle=accent;g.stroke()
 }
 g.fillStyle=accent;g.fillRect(x-r*.54,y-r*.17,r*1.08,r*.34)
 g.fillRect(x-r*.17,y-r*.54,r*.34,r*1.08)
 text(g,patientTest?'同队施救者':'同队伤员',x,h*.423,15*k,color,740,w*.32)
 text(g,patientTest?medic.name:patient.name,x,h*.489,33*k,'#f1fffc',850,w*.32)
 {
   const y=h*.584,left=x-w*.187,width=w*.374
   const wave=[[0,0],[.23,0],[.27,-.13],[.31,0],[.4,0],[.445,.22],[.48,-1],[.508,.76],[.55,0],[.61,0],[.66,-.21],[.69,0],[1,0]]
   const phase=(t*.72)%1
   const sweep=g.createLinearGradient(left,0,left+width,0)
   sweep.addColorStop(0,accent+'56');sweep.addColorStop(Math.max(0,phase-.2),accent+'9c')
   sweep.addColorStop(phase,accent);sweep.addColorStop(Math.min(1,phase+.02),accent+'56')
   g.strokeStyle=sweep;g.beginPath()
   for(const [u,v] of wave)g.lineTo(left+width*u,y+v*23*k*(failed&&!dart&&!slot.nextAttempt?1-smooth(reveal/.45):1))
   g.stroke()
 }
 const method=slot.reroll?'指挥令重掷 · 第 '+(slot.attempt-1)+' 次':kind==='doctor'?'接触急救':kind==='contactKit'?'接触使用医疗包':'远程医疗枪'
 text(g,method,x,h*.684,21*k,'#eafffa',760,w*.35)
 text(g,dart?'命中后由伤员检定 PH':(patientTest?'伤员检定 PH':'医生检定 WIP')+'，成功恢复 1 '+patient.stat,x,h*.748,16*k,'#acd8d7',600,w*.37)
 const caution=dart?'未命中时保持'+aidCondition(patient):kind==='doctor'?'最终失败时伤员阵亡':'失败时伤员阵亡'
 text(g,failed&&slot.nextAttempt?'继续救治，伤员状态暂时不变':caution,x,h*.802,15*k,failed?accent:'#a6b7c3',600,w*.35)
 g.restore()
}
export function diceView(canvas){
 const g=canvas.getContext('2d')
 const clear=()=>{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height)}
 function render(s,t){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const dpr=Math.min(window.devicePixelRatio||1,2)
   const pw=Math.round(w*dpr),ph=Math.round(h*dpr)
   if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
   clear()
   g.setTransform(pw/w,0,0,ph/h,0,0);g.textAlign='center';g.textBaseline='middle'
   const scale=Math.min(1.52,Math.max(.68,Math.min(w/1170,h/720)))
   const opacity=smooth(t/.25)
   const reveal=t-s.reveal
   const mid=w/2
   const gradient=g.createLinearGradient(0,0,0,h)
   for(const [j,c] of [[0,'#040915d6'],[.17,'#04091500'],[.33,'#04091500'],[.52,'#040915cc'],[.64,'#040c19fc'],[1,'#050b16']])gradient.addColorStop(j,c)
   g.fillStyle=gradient;g.fillRect(0,0,w,h)
   if(s.medical)carePanel(g,s,w,h,t,scale,reveal)
   const fx=revealLight(s,reveal)
   stageLight(g,s,w,h,scale,fx)
   // Two cropped portraits sit behind a split, knurled metal strip.
   g.save()
   g.globalAlpha=opacity
   const yy=h*.32
   const mode=s.medical?'医疗检定':s.opp?'对抗检定':s.key==='save'?saveName(s.groups[0]):'普通检定'
   const centerText=s.medical?aidStats[s.groups[0].kind]:s.opp?'VS':s.key==='save'&&s.groups[0].kind==='hack'?'BTS':s.key==='save'?'SR':'D20'
   const r=52*scale
   glow(g,mid,yy,r*2.55,'1,8,16',.93)
   for(const i of [0,1]){
     const a=i?-.44*Math.PI:.56*Math.PI
     const tint=fx&&(fx.side==null||i===fx.side)?fx.tone.ink:s.medical&&i!==s.groups[0].side?'#76f9da':palette[i].bright
     g.strokeStyle=tint;g.lineWidth=(fx&&i===fx.side?4:2.4)*scale
     g.beginPath();g.arc(mid,yy,r,a,a+.89*Math.PI);g.stroke()
     for(let j=0;j<18;j++){
       const k=a+j/17*.89*Math.PI
       g.save();g.translate(mid,yy);g.rotate(k)
       g.fillStyle=tint+'bb';g.fillRect(r+4*scale,0,(j%4?3:6)*scale,1);g.restore()
     }
   }
   outcomeRing(g,mid,yy,r,fx,scale)
   if(fx){
    text(g,fx.title,mid,yy-8*scale,(29+fx.pulse*2)*scale,fx.tone.ink,900,75*scale)
   }else{
    g.font='italic 900 '+(centerText.length===3?34:45)*scale+'px Arial,sans-serif'
    g.fillStyle='#fff';g.fillText(centerText,mid-scale*2,yy-6*scale)
   }
   text(g,fx?.small||mode,mid,yy+21*scale,13*scale,'#f5f9ff',650,82*scale)
   if(s.exchanges>1)text(g,String(s.exchange).padStart(2,'0')+' / '+String(s.exchanges).padStart(2,'0'),mid,yy+r+22*scale,13*scale,'#cee1f2',700,130,'monospace')
   g.restore()
   for(const side of [0,1]){
     const u=s.pair[side],team=palette[side],x=w*(.25+side*.5),dir=side?1:-1
     const slot=s.groups.find(b=>b.side===side)
     if(!u)continue
     const edge=w*.045,cx=x-dir*(1-opacity)*20
     const sy=h*.585
     glow(g,x,h*.822,w*.27,team.rgb,.16)
     const rule=g.createLinearGradient(x-w*.225,0,x+w*.225,0)
     rule.addColorStop(0,team.bright+'00');rule.addColorStop(.5,team.bright);rule.addColorStop(1,team.bright+'00')
     g.fillStyle=rule;g.fillRect(x-w*.225,sy,w*.45,2*scale)
     for(let j=0;j<15;j++)g.fillRect(x+(j-7)*w*.023,sy+3,1,j%7?3:7)
     g.save()
     g.globalAlpha=opacity;g.textAlign=side?'right':'left'
     const labelX=side?w-edge:edge
     const bandY=h*.490
     g.shadowBlur=9;g.shadowColor='#010711'
     text(g,(side?'RED':'BLUE')+'   /   '+(u.faction||(side?'泛大洋 · 骑士团':'玉京'))+(u.s&&u.s!==2&&!u.masked?'   ·   S'+u.s:''),labelX,bandY-29*scale,13*scale,team.ink,750,w*.24)
     text(g,u.name,labelX,bandY+4*scale,36*scale,'#fff',850,w*.148)
     const label=slot?role(slot)+(['shot','hack'].includes(slot.kind)&&!slot.save?'  B'+slot.values.length:'')+(slot.discarded?.length?' +'+slot.discarded.length+'SD'+(reveal>=0?'  弃 '+slot.discarded.join(' '):''):''):s.key==='save'?'攻击方':'关联单位'
     const metric=slot?(slot.save?(slot.kind==='hack'?'BTS':'SR'):slot.stat||aidStats[slot.kind]||'D20')+' ≤ '+slot.sv:u.gun
     g.textAlign=side?'left':'right'
     const tx=side?mid+edge:mid-edge
     text(g,label,tx,bandY-13*scale,17*scale,team.ink,700,w*.225)
     text(g,metric,tx,bandY+16*scale,23*scale,'#fff',780,w*.209)
     g.restore()
     const y=h*.738
     if(slot){
       const count=slot.values.length,stack=count>5||(w<560&&count>=3)
       const cols=stack?Math.ceil(count/2):count
       const step=Math.min(w*.424/cols,108*scale)
       const rad=Math.min(48*scale,step*.419,h*(stack?.048:.075))
       const labels=describeDice(slot)
       for(let j=0;j<count;j++){
         const value=slot.values[j],row=Math.floor(j/cols),x1=cx+(j%cols-(Math.min(cols,count-row*cols)-1)/2)*step
         const y1=stack?y+(row-.57)*h*.154:y
         drawDie(g,x1,y1,rad,value,side,t-slot.delay,j,labels[j],reveal,h*.248)
       }
     }else{
       const str=s.key==='save'?'命中 × '+s.hits:'本次不投骰'
       const save=s.key==='save'?s.groups[0]:null
       const line=save?.criticalSaves?y-18*scale:y
       text(g,str,cx,line,25*scale,team.ink,740,w*.37)
       if(save){
         text(g,save.weapon||u.gun,cx,line+32*scale,15*scale,'#d3e1ed',690,w*.38)
         if(save.criticalSaves)text(g,'暴击追加 '+save.criticalSaves+' 枚过保骰',cx,line+61*scale,16*scale,'#ffdf84',760,w*.39)
       }
     }
   }
   impact(g,s,reveal,w,h,scale)
   let summary=s.key==='save'?s.pair[s.groups[0].side].name+'　投掷过保骰':'投骰中'
   if(reveal>=0){
     const success=s.groups.find(q=>q.kept?.length),g0=s.groups[0]
     if(s.medical){
       const patient=s.medical.patient
       if(g0.nextAttempt)summary='未通过 · 消耗指挥令重掷'
       else if(g0.kind==='medikit')summary=success?'命中 · 接下来检定 PH':'未命中 · 仍然'+aidCondition(patient)
       else summary=success?'救援成功 · 恢复 1 '+patient.stat:'救援失败 · 伤员阵亡'
     }
     else if(g0.precheck)summary=success?'发现成功 · 目标显形':g0.cancelled?'发现失败 · 取消射击':'发现失败 · 保持迷彩'
     else if(g0.save&&g0.kind==='hack')summary=s.pair[g0.side].name+'　'+(g0.loss?'BTS 未过 · '+(effects[g0.effect]||'程序生效'):'抵御黑客攻击')
     else if(g0.save)summary=s.pair[g0.side].name+'　'+(g0.loss?'过保失败 '+g0.loss+' 次':'全部挡下')
     else if(success){
       const crits=describeDice(success).filter(v=>v==='暴击').length
       const amount='命中 × '+success.kept.length+(crits?'　含 '+crits+' 次暴击':'')
       summary=s.pair[success.side].name+'　'+(passive(success.kind)?(s.opp?'本次':'')+tasks[success.kind]+'成功':amount)
     }
     else summary=s.opp?'双方均无有效成功':passive(g0.kind)?tasks[g0.kind]+'失败':'未命中'
   }
   readout(g,w,h*.94,scale,fx,summary)
 }
 return {render,clear,dispose:clear}
}
