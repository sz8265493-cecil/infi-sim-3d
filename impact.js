// Canvas bloom, a single cut and a result plate. All motion depends on the
// film clock. Pausing, stepping and replaying never call the dice source.
const unit=x=>Math.max(0,Math.min(1,x))
const ease=x=>1-(1-unit(x))**3
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
export function impact(g,s,t,w,h,k){
 const hit=s.impact
 if(!hit||t<0)return
 const {side,kind,label,detail}=hit
 const quiet=reduced?.matches,guard=kind==='guard',wound=kind==='wound'
 const dir=side?1:-1,span=w*.5,x=w*(.234+.532*side),y=h*.298
 const color=guard?'#62f2dd':kind==='condition'?'#ffbd5a':wound?'#ff213d':'#ff553e'
 const entry=quiet?1:ease(t/.24),flash=quiet?0:(1-unit(t/.68))**2
 g.save()
 // Clip to the losing portrait, leaving the winning faction and dice intact.
 g.beginPath();g.rect(side?span:0,0,span,h*.56);g.clip()
 g.translate(x,y)
 if(flash){
   g.save();g.scale(1,Math.min(1,h*.255/(span*.57)))
   const light=g.createRadialGradient(0,0,0,0,0,span*.57)
   light.addColorStop(0,color+'c9');light.addColorStop(.61,color+'65');light.addColorStop(1,color+'00')
   g.globalAlpha=flash;g.fillStyle=light;g.fillRect(-span,-span,2*span,2*span);g.restore()
   g.globalAlpha=flash
   g.save();g.scale(dir,1);g.rotate(-.245)
   const distance=span*(ease(t/.34)*1.76-1.25)
   const ray=g.createLinearGradient(0,-47*k,0,47*k)
   for(const [a,v] of [[0,'00'],[.37,'83'],[.49,'ff'],[.51,'ff'],[.63,'83'],[1,'00']])ray.addColorStop(a,color+v)
   g.fillStyle=ray;g.fillRect(distance,-47*k,span,94*k)
   g.shadowColor=color;g.shadowBlur=14*k
   g.fillStyle='#fffbe0';g.fillRect(distance,-2.7*k,span,5.4*k)
   for(let i=0;i<26;i++){
     const p=i*2.4,travel=(.16+.32*Math.sin(i*27)**2)*span*ease(t/.56)
     g.fillStyle=i%3?color:'#fff8bd'
     g.fillRect(Math.cos(p)*travel,Math.sin(p)*travel*.56,(8+i%6*3)*k,(i%3+1)*k)
   }
   g.restore()
 }
 g.globalAlpha=entry
 const z=Math.min(k,span/390,h/610)*(quiet?1:1+.24*(1-entry))
 g.translate(-dir*(1-entry)*span*.14,0);g.scale(z,z)
 g.rotate(quiet?0:-.052)
 const plate=g.createLinearGradient(-148,0,148,0)
 plate.addColorStop(0,'#07122224');plate.addColorStop(.23,'#090f1bea');plate.addColorStop(.77,'#090f1bf0');plate.addColorStop(1,'#07122200')
 g.save();g.transform(1,0,-.20,1,0,0)
 g.fillStyle=plate;g.fillRect(-148,-47,296,94)
 g.fillStyle=color;g.shadowColor=color;g.shadowBlur=10
 g.fillRect(-119,-47,221,3);g.fillRect(-102,44,221,3)
 for(let i=0;i<3;i++){g.fillRect(107+i*8,-47,5,3);g.fillRect(-112-i*8,44,5,3)}
 g.restore()
 g.font='italic 950 '+(wound?47:37)+'px system-ui,"PingFang SC",sans-serif'
 g.shadowColor=color;g.shadowBlur=13
 g.lineWidth=4;g.strokeStyle='#0a0e1b';g.strokeText(label,0,-12,215)
 g.fillStyle='#fffaf1';g.fillText(label,0,-12,215)
 g.shadowBlur=0;g.fillStyle=guard?'#96fff1':kind==='condition'?'#ffdf93':'#ffbcae'
 g.font='bold 17px system-ui,"PingFang SC",sans-serif'
 g.fillText(detail,0,25,225)
 g.restore()
}

