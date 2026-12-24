import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {createRenderer} from './renderer.js'
import {harbor} from './harbor.js'
const pi=Math.PI
const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.08,560),renderer=createRenderer()
document.body.prepend(renderer.domElement)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
scene.background=new T.Color(0xffe4bd);scene.fog=new T.FogExp2(0xbad0d7,.013)
const sun=new T.DirectionalLight(0xffe9cd,2.07)
sun.position.set(-19,33,16);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,far:85});sun.shadow.normalBias=.022
scene.add(sun,new T.HemisphereLight(0xe4f6ff,0xceb7a2,1.71))
const mat=new Map(),block=new T.BoxGeometry(),geo=new T.Group(),navy=0x263f50,teal=0x29878d,white=0xf2ebce,amber=0xea762a,yellow=0xffc547,dark=0x192e40
scene.add(geo)
function group(parent,x=0,h=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,h,z);return g}
function mesh(g,shape,c,x,h,z){
if(!mat.has(c))mat.set(c,new T.MeshStandardMaterial({color:c,roughness:.83,flatShading:true}))
let m=new T.Mesh(shape,mat.get(c));g.add(m);m.position.set(x,h,z);m.castShadow=m.receiveShadow=true;return m}
function box(g,c,x,h,z,w,b,d,rot=0){let m=mesh(g,block,c,x,h,z);m.scale.set(w,b,d);m.rotation.y=rot;return m}
function cyl(g,c,x,h,z,r,b,n=12,t=r){return mesh(g,new T.CylinderGeometry(t,r,b,n),c,x,h,z)}
function batch(g){
g.updateWorldMatrix(true,true);let parts=[],inv=g.matrixWorld.clone().invert()
g.traverse(m=>{if(!m.isMesh)return;let a=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();a.applyMatrix4(inv.clone().multiply(m.matrixWorld));let col=new Float32Array(3*a.attributes.position.count)
for(let i=0;i<col.length;i+=3)m.material.color.toArray(col,i)
a.setAttribute('color',new T.BufferAttribute(col,3));a.deleteAttribute('uv');parts.push(a)})
g.clear();let m=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,flatShading:g===geo,roughness:.53,metalness:.17}));m.castShadow=m.receiveShadow=true;g.add(m)}
function ring(g,c,x,h,z,r,width){let m=new T.Mesh(new T.RingGeometry(r-width,r,80),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.rotation.x=-pi/2;m.position.set(x,h,z);g.add(m);return m}
const {walls,beacon,footprints}=harbor({T,geo,scene,group,box,cyl,mesh,ring})
batch(geo)
if(renderer.domElement.dataset.renderer==='cpu'){
 for(const part of scene.children)if(part!==beacon)part.traverse(o=>{if(o.isMesh)o.userData.fixedMap=true})
}
// Subtle painted-metal grain. Sample on three axes to avoid stretched corners.
const grit=document.createElement('canvas');grit.width=grit.height=256
const brush=grit.getContext('2d'),patch=brush.createImageData(256,256)
let grain=321
for(let i=0;i<patch.data.length;i+=4){
 grain=Math.imul(grain,1664525)+1013904223>>>0
 const v=grain>>>24
 patch.data.set([v,v,v,255],i)
}
brush.putImageData(patch,0,0)
const dust=new T.CanvasTexture(grit);dust.wrapS=dust.wrapT=T.RepeatWrapping
geo.children[0].material.onBeforeCompile=shader=>{
 shader.uniforms.grainMap={value:dust}
 shader.vertexShader='varying vec3 paintPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaintPos=position;')
 shader.fragmentShader='varying vec3 paintPos; uniform sampler2D grainMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec2 sampleP=paintPos.xz+paintPos.y*vec2(.67,.83);
 float flake=texture2D(grainMap,sampleP*.28).r;
 float stain=texture2D(grainMap,sampleP*.021).r;
 diffuseColor.rgb*=mix(.66,.97,smoothstep(.0,.55,paintPos.y))+.23*(flake-.5)+.19*(stain-.5);
 `)
}

export {scene,cam,renderer,geo,group,mesh,box,cyl,batch,ring,walls,beacon,footprints,dust,navy}
