import * as T from 'three'
import packs from './v16-plates.json' with {type:'json'}

const meshes=new Map()
export function armorPiece(parent,part,kit,mesh){
 const name=(kit.side?'coast':'harbor')+'-'+part
 if(!meshes.has(name)){
  meshes.set(name,packs[name].map(([mat,xyz,index])=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setIndex(index)
    const faces=g.toNonIndexed()
    faces.computeVertexNormals()
    return [mat,faces]
  }))
 }
 for(const [m,geo] of meshes.get(name))mesh(parent,geo,m==='signal'?kit.light:m==='shell'?kit.c:kit[m],0,0,0)
}
export function articulate({leg,ankle,knee,calf,kit,s,mesh,batch,group}){
 const boot=leg.children.find(g=>g.name==='boot')
 if(!boot)throw Error('Missing ankle group')
 const pad=group(leg,knee.x,knee.y,knee.z-.101)
 pad.rotation.y=Math.PI-s*.22;pad.scale.setScalar(.79)
 armorPiece(pad,'knee',kit,mesh)
 // Merge by rigid bone. The rest transforms are local to each joint.
 const shin=group(leg,...knee.toArray()),foot=group(leg,...ankle.toArray())
 shin.attach(calf);foot.attach(boot)
 leg.remove(shin,foot)
 batch(leg);batch(shin);batch(foot)
 foot.position.sub(knee);shin.add(foot);leg.add(shin)
 leg.userData.bind={hip:leg.position.toArray(),knee:knee.toArray(),ankle:ankle.toArray(),s}
}
const V=arr=>new T.Vector3().fromArray(arr)
const up=new T.Vector3(0,1,0)
export function dodgePose(root,body,phase,local,span){
 // Two-bone inverse kinematics with a forward knee pole. Alternate support
 // and swing phases. Keep the sole level during the weight transfer.
 const drop=Math.sin(Math.PI*phase)**.68
 const center=new T.Vector3(0,.85,0),offset=new T.Vector3(0,-.213*drop,0)
 const turn=local.x*drop
 body.rotation.set(-.24*drop,-.27*turn,-.21*turn)
 body.position.copy(center).sub(center.clone().applyQuaternion(body.quaternion)).add(offset)
 const steps=Math.max(1,Math.ceil(span/.66)),cycle=phase*steps
 for(const leg of root.children.slice(1)){
  const bind=leg.userData.bind
  if(!bind)continue
  const {hip,knee,ankle,s}=bind,shin=leg.children[1],foot=shin.children[1]
  leg.position.copy(V(hip)).add(offset)
  const phaseShift=local.x*s>=0?0:.5
  const u=(cycle+phaseShift)%1
  const reach=u<.5?-.5+(.5-.5*Math.cos(2*Math.PI*u)):1.5-2*u
  const dst=V(ankle).sub(offset).addScaledVector(local,drop*reach*span/steps)
  dst.y+=drop*.17*(u<.5?Math.sin(Math.PI*2*u):0)
  const K=V(knee),L=V(ankle).sub(K),a=K.length(),b=L.length()
  const n=dst.clone().normalize(),d=Math.min(dst.length(),a+b-.00001)
  const pole=K.clone().addScaledVector(V(ankle),-K.dot(V(ankle))/V(ankle).lengthSq())
  pole.addScaledVector(n,-pole.dot(n)).normalize()
  const along=(a*a-b*b+d*d)/(2*d)
  const bend=n.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  leg.quaternion.setFromUnitVectors(K.normalize(),bend.clone().normalize())
  const lower=new T.Quaternion().setFromUnitVectors(L.normalize(),n.multiplyScalar(d).sub(bend).normalize())
  shin.quaternion.copy(leg.quaternion).invert().multiply(lower)
  foot.quaternion.copy(lower).invert()
 }
}
export function localTravel(a,b,yaw){
 return new T.Vector3(b.x-a.x,0,b.y-a.y).normalize().applyAxisAngle(up,-yaw)
}
