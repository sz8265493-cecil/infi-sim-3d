import * as T from 'three'
import {visualHeight} from './camera-clearance.js'
import {widthOf} from './scale.js'

// Streaks, muzzle light, fragments and blades share one instanced, depth-tested
// batch. Width is in table inches, with a small screen-space floor for the map.
const vertex = `
  attribute vec4 originRadius, tipPixels, tintAlpha;
  uniform vec2 viewportPx;
  varying vec4 tint;
  varying vec2 uvLine;
  varying float shaft;
  void main(){
    vec3 a=(modelViewMatrix*vec4(originRadius.xyz,1.)).xyz;
    vec3 b=(modelViewMatrix*vec4(tipPixels.xyz,1.)).xyz;
    float nearClip=-.085;
    if(a.z>nearClip && b.z>nearClip){ gl_Position=vec4(2.,2.,2.,1.);return; }
    if(a.z>nearClip) a=mix(a,b,(nearClip-a.z)/(b.z-a.z));
    if(b.z>nearClip) b=mix(b,a,(nearClip-b.z)/(a.z-b.z));
    vec4 pa=projectionMatrix*vec4(a,1.);
    vec4 pb=projectionMatrix*vec4(b,1.);
    vec2 axis=(pb.xy/pb.w-pa.xy/pa.w)*viewportPx*.5;
    float len=length(axis);
    axis = len>.001 ? axis/len : vec2(1.,0.);
    float px=originRadius.w*viewportPx.y*projectionMatrix[1][1]/(pa.w+pb.w);
    float radius=max(tipPixels.w,px);
    vec4 p=mix(pa,pb,position.x);
    float along=(position.x*2.-1.)*3.;
    float across=position.y*3.;
    p.xy+=(axis*along+vec2(-axis.y,axis.x)*across)*radius*2.*p.w/viewportPx;
    shaft=len/radius;
    uvLine=vec2(position.x*shaft+along,across);
    tint=tintAlpha;
    gl_Position=p;
  }`
const fragment = `
  varying vec4 tint;
  varying vec2 uvLine;
  varying float shaft;
  void main(){
    float dx=uvLine.x-clamp(uvLine.x,0.,shaft);
    float d=length(vec2(dx,uvLine.y));
    float glow=exp(-d*d*.47);
    float beam=1.-smoothstep(.72,1.2,d);
    float core=1.-smoothstep(.09,.49,d);
    vec3 color=mix(tint.rgb,vec3(1.,.955,.77),core);
    gl_FragColor=vec4(color,tint.a*min(1.,beam*.84+glow*.35));
    #include <colorspace_fragment>
  }`

const cyan=new T.Color(0x00dffb),coral=new T.Color(0xff422c)
const gold=new T.Color(0xffae36),ember=new T.Color(0xff6720)
const mint=new T.Color(0x19ffd4),pale=new T.Color(0xbeffec)
const clamp=x=>Math.max(0,Math.min(1,x))
const V=(x,y,z)=>new T.Vector3(x,y,z)
const up=V(0,1,0)
const level=p=>p.z|| (Math.hypot(p.x,p.y)<2.82?.09:0)
const centerAt=(p,h)=>V(p.x,level(p)+h,p.y)
const violet=new T.Color(0xc367ff),scan=new T.Color(0xffe979),cloud=new T.Color(0xcee5ec)
// Muzzle offsets from the standing S2 base: forward, right, elevation.
const muzzles=[[.90,.027,1.25],[.80,.164,1.33],[.77,-.03,.99],[.91,.13,1.10]]

