// Preview uses the real 3D units. Their game coordinates, order pool and
// reaction records stay untouched until the validated routes are submitted.
import {rotation} from './vision.js'
import {seatBase} from './stairs.js'

export function routeCamera(ctx,units,colors){
 const {T,scene,walls,BASE}=ctx
 const camera=new T.PerspectiveCamera(47,1,.08,170),eye=new T.Vector3()
 const point=(p,h=0)=>new T.Vector3(p.x,(p.z||0)+h,p.y)
 const trails=new T.Group()
 const lines=units.map((_,i)=>{
   const l=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:colors[i]}))
   trails.add(l)
   return l
 })
 const pins=units.map((_,i)=>{
   const pin=new T.Mesh(new T.RingGeometry(.54,.61,48),new T.MeshBasicMaterial({color:colors[i],side:T.DoubleSide}))
   pin.rotation.x=-Math.PI/2
   trails.add(pin)
   return pin
 })
 let last
 function render(renderer,rows,selected,tick,overview,stride){
   const saved=[],hidden=[]
   const remember=m=>{
     if(!m)return
     const p=m.position.clone(),r=m.rotation.clone()
     saved.push(()=>{m.position.copy(p);m.rotation.copy(r)})
   }
   for(const m of scene.children)if(m.isLine&&m.visible||m===ctx.selection){
     hidden.push(m);m.visible=false
   }
   scene.add(trails)
   let target=new T.Vector3(),radius=0
   try{
     const points=rows.map((a,i)=>{
       const p=tick?a.path[Math.ceil(a.path.length*tick/100)-1]:a.origin
       const u=a.u,angle=rotation(p.facing??u.facing)
       const h=Math.hypot(p.x,p.y)<2.82?.09:0
       for(const part of [u.base,u.root,u.custom,...u.legs,u.body])remember(part)
       u.base.position.copy(point(p,h));u.root.position.copy(point(p,h+BASE))
       u.root.rotation.y=angle
       seatBase(u.base,{...p,s:u.s},walls,u.root)
       if(u.custom){u.custom.position.copy(u.root.position);u.custom.rotation.copy(u.root.rotation)}
       const walk=overview&&a.distance>.001?Math.sin(tick*.04*a.distance)*.46:i===selected?stride:0
       u.legs[0].rotation.x=walk;u.legs[1].rotation.x=-walk
       u.body.position.y=-Math.abs(walk)*.05
       const arc=u.base.children.find(m=>m.isGroup)
       if(arc){remember(arc);arc.rotation.y=angle}
       if(last!==rows){
         lines[i].geometry.dispose()
         lines[i].geometry=new T.BufferGeometry().setFromPoints(a.route.map(q=>point(q,.18)))
         lines[i].visible=a.route.length>1
       }
       pins[i].position.copy(point(p,h+.17))
       pins[i].scale.setScalar(i===selected?1.23:1)
       return point(p,.85)
     })
     last=rows
     const pane=document.querySelector('#ftRoute aside').getBoundingClientRect()
     const side=pane.width<innerWidth*.6?innerWidth-pane.left:0
     camera.aspect=innerWidth/innerHeight
     camera.setViewOffset(innerWidth,innerHeight,side/2,side?0:Math.max(0,innerHeight-pane.top)*.43,innerWidth,innerHeight)
     const a=rows[selected]
     if(overview){
       for(const r of rows)for(const q of [r.origin,r.end])target.add(point(q,.85))
       target.multiplyScalar(.5/rows.length)
       for(const r of rows)for(const p of r.route)radius=Math.max(radius,point(p).distanceTo(target))
       const span=Math.max(8,(radius+2)*2.6/Math.min(1,(innerWidth-side)/innerHeight))
       eye.copy(target).add(new T.Vector3(0,span,span*.47))
     }else{
       target.copy(points[selected])
       const t=a.facing*Math.PI/180
       eye.set(target.x-4.5*Math.cos(t),target.y+4.7,target.z-4.5*Math.sin(t))
       // Stay above intervening roofs when moving near a building.
       for(let j=1;j<=12;j++){
         const f=j/12,x=target.x+(eye.x-target.x)*f,y=target.z+(eye.z-target.z)*f
         if(walls.some(w=>w.height>target.y+(eye.y-target.y)*f-.2&&
            Math.abs((x-w.cx)*w.cs-(y-w.cy)*w.sn)<w.w/2+.1&&Math.abs((x-w.cx)*w.sn+(y-w.cy)*w.cs)<w.h/2+.1)){
           eye.x=target.x+(eye.x-target.x)*Math.max(.05,f-.12)
           eye.z=target.z+(eye.z-target.z)*Math.max(.05,f-.12)
           break
         }
       }
     }
     camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
     renderer.render(scene,camera)
   }finally{
     for(const restore of saved)restore()
     for(const m of hidden)m.visible=true
     scene.remove(trails)
   }
 }
 return {render,dispose(){for(const m of trails.children){m.geometry.dispose();m.material.dispose()}}}
}
