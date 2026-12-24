import * as T from 'three'
import pack from './v20-hac.json' with {type:'json'}

// Same Blender geometry for the inspection podium and the playable miniature.
// Dimensions are stored in cm. The 145.416 cm master fills the 37 mm S2 sculpt.
const scale=37/25.4/145.416
const v=p=>new T.Vector3(...p).multiplyScalar(scale)
export function hacTao({root,body,legs,mesh,group,batch}){
 const fill=(bone,k)=>{
  const offset=v(pack.pivot[k])
  for(const [c,[xyz,index]] of Object.entries(pack.geo[k])){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setIndex(index)
   const t=g.toNonIndexed(),s=scale
   t.scale(s,s,s);t.translate(-offset.x,-offset.y,-offset.z)
   t.computeVertexNormals()
   mesh(bone,t,+c,0,0,0)
  }
  batch(bone)
 }
 fill(body,'Chest')
 for(const s of [1,-1]){
  const hip=v(pack.pivot['Thigh'+s]),knee=v(pack.pivot['Shin'+s]).sub(hip),ankle=v(pack.pivot['Boot'+s]).sub(hip)
  const leg=group(root,...hip.toArray());fill(leg,'Thigh'+s)
  const shin=group(leg,...knee.toArray());fill(shin,'Shin'+s)
  const foot=group(shin,...ankle.clone().sub(knee).toArray());fill(foot,'Boot'+s)
  leg.userData.bind={hip:hip.toArray(),knee:knee.toArray(),ankle:ankle.toArray(),s:-s}
  legs.push(leg)
 }
 root.userData.sculpt='hac-tao-20'
 body.userData.muzzles=[v(pack.muzzle).toArray()]
}