export function tracerOrigin(e,forward,right,distance,i=0){
 const actor=e.from
 const socket=e.muzzles?.[i%e.muzzles.length]
 if(socket&&socket.distanceTo(centerAt(actor,socket.y-level(actor)))<distance*.96)return socket.clone()
 const [lead,offset,height]=muzzles[actor.i??e.i]||[.83,.08,1.17]
 const scale=visualHeight(actor)/(40/25.4)
 return centerAt(actor,height*scale).addScaledVector(forward,Math.min(lead*scale,distance*.66)).addScaledVector(right,offset*scale)
}
export function tracerTarget(e,forward,right,k,hit,i=0){
 const r=e.kind==='destroyRepeater'?.4:widthOf(e.to)
 const h=e.kind==='destroyRepeater'?.47:visualHeight(e.to)
 return centerAt(e.to,h*(.673+Math.sin(k)*.062))
  .addScaledVector(right,hit?.21*r*Math.cos(k):(i%2?1:-1)*r*(1.13+.09*Math.sin(k)))
  .addScaledVector(forward,hit?-.31*r:r*1.13)
}
export function volleyFX(scene,camera){
  const capacity=512
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  const attrs=['originRadius','tipPixels','tintAlpha'].map(name=>{
    const buffer=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    buffer.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name,buffer)
    return buffer
  })
  const viewportPx=new T.Vector2(1280,800)
  const material=new T.ShaderMaterial({
    uniforms:{viewportPx:{value:viewportPx}},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,depthTest:true,toneMapped:false
  })
  const batch=new T.Mesh(geometry,material)
  batch.name='Volley · tracer and impact pass'
  batch.frustumCulled=false
  batch.renderOrder=30
  batch.onBeforeRender=renderer=>{renderer.getDrawingBufferSize(viewportPx)}
  scene.add(batch)
  let size=0
  function clear(){size=geometry.instanceCount=0;batch.visible=false}
  clear()
  function strip(a,b,r,minPx,color,opacity){
    if(opacity<=.001||size>=capacity)return
    attrs[0].setXYZW(size,a.x,a.y,a.z,r)
    attrs[1].setXYZW(size,b.x,b.y,b.z,minPx)
    attrs[2].setXYZW(size,color.r,color.g,color.b,opacity)
    size++
  }
  function flare(p,s,color,t){
    if(t<0||t>=1)return
    const a=1-t
    strip(p,p,s*(.6+.4*a),4,color,.52*a)
    strip(p,p,s*.5*a,2,gold,.98*a)
  }
  // Ballistic fragments are evaluated directly at playback time, so seeking
  // through the exchange never creates a second impact or changes its shape.
  function scatter(p,t,seed,color){
    if(t<0||t>=1)return
    flare(p,.116,color,t*1.85)
    const start=Math.max(0,t-.155)
    for(let i=0;i<9;i++){
      const a=i*2.39996+seed
      const r=.27+.23*Math.cos(i*5.1+seed)
      const v=V(r*Math.sin(a),.21+.39*Math.sin(i*3.5+seed),r*Math.cos(a))
      const point=f=>p.clone().addScaledVector(v,f).addScaledVector(up,-.24*f*f)
      strip(point(start),point(t),.009,.8,i%3?gold:color,1-t*t)
    }
  }
  function volley(e,t,forward,right,color,distance){
    const count=Math.max(1,e.count|0),seed=e.from.x*7+e.from.y*11
    const span=1/(1+.35*(count-1))
    for(let i=0;i<count;i++){
      const age=t/span-i*.35
      if(age<0||age>=1)continue
      const k=seed+i*2.4
      const hit=typeof e.hit==='number'?i<e.hit:!!e.hit
      const origin=tracerOrigin(e,forward,right,distance,i)
      const dest=tracerTarget(e,forward,right,k,hit,i)
      if(age<.26){
        const power=1-age/.26
        flare(origin,.173,color,age/.26)
        for(let j=0;j<5;j++){
          const a=k+j*1.257
          const tip=origin.clone().addScaledVector(forward,(j?.13:.36)*power)
            .addScaledVector(up,Math.sin(a)*.11*power)
            .addScaledVector(right,Math.cos(a)*.11*power)
          strip(origin,tip,.021,1.36,j?gold:color,power)
        }
      }
      const u=age/.62
      const head=origin.clone().lerp(dest,clamp(u))
      const tail=origin.clone().lerp(dest,clamp(u-Math.min(.26,2.35/distance)))
      if(u<1){
        strip(tail,head,.017,1.68,color,1)
        strip(head,head,.039,2.12,color,.95)
      }else if(hit)scatter(dest,(age-.62)/.38,k,ember)
    }
  }
  function slash(e,t,forward,right,color,distance){
    const h=visualHeight(e.from),r=widthOf(e.from)
    const pivot=centerAt(e.from,h*.73).addScaledVector(right,r*.49)
    const reach=Math.min(distance*.69,r+.25)
    const delta=level(e.to)+visualHeight(e.to)*.68-pivot.y
    const edge=x=>{
      const rad=(x-.5)*2.72
      return pivot.clone().addScaledVector(forward,Math.cos(rad)*reach)
        .addScaledVector(right,Math.sin(rad)*r*.63).addScaledVector(up,Math.cos(rad)*delta-Math.sin(rad)*h*.495)
    }
    const u=t*1.54
    let p=edge(clamp(u-.46))
    for(let i=1;i<=14;i++){
      const x=i/14,v=u-(1-x)*.46
      const q=edge(clamp(v))
      if(v>0&&v<=1.03)strip(p,q,.012+.043*x,1.6,x>.74?gold:color,x)
      p=q
    }
    if(e.hit)scatter(edge(.5),(t-.325)/.675,2.73,color)
  }
  // Medical pulses are continuous contours rather than ballistic sparks.
  function signal(center,t,kind,hit){
    if(t<0||t>=1)return
    const rising=kind==='rescue'&&hit,failed=kind==='rescue'&&!hit
    const hue=failed?coral:mint,fade=Math.min(1,t*8,(1-t)*4)
    const right=camera?V().setFromMatrixColumn(camera.matrixWorld,0):V(1,0,0)
    const vertical=camera?V().setFromMatrixColumn(camera.matrixWorld,1):up
    for(let j=0;j<2;j++){
      const k=(t*1.41-j*.41)
      if(k<0||k>1)continue
      const y=.073+(rising?1.36*k:.26*k),r=.25+.44*Math.sqrt(k)
      const point=a=>center.clone().add(V(r*Math.cos(a),y,r*Math.sin(a)))
      let p=point(t*4)
      for(let n=1;n<=44;n++){
        const q=point(t*4+n*Math.PI/22)
        if(n%11!==0)strip(p,q,.012,1.3,hue,(1-k)*fade)
        p=q
      }
    }
    const c=center.clone().addScaledVector(up,.72+(rising?1.28*t:.17*t))
    const r=.106+.027*Math.sin(Math.PI*t)
    for(const axis of failed?[right]:[right,vertical]){
      strip(c.clone().addScaledVector(axis,-r),c.clone().addScaledVector(axis,r),.031,2.5,hue,fade)
    }
  }
  function medikit(e,t,forward,right,distance){
    const p=tracerOrigin(e,forward,right,distance)
    const patient=V(e.to.x,level(e.to),e.to.y)
    const q=patient.clone().addScaledVector(up,e.to.state==='nwi'?visualHeight(e.to)*.68:e.hit?.36:.09)
    if(!e.hit)q.addScaledVector(right,.89).addScaledVector(forward,.59)
    const at=k=>p.clone().lerp(q,k).addScaledVector(up,Math.min(.85,distance*.073)*4*k*(1-k))
    const head=Math.min(1,t/.62)
    const tail=clamp(head-.41)
    for(let i=0;i<14;i++){
      const u=tail+(head-tail)*i/14
      strip(at(u),at(u+(head-tail)*.043),.015,1.45,mint,(i+1)/14*clamp((1-t)*2.6))
    }
    if(t<.62){
      strip(at(clamp(head-.073)),at(head),.026,2.32,mint,1)
      strip(at(head),at(head),.062,3.6,pale,.99)
    }else if(e.hit)signal(patient,(t-.62)/.38,'medikit',true)
  }
  function ring(center,r,h,t,hue,alpha,n=32){
    const point=a=>center.clone().add(V(r*Math.cos(a),h,r*Math.sin(a)))
    let p=point(t)
    for(let i=1;i<=n;i++){
      const q=point(t+2*Math.PI*i/n)
      if(i%8!==0)strip(p,q,.013,1.1,hue,alpha)
      p=q
    }
  }
  // A holographic scan follows the target silhouette. The short moving
  // packets and expanding reset wave never use the weapon's muzzle flash.
  function pulse(e,t){
    const discover=e.kind==='discover',reset=e.kind==='reset'
    const hue=discover?scan:reset?mint:violet
    const from=centerAt(e.from,visualHeight(e.from)*.79),to=centerAt(e.to,0)
    const k=clamp((t-.1)/.79),fade=clamp(t*6)*clamp((1-t)*6)
    if(!reset){
      const end=to.clone().addScaledVector(up,discover?visualHeight(e.to)*(.16+.78*k):visualHeight(e.to)*.66)
      for(let i=0;i<18;i++){
        const n=(i+t*7)%18/18
        const a=from.clone().lerp(end,n),b=from.clone().lerp(end,Math.min(1,n+.027))
        strip(a,b,.012,1.12,hue,fade*(discover?.52:.8))
      }
      const src=from.clone().lerp(end,clamp(t/.48))
      strip(src,src,.053,2.5,hue,.94*fade)
    }
    const y=discover?.21+1.43*k:reset?.13+1.55*k:1.46-k*1.23
    ring(to,reset?.42+k*.41:.54,y,6*t,hue,.9*fade)
    ring(to,.50,reset?.1+1.6*(1-k):.17,-4*t,hue,.62*fade)
    if(!reset)for(let i=0;i<6;i++){
      const a=i*Math.PI/3+t*.68,c=to.clone().add(V(.49*Math.cos(a),y,.49*Math.sin(a)))
      strip(c,c.clone().addScaledVector(up,.19),.014,1.03,hue,fade)
    }
  }
  function lob(e,t){
    const from=centerAt(e.from,visualHeight(e.from)*.825),to=centerAt(e.to,.074)
    const height=Math.min(3.15,1.25+from.distanceTo(to)*.145)
    const arc=q=>from.clone().lerp(to,q).addScaledVector(up,4*q*(1-q)*height)
    const head=clamp((t-.09)/.61)
    for(let j=0;j<27;j++){
      const q=j/27
      if(q>=head)break
      strip(arc(q),arc(Math.min(head,q+.022)),.015,1.4,scan,.74*clamp((1-t)*3))
    }
    const p=arc(head)
    if(head<1){
      strip(p,p,.087,4.35,cloud,1)
      strip(arc(clamp(head-.061)),p,.023,1.66,scan,.95)
    }else{
      const age=(t-.70)/.30
      if(!e.hit){ring(to,.53+age,.036,age,ember,1-age);return}
      if(e.kind==='pitcher'){
        const height=clamp(age*2.6)
        strip(to,to.clone().addScaledVector(up,.85*height),.034,1.4,mint,.98)
        ring(to,.43,.02,age,mint,.97)
        ring(to,.26+.9*age,.85*height,-age,mint,1-age)
        return
      }
      const radius=2.5*(1-(1-age)**3)
      ring(to,radius,.051,age,cloud,.82)
      // Keep the dust translucent so the exact point and elevation remain clear.
      for(let i=0;i<29;i++){
        const a=i*2.4+t*.72,x=radius*.72*Math.sqrt(i/30)
        const c=to.clone().add(V(x*Math.cos(a),.14+age*(.8+.67*Math.cos(i*6.66)),x*Math.sin(a)))
        strip(c,c,.22+.49*age,3,cloud,.14+.15*age)
      }
    }
  }
  function render(events,time){
    clear()
    for(const e of events){
      if(!(e.duration>0&&time>=e.start&&time<e.start+e.duration))continue
      const age=(time-e.start)/e.duration
      if(e.kind==='camo'){
        const p=centerAt(e.to,.15)
        ring(p,widthOf(e.to)*.94,.02,age*4,scan,.78,24)
        ring(p,widthOf(e.to)*.71,.16+.09*Math.sin(age*6),age*-4,scan,.65,16)
        continue
      }
      if(e.kind==='pitcher'||e.kind==='smoke'){lob(e,age);continue}
      if(['hack','reset','discover'].includes(e.kind)){pulse(e,age);continue}
      if(['rescue','doctor','contactKit'].includes(e.kind)){
        signal(V(e.to.x,level(e.to),e.to.y),age,e.kind,e.hit)
        continue
      }
      const forward=V(e.to.x-e.from.x,0,e.to.y-e.from.y)
      const distance=forward.length()
      if(distance<.001)forward.set(0,0,-1)
      else forward.normalize()
      const right=V(-forward.z,0,forward.x),color=e.side?coral:cyan
      if(e.kind==='shot'||e.kind==='destroyRepeater')volley(e,age,forward,right,color,distance)
      else if(e.kind==='cc')slash(e,age,forward,right,color,distance)
      else if(e.kind==='medikit')medikit(e,age,forward,right,distance)
    }
    if(!size)return
    batch.visible=true
    geometry.instanceCount=size
    for(const a of attrs){
      a.clearUpdateRanges();a.addUpdateRange(0,size*4);a.needsUpdate=true
    }
  }
  return {render,clear,dispose(){clear();batch.removeFromParent();geometry.dispose();material.dispose()}}
}
