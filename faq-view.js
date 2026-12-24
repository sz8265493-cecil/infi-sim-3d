import * as T from 'three'
import {softwareRenderer} from './software-renderer.js'
import {rotation} from './vision.js'

function lessonView(el,click,ctx){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-10,10,10,-10,.05,230)
 const doc=el.ownerDocument,canvas=doc.createElement('canvas')
 const gl=canvas.getContext('webgl2',{antialias:true})
 const renderer=gl?new T.WebGLRenderer({canvas,context:gl,antialias:true}):softwareRenderer()
 const surface=renderer.domElement
 el.append(surface)
 const sun=new T.DirectionalLight(0xfff0da,2.1);sun.position.set(-15,26,9)
 const ground=new T.Group(),set=new T.Group(),labels=doc.createElement('div')
 scene.background=new T.Color(0x102432)
 scene.add(new T.HemisphereLight(0xe0f4ff,0x8e9aa2,1.9),sun,ground,set)
 el.append(labels)
 const box=new T.BoxGeometry(),disc=new T.CylinderGeometry(1,1,1,44)
 const materials=new Map()
 const make=(group,geo,x,z,y,w,h,d,color,opacity=1)=>{
  const key=color+'/'+opacity
  if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1}))
  const m=new T.Mesh(geo,materials.get(key))
  m.scale.set(w,h,d);m.position.set(x,z,y);group.add(m);return m
 }
 make(ground,box,24,-.16,24,48,.3,48,0x244552)
 for(let i=0;i<=48;i++){
  const w=i%4?.012:.028,c=i%4?0x42616c:0x608a91
  make(ground,box,i,0,24,w,.01,48,c)
  make(ground,box,24,0,i,48,.01,w,c)
 }
 const center=new T.Vector3(24,0,24),cast=new T.Raycaster(),axis=new T.Plane(new T.Vector3(0,1,0),0)
 let yaw=0,angle=.97,span=50,drag=null,frame=null,names=[],width=0,height=0,disposed=false
 function render(){
  if(!frame||disposed||!el.clientWidth||el.hidden)return
  const w=el.clientWidth,h=el.clientHeight
  if(width!==w||height!==h){
   renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h);width=w;height=h
  }
  cam.position.copy(center).add(new T.Vector3(Math.sin(yaw)*Math.cos(angle),Math.sin(angle),Math.cos(yaw)*Math.cos(angle)).multiplyScalar(95))
  cam.lookAt(center);cam.left=-span/2;cam.right=span/2;cam.top=span*h/w/2;cam.bottom=-cam.top
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  renderer.render(scene,cam)
  for(const {tag,v} of names){
   const p=new T.Vector3(v.x,v.z+v.height+.15,v.y).project(cam)
   tag.style.left=(1+p.x)*50+'%';tag.style.top=(1-p.y)*50+'%'
  }
 }
 function reset(){center.set(24,0,24);yaw=0;angle=1.24;span=52;render()}
 function fit(units){
  if(!units.length)return reset()
  const bounds=k=>[Math.min(...units.map(u=>u[k])),Math.max(...units.map(u=>u[k]))]
  const [l,r]=bounds('x'),[a,b]=bounds('y')
  center.set((l+r)/2,0,(a+b)/2);span=Math.max(12,r-l+8,b-a+8);yaw=0;angle=1.08
 }
 function draw(data){
  if(disposed)return
  if(frame?.lesson!==data.lesson)fit(data.units)
  frame=data;set.clear();names=[];labels.replaceChildren()
  for(const t of data.terrain){
   const base=t.bottom||0,h=t.height-base
   if(!Number.isFinite(h)||h<=0)continue
   const x=t.x+t.w/2,y=t.y+t.h/2
   make(set,box,x,base+h/2,y,t.w,h,t.h,h>2?0x546878:0xae7742)
   make(set,box,x,t.height+.015,y,t.w,.04,t.h,0x8ca1a1)
   make(set,box,x,t.height+.044,y,t.w*.94,.03,t.h*.91,0x354d5b)
   make(set,box,x,t.height-.19,y,t.w+.03,.18,t.h+.03,0xe0b069)
  }
  for(const z of data.zones||[])if(z.r)make(set,disc,z.x,(z.z||0)+1.5,z.y,z.r,3,z.r,0xb59cde,.34)
  for(const [i,v] of data.units.entries()){
   const color=v.side?0x32ddff:0xff488b
   const r=v.radius||.49
   make(set,disc,v.x,v.z+.055,v.y,r,.11,r,v.id===data.selected?0xffcd60:color)
   if(v.marker){
    make(set,disc,v.x,v.z+v.height/2,v.y,r,v.height,r,color,.32)
    for(const z of [.32,.65,1])make(set,disc,v.x,v.z+v.height*z,v.y,r,.023,r,color)
   }else if(v.device){
    make(set,disc,v.x,v.z+v.height/2,v.y,r*.83,v.height,r*.83,0xc47f32)
    make(set,disc,v.x,v.z+v.height+.017,v.y,r*.46,.034,r*.46,0xf5cf73)
   }
   else{
    const team=ctx.troops.filter(t=>t.side===Number(!!v.side))
    const fig=team[i%team.length].root.clone()
    fig.visible=true;fig.position.set(v.x,v.z+.11,v.y);fig.rotation.set(v.height<.2?1.52:0,rotation(v.facing||0),0,'YXZ')
    if(v.height<.2)fig.position.y+=.13
    else fig.scale.setScalar(v.height/(40/25.4))
    set.add(fig)
   }
   const tag=doc.createElement('span')
   tag.textContent=v.name;tag.style.color=v.side?'#75eaff':'#ff88ae'
   if(v.id===data.selected)tag.className='selectedMark'
   labels.append(tag);names.push({v,tag})
  }
  for(let i=1;i<data.path.length;i++){
   const a=data.path[i-1],b=data.path[i]
   const p=new T.Vector3(a.x,(a.z||0)+.16,a.y),q=new T.Vector3(b.x,(b.z||0)+.16,b.y)
   const m=make(set,box,0,0,0,.105,.105,p.distanceTo(q),0xffcf60)
   m.position.lerpVectors(p,q,.5);m.lookAt(q)
  }
  render();el.dataset.scene=data.lesson
 }
 function pointer(e){
  const r=surface.getBoundingClientRect()
  cast.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},cam)
  return cast.ray.intersectPlane(axis,new T.Vector3())
 }
 surface.onpointerdown=e=>{surface.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,pan:e.shiftKey,moved:false}}
 surface.onpointermove=e=>{
  if(!drag)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(x,y)<3)return
  if(drag.pan)center.add(pointer({clientX:drag.x,clientY:drag.y}).sub(pointer(e)))
  else {yaw-=x*.009;angle=T.MathUtils.clamp(angle+y*.009,.4,1.565)}
  Object.assign(drag,{x:e.clientX,y:e.clientY,moved:true});render()
 }
 surface.onpointerup=e=>{
  const tap=drag&&!drag.moved;drag=null
  if(!tap)return
  const p=pointer(e)
  const hit=cast.intersectObjects(set.children,true).find(i=>i.object.visible&&i.object.material?.opacity===1)
  const q=hit?.point||p
  click({x:q.x,y:q.z},e)
 }
 surface.onpointercancel=()=>{drag=null}
 surface.onwheel=e=>{e.preventDefault();span=T.MathUtils.clamp(span*Math.exp(e.deltaY*.0015),4,78);render()}
 const resize=new ResizeObserver(render);resize.observe(el)
 return {reset,draw,dispose(){
  disposed=true;resize.disconnect();renderer.dispose?.()
  for(const m of materials.values())m.dispose()
  box.dispose();disc.dispose()
 }}
}
export function installFAQ(ctx){
 const {$,popup}=ctx
 let source=null
 $('faqButton').onclick=async()=>{
  const modal=$('modal')
  popup('<section id="lessonShell"><header><b>规则演练</b><small>原对局已暂停</small><button id="leaveFAQ">返回对局</button></header><div id="faqLoad">正在载入本地演练…</div><iframe title="FAQ 演示" id="faqFrame"></iframe></section>')
  const frame=$('faqFrame')
  let view=null
  frame.createLessonView=(el,fn)=>view=lessonView(el,fn,ctx)
  function exit(){view?.dispose();frame.remove();modal.removeEventListener('close',exit)}
  modal.addEventListener('close',exit)
  $('leaveFAQ').onclick=()=>modal.close()
  try{
   if(!source){
    const bytes=Uint8Array.from(atob($('lessons').textContent),s=>s.charCodeAt(0))
    source=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
   }
   if(frame.isConnected){$('faqLoad').hidden=true;frame.srcdoc=source}
  }catch(e){if($('faqLoad'))$('faqLoad').textContent='载入演练失败 · '+e.message}
 }
}
