// Compatibility path for browsers where WebGL 2 cannot be initialized.
// Rasterize the same Three.js world, including the actual perspective camera,
// terrain triangles and animated figures. No game rules are evaluated here.
import * as T from 'three'
const clamp=n=>Math.min(255,Math.max(0,n|0))
const rgb=(r,g,b)=>0xff000000|clamp(b)<<16|clamp(g)<<8|clamp(r)
const gamma=Uint8Array.from({length:4097},(_,i)=>clamp(255*(1.055*(i/4096)**(1/2.4)-.055)))
const channel=x=>gamma[Math.min(4096,x*4096|0)]
const mix=(a,b,k)=>rgb((a&255)*(1-k)+(b&255)*k,((a>>8)&255)*(1-k)+((b>>8)&255)*k,((a>>16)&255)*(1-k)+((b>>16)&255)*k)
const textures=new WeakMap()
function texture(map){
 const image=map?.image
 if(!image?.width)return null
 if(textures.has(image))return textures.get(image)
 let data=null
 try{
   const canvas=document.createElement('canvas')
   const s=Math.min(1,1536/Math.max(image.width,image.height))
   const w=canvas.width=Math.max(1,image.width*s|0),h=canvas.height=Math.max(1,image.height*s|0)
   const c=canvas.getContext('2d',{willReadFrequently:true})
   c.drawImage(image,0,0,w,h)
   data={w,h,p:new Uint32Array(c.getImageData(0,0,w,h).data.buffer)}
 }catch{}
 textures.set(image,data)
 return data
}

