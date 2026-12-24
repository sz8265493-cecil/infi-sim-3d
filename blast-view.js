import * as T from 'three'
// A flat visual section through the template volume. The rules still intersect
// the full solid with the troops' cylinders and occluding walls.
export function outline(shape){
 if(!shape)return null
 if(shape.kind==='circle'){
  const {x,y,z}=shape.origin
  return Array.from({length:64},(_,i)=>[x+shape.r*Math.cos(i*Math.PI/32),z+.072,y+shape.r*Math.sin(i*Math.PI/32)])
 }
 return shape.poly.map((v,i)=>[v.x,shape.origin.z+shape.outline[i].x*Math.sin(shape.pitch||0),v.y])
}
export function blastView(scene){
 let key=null,group=null
 function clear(){
  if(!group)return
  scene.remove(group)
  for(const m of group.children){m.geometry.dispose();m.material.dispose()}
  key=group=null
 }
 function display(points,color=0xffc349){
  if(key===points)return
  clear()
  if(!points?.length)return
  key=points
  group=new T.Group()
  const vs=points.map(p=>new T.Vector3(...p)),center=vs.reduce((c,v)=>c.add(v),new T.Vector3()).divideScalar(vs.length)
  const triangles=[]
  for(let i=0;i<vs.length;i++)triangles.push(center,vs[i],vs[(i+1)%vs.length])
  const plate=new T.Mesh(new T.BufferGeometry().setFromPoints(triangles),
   new T.MeshBasicMaterial({color,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide}))
  const line=new T.Line(new T.BufferGeometry().setFromPoints([...vs,vs[0]]),
   new T.LineBasicMaterial({color,transparent:true,opacity:.93,depthWrite:false}))
  group.add(plate,line)
  scene.add(group)
 }
 return {display,clear}
}
