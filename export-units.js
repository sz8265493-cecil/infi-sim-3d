import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
window.exportUnit=async(i,pair=false)=>{
 const unit=troops[i],g=new T.Group(),m=unit.root.clone(),foot=unit.base.clone()
 m.position.set(0,BASE,0);m.rotation.set(0,0,0);foot.position.set(0,0,0)
 m.name='Armor';foot.name='Base_25mm';g.name=unit.roman;g.add(m,foot)
 g.scale.setScalar(.0254)
 if(pair){
  g.remove(foot)
  m.position.y=0;m.visible=true
  const code=unit.side?'R01':'B03'
  g.name=code;m.name=code+'_Origin'
  m.children[0].name=code+'_Torso'
  for(let i=1;i<=2;i++){
   const leg=m.children[i],shin=leg.children[1],foot=shin.children[1],side=i===1?'L':'R'
   leg.name=code+'_Thigh_'+side;shin.name=code+'_Shin_'+side;foot.name=code+'_Boot_'+side
   leg.userData={}
  }
 }
 const bytes=await new GLTFExporter().parseAsync(g,{binary:true})
 const test=(await new GLTFLoader().parseAsync(bytes,'')).scene
 const box=new T.Box3().setFromObject(test,true)
 if(Math.abs(box.max.y-(pair?.037:.04))>1e-6||!pair&&Math.abs(box.min.y)>1e-6)throw Error('model height '+box.min.y+' '+box.max.y)
 const blob=new Blob([bytes]);return await new Promise(resolve=>{const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(blob)})
}
