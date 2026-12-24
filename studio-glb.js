import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

// Load a self-contained local file. External buffers and image links are not fetched.
export async function loadGLB(data,height){
 const manager=new T.LoadingManager()
 manager.setURLModifier(url=>{
  if(/^(blob:|data:)/i.test(url))return url
  throw Error('请在 Blender 选择 GLB，嵌入所有贴图')
 })
 const header=new DataView(data)
 if(header.byteLength<20||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2)throw Error('请选择 glTF 2.0 二进制文件')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,header.getUint32(12,true))))
 if([...(doc.images||[]),...(doc.buffers||[])].some(item=>item.uri&&!/^data:/i.test(item.uri)))throw Error('请嵌入贴图和网格后再导入')
 if(doc.extensionsRequired?.some(x=>/draco|meshopt|basisu/.test(x)))throw Error('请导出未压缩的 GLB')
 const {scene}=await new GLTFLoader(manager).parseAsync(data,'')
 scene.updateMatrixWorld(true)
 const objects=[]
 scene.traverse(o=>objects.push(o))
 for(const o of objects){
  if(o.isCamera||o.isLight||o.isPoints||o.isLine){o.removeFromParent();continue}
  if(!o.isMesh)continue
  o.castShadow=o.receiveShadow=true
  if(o.isSkinnedMesh){
   // Freeze unrelated armature formats in their current pose for clone-safe replays.
   const geom=o.geometry.clone(),pos=geom.attributes.position,v=new T.Vector3()
   o.computeBoundingBox()
   for(let i=0;i<pos.count;i++){o.getVertexPosition(i,v);pos.setXYZ(i,v.x,v.y,v.z)}
   geom.morphAttributes={};geom.deleteAttribute('skinIndex');geom.deleteAttribute('skinWeight')
   geom.computeVertexNormals();geom.computeBoundingSphere();geom.computeBoundingBox()
   const flat=new T.Mesh(geom,o.material)
   flat.castShadow=flat.receiveShadow=true
   flat.position.copy(o.position);flat.quaternion.copy(o.quaternion);flat.scale.copy(o.scale)
   o.parent.add(flat);if(o.children.length)flat.add(...o.children.slice());o.removeFromParent()
  }
 }
 if(objects.filter(o=>o.name.endsWith('_Origin')).length>1)throw Error('请选择一个兵模单独导出')
 const figure=bindTemplate(scene,height)
 if(figure)return figure
 const bounds=new T.Box3().setFromObject(scene,true),v=bounds.getCenter(new T.Vector3())
 const scale=height/(bounds.max.y-bounds.min.y)
 if(!Number.isFinite(scale)||scale<=0)throw Error('未找到有效三维网格')
 const root=new T.Group(),container=new T.Group()
 container.add(scene)
 container.scale.setScalar(scale);container.position.set(-v.x,-bounds.min.y,-v.z).multiplyScalar(scale)
 root.userData.format='GLB · 静态';root.add(container)
 return root
}

function bindTemplate(scene,height){
 const origin=scene.getObjectByProperty('name','B03_Origin')||scene.getObjectByProperty('name','R01_Origin')
 if(!origin)return null
 const get=id=>origin.getObjectByName(origin.name.slice(0,4)+id)
 const torso=get('Torso')
 const joints=['L','R'].map(side=>['Thigh','Shin','Boot'].map(name=>get(name+'_'+side)))
 if(!torso||joints.some(([hip,knee,ankle])=>!hip||knee?.parent!==hip||ankle?.parent!==knee))return null
 const root=new T.Group()
 root.add(torso)
 for(const [i,[leg,shin,boot]] of joints.entries()){
  // Keep the same child order as the in-game inverse kinematics solver.
  for(const [part,joint] of [[leg,shin],[shin,boot]]){
   const surface=new T.Group()
   for(const o of part.children.slice())if(o!==joint)surface.add(o)
   part.remove(joint);part.add(surface,joint)
  }
  const ankle=shin.position.clone().add(boot.position)
  leg.userData.bind={hip:leg.position.toArray(),knee:shin.position.toArray(),ankle:ankle.toArray(),s:i===0?-1:1}
  root.add(leg)
 }
 const top=new T.Box3().setFromObject(root,true).max.y
 if(!Number.isFinite(top)||top<=0)throw Error('关节模板无有效网格')
 root.scale.setScalar(height/top)
 root.userData.format='GLB · 关节动作'
 root.userData.articulated=true
 return root
}

export function releaseModel(model){
 if(!model)return
 model.removeFromParent()
 const assets=new Set()
 model.traverse(o=>{
  if(o.geometry)assets.add(o.geometry)
  for(const m of [o.material].flat().filter(Boolean)){
   assets.add(m)
   for(const a of Object.values(m))if(a?.isTexture)assets.add(a)
  }
 })
 for(const a of assets){a.dispose();if(a.isTexture)a.image?.close?.()}
}