export function softwareRenderer(){
 const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d',{alpha:false})
 if(!ctx)throw Error('当前窗口禁用了 Canvas 绘图，请在桌面浏览器中打开游戏。')
 domElement.dataset.renderer='cpu'
 let ratio=1
 let w,h,image,pixels,depth,background,staticDepth,staticColor
 const clip=new T.Matrix4(),mvp=new T.Matrix4(),previous=new T.Matrix4(),frustum=new T.Frustum()
 const normal=new T.Matrix3(),sun=new T.Vector3(-.41,.78,.47).normalize()
 let previousScene=null
 const v=new T.Vector3(),color=new T.Color()
 function setSize(width,height){
   const s=ratio
   w=domElement.width=Math.max(1,width*s|0)
   h=domElement.height=Math.max(1,height*s|0)
   domElement.style.width=width+'px';domElement.style.height=height+'px'
   image=ctx.createImageData(w,h)
   pixels=new Uint32Array(image.data.buffer)
   depth=new Float32Array(w*h)
   staticColor=new Uint32Array(w*h);staticDepth=new Float32Array(w*h)
   previousScene=background=null
 }
 // Coordinates in the screen array are x, y, reverse depth, reciprocal W,
 // U/W, V/W. Perspective-correct UVs also work on a near-clipped floor.
 const s=new Float64Array(24)
 function triangle(a,b,c,ink,alpha,tex,side){
   const x=s[a],y=s[a+1],x1=s[b],y1=s[b+1],x2=s[c],y2=s[c+1]
   const dx=x1-x,dy=y1-y,ex=x2-x,ey=y2-y,area=dx*ey-dy*ex
   if(Math.abs(area)<.025||side===0&&area>=0||side===1&&area<=0)return
   const L=Math.max(0,Math.ceil(Math.min(x,x1,x2)-.5)),R=Math.min(w-1,Math.floor(Math.max(x,x1,x2)-.5))
   const U=Math.max(0,Math.ceil(Math.min(y,y1,y2)-.5)),D=Math.min(h-1,Math.floor(Math.max(y,y1,y2)-.5))
   if(L>R||U>D)return
   const ux=ey/area,uy=-ex/area,vx=-dy/area,vy=dx/area
   const z=s[a+2],dz=s[b+2]-z,ez=s[c+2]-z
   for(let j=U;j<=D;j++){
     let u=ux*(L+.5-x)+uy*(j+.5-y),v=vx*(L+.5-x)+vy*(j+.5-y)
     let k=j*w+L
     for(let i=L;i<=R;i++,k++,u+=ux,v+=vx){
       if(u<-.000001||v<-.000001||u+v>1.000001)continue
       const d=z+dz*u+ez*v
       if(d<=depth[k])continue
       let value=ink
       if(tex){
         const r=1-u-v,q=1/(r*s[a+3]+u*s[b+3]+v*s[c+3])
         const tx=Math.max(0,Math.min(tex.w-1,(r*s[a+4]+u*s[b+4]+v*s[c+4])*q*tex.w|0))
         const ty=Math.max(0,Math.min(tex.h-1,(1-(r*s[a+5]+u*s[b+5]+v*s[c+5])*q)*tex.h|0))
         value=tex.p[ty*tex.w+tx]
         if(!(value>>>24))continue
       }
       if(alpha>=.999){pixels[k]=value;depth[k]=d}
       else pixels[k]=mix(pixels[k],value,alpha)
     }
   }
 }
 function project(i,x,y,z,d,u,v){
   const inv=1/d
   s[i]=(.5+x*inv*.5)*w;s[i+1]=(.5-y*inv*.5)*h
   s[i+2]=1-z*inv;s[i+3]=inv;s[i+4]=u*inv;s[i+5]=v*inv
 }
 function clipped(poly,ink,alpha,tex,side){
   let last=poly[2],n=0
   for(const p of poly){
     const f=last[2]+last[3],g=p[2]+p[3]
     if((f>=0)!==(g>=0)){
       const t=f/(f-g),q=last.map((v,k)=>v+t*(p[k]-v))
       project(n,...q);n+=6
     }
     if(g>=0){project(n,...p);n+=6}
     last=p
   }
   if(n>=18)triangle(0,6,12,ink,alpha,tex,side)
   if(n===24)triangle(0,12,18,ink,alpha,tex,side)
 }
 function mesh(obj){
   const geo=obj.geometry,mat=Array.isArray(obj.material)?obj.material[0]:obj.material
   if(!mat?.visible||mat.isShaderMaterial||obj.isInstancedMesh||!geo?.attributes.position||!frustum.intersectsObject(obj))return
   const m=mvp.multiplyMatrices(clip,obj.matrixWorld).elements
   const p=geo.attributes.position.array,indices=geo.index?.array,col=geo.attributes.color?.array
   const uv=geo.attributes.uv?.array,tex=uv?texture(mat.map):null,n=normal.getNormalMatrix(obj.matrixWorld).elements
   const lit=!mat.isMeshBasicMaterial
   const lightX=sun.x*n[0]+sun.y*n[1]+sun.z*n[2],lightY=sun.x*n[3]+sun.y*n[4]+sun.z*n[5],lightZ=sun.x*n[6]+sun.y*n[7]+sun.z*n[8]
   const len=indices?.length??p.length/3,alpha=mat.transparent?mat.opacity:1
   for(let i=0;i<len;i+=3){
     const ia=indices?indices[i]:i,ib=indices?indices[i+1]:i+1,ic=indices?indices[i+2]:i+2
     const a=ia*3,b=ib*3,c=ic*3
     const x=p[a],y=p[a+1],z=p[a+2],x1=p[b],y1=p[b+1],z1=p[b+2],x2=p[c],y2=p[c+1],z2=p[c+2]
     const w0=m[3]*x+m[7]*y+m[11]*z+m[15],w1=m[3]*x1+m[7]*y1+m[11]*z1+m[15],w2=m[3]*x2+m[7]*y2+m[11]*z2+m[15]
     if(w0<=0&&w1<=0&&w2<=0)continue
     const X=m[0]*x+m[4]*y+m[8]*z+m[12],X1=m[0]*x1+m[4]*y1+m[8]*z1+m[12],X2=m[0]*x2+m[4]*y2+m[8]*z2+m[12]
     if(X<-w0&&X1<-w1&&X2<-w2||X>w0&&X1>w1&&X2>w2)continue
     const Y=m[1]*x+m[5]*y+m[9]*z+m[13],Y1=m[1]*x1+m[5]*y1+m[9]*z1+m[13],Y2=m[1]*x2+m[5]*y2+m[9]*z2+m[13]
     if(Y<-w0&&Y1<-w1&&Y2<-w2||Y>w0&&Y1>w1&&Y2>w2)continue
     const Z=m[2]*x+m[6]*y+m[10]*z+m[14],Z1=m[2]*x1+m[6]*y1+m[10]*z1+m[14],Z2=m[2]*x2+m[6]*y2+m[10]*z2+m[14]
     if(Z<-w0&&Z1<-w1&&Z2<-w2)continue
     const cut=Z<-w0||Z1<-w1||Z2<-w2
     if(!cut){
       project(0,X,Y,Z,w0,tex?uv[ia*2]:0,tex?uv[ia*2+1]:0)
       project(6,X1,Y1,Z1,w1,tex?uv[ib*2]:0,tex?uv[ib*2+1]:0)
       project(12,X2,Y2,Z2,w2,tex?uv[ic*2]:0,tex?uv[ic*2+1]:0)
       const area=(s[6]-s[0])*(s[13]-s[1])-(s[7]-s[1])*(s[12]-s[0])
       if(Math.abs(area)<.025||area>=0&&!mat.side)continue
     }
     let l=1
     if(lit){
       const dx=x1-x,dy=y1-y,dz=z1-z,ex=x2-x,ey=y2-y,ez=z2-z
       const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex
       const magnitude=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
       l=.56+.14*ny/magnitude+.88*Math.max(0,(nx*lightX+ny*lightY+nz*lightZ)/magnitude)
     }
     const r=col?col[a]:mat.color.r,g=col?col[a+1]:mat.color.g,bv=col?col[a+2]:mat.color.b
     const ink=rgb(channel(l*r),channel(l*g),channel(l*bv))
     if(!cut)triangle(0,6,12,ink,alpha,tex,mat.side)
     else clipped([[X,Y,Z,w0,uv?.[ia*2]||0,uv?.[ia*2+1]||0],[X1,Y1,Z1,w1,uv?.[ib*2]||0,uv?.[ib*2+1]||0],[X2,Y2,Z2,w2,uv?.[ic*2]||0,uv?.[ic*2+1]||0]],ink,alpha,tex,mat.side)
   }
 }
 const start=new T.Vector3(),end=new T.Vector3()
 function screen(p){p.applyMatrix4(clip);p.x=(.5+p.x*.5)*w;p.y=(.5-p.y*.5)*h;return p.z>=-1&&p.z<1}
 function strokes(obj,cam){
   const g=obj.geometry,{originRadius,tipPixels,tintAlpha}=g.attributes
   ctx.save();ctx.lineCap='round'
   if(originRadius){
     for(let i=0;i<g.instanceCount;i++){
       start.fromBufferAttribute(originRadius,i);end.fromBufferAttribute(tipPixels,i)
       const scale=h*cam.projectionMatrix.elements[5]/Math.max(1,start.distanceTo(cam.position))
       if(!screen(start)||!screen(end))continue
       const size=Math.max(tipPixels.getW(i)*2,originRadius.getW(i)*scale)
       ctx.globalAlpha=tintAlpha.getW(i)
       ctx.lineWidth=size
       ctx.strokeStyle=color.fromBufferAttribute(tintAlpha,i).getStyle()
       ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(end.x+.01,end.y);ctx.stroke()
       ctx.lineWidth=size*.3;ctx.strokeStyle='#fff3c1';ctx.stroke()
     }
   }else{
     const p=g.attributes.position
     if(obj.material.isLineDashedMaterial)ctx.setLineDash([5,4])
     ctx.strokeStyle=obj.material.color.getStyle();ctx.lineWidth=1.8
     let drawing=false
     ctx.beginPath()
     for(let i=0;i<p.count;i++){
       v.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld)
       if(!screen(v)){drawing=false;continue}
       if(drawing)ctx.lineTo(v.x,v.y)
       else ctx.moveTo(v.x,v.y)
       drawing=true
     }
     ctx.stroke()
   }
   ctx.restore()
 }
 function backdrop(scene,cam){
   if(scene.background?.isTexture){
     if(background!==scene.background){
       ctx.drawImage(scene.background.image,0,0,w,h)
       staticColor.set(new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer))
       background=scene.background
     }
     pixels.set(staticColor)
   }else{
     background=null
     const dir=cam.getWorldDirection(v)
     const horizon=h*(.5+.5*dir.y*cam.projectionMatrix.elements[5]/Math.max(.001,Math.sqrt(1-dir.y*dir.y)))
     for(let j=0;j<h;j++){
       const t=(j-horizon)/h
       const c=t<0?mix(0xffbddeff,0xffaa8a60,Math.min(1,-t*2.2)):mix(0xffb4c0ac,0xff57452a,Math.min(1,t*.95))
       pixels.fill(c,j*w,(j+1)*w)
     }
   }
 }
 function render(scene,cam){
   scene.updateMatrixWorld();cam.updateMatrixWorld()
   clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   frustum.setFromProjectionMatrix(clip)
   const cache=previousScene===scene&&previous.equals(clip)
   const solids=[],glass=[],lines=[]
   if(!cache){depth.fill(0);backdrop(scene,cam)}
   scene.traverseVisible(o=>{
     if(o.isLine||o.geometry?.attributes.originRadius)lines.push(o)
     else if(o.isMesh){
       if(o.userData.fixedMap){if(!cache)mesh(o)}
       else (o.material.transparent?glass:solids).push(o)
     }
   })
   if(cache){depth.set(staticDepth);pixels.set(staticColor)}
   else{
     previousScene=scene;previous.copy(clip)
     staticColor.set(pixels);staticDepth.set(depth)
   }
   for(const obj of solids)mesh(obj)
   for(const obj of glass)mesh(obj)
   ctx.putImageData(image,0,0)
   for(const obj of lines)strokes(obj,cam)
 }
 return {domElement,render,shadowMap:{},setPixelRatio(d){ratio=d},setSize}
}
