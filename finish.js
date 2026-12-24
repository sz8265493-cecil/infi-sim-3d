// Bake local occlusion in model coordinates once. Accessories, folds and lower
// edges share the same material; ambient darkening also survives GLB export.
function bake(geometry){
  geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  const density=49
  const width=Math.ceil((max.x-min.x)*density)+18
  const rows=Math.ceil((max.y-min.y)*density)+18
  const stride=width*rows
  const grid=new Uint8Array(stride*(Math.ceil((max.z-min.z)*density)+18))
  const p=geometry.attributes.position.array,n=geometry.attributes.normal.array,c=geometry.attributes.color.array
  const x0=8-min.x*density,y0=8-min.y*density,z0=8-min.z*density
  const index=(x,y,z)=>(x|0)+width*(y|0)+stride*(z|0)
  for(let j=0;j<p.length;j+=9){
    const x=p[j]*density+x0,y=p[j+1]*density+y0,z=p[j+2]*density+z0
    const u=(p[j+3]-p[j])*density,v=(p[j+4]-p[j+1])*density,w=(p[j+5]-p[j+2])*density
    const a=(p[j+6]-p[j])*density,b=(p[j+7]-p[j+1])*density,d=(p[j+8]-p[j+2])*density
    const num=Math.min(18,1+(Math.max(Math.abs(u),Math.abs(v),Math.abs(w),Math.abs(a),Math.abs(b),Math.abs(d))|0))
    for(let k=0;k<=num;k++)for(let l=0;l<=num-k;l++){
      grid[index(x+(u*k+a*l)/num,y+(v*k+b*l)/num,z+(w*k+d*l)/num)]=1
    }
  }
  for(let j=0;j<p.length;j+=3){
    const x=p[j]*density+x0,y=p[j+1]*density+y0,z=p[j+2]*density+z0
    const i=n[j],k=n[j+1],l=n[j+2]
    const m=index(x+i*1.9,y+k*1.9,z+l*1.9),q=index(x+i*3.3,y+k*3.3,z+l*3.3)
    let o=grid[m]*2+grid[m+1]+grid[m-1]+grid[m+width]+grid[m-width]+grid[m+stride]+grid[m-stride]
    const far=grid[q]+grid[q+2]+grid[q-2]+grid[q+width*2]+grid[q-width*2]+grid[q+stride*2]+grid[q-stride*2]
    const bright=(c[j+1]>.6&&c[j]<.15)||(c[j]>.85&&c[j+1]>.29&&c[j+1]<.35&&c[j+2]<.07)
    const f=bright?1:Math.max(.41,1.035-.072*o-.045*far-.105*Math.max(0,-k))
    c[j]*=f;c[j+1]*=f;c[j+2]*=f
  }
}

export function handFinish(root,grain){
  root.traverse(obj=>{
    if(!obj.isMesh)return
    bake(obj.geometry)
    const m=obj.material
    m.roughness=.52;m.metalness=.23
    m.onBeforeCompile=shader=>{
      shader.uniforms.surfaceGrit={value:grain}
      shader.vertexShader='varying vec3 partPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npartPoint = position;')
      shader.fragmentShader='varying vec3 partPoint; uniform sampler2D surfaceGrit;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvP=vec2(partPoint.x-.615*partPoint.z,partPoint.y+.75*partPoint.z);
        float pits=texture2D(surfaceGrit,uvP*2.13).r;
        float weather=texture2D(surfaceGrit,uvP*.134).r;
        float chip=texture2D(surfaceGrit,vec2(uvP.x*.9-uvP.y*.22,uvP.y*3.7)).r;
        float fleck=smoothstep(.8,.94,chip)*smoothstep(.42,.8,weather);
        vec3 coat=diffuseColor.rgb;
        float signal=step(.63,coat.g)*step(coat.r,.15);
        float orange=step(.91,coat.r)*(1.-smoothstep(.16,.27,abs(coat.g-.22)))*step(coat.b,.09);
        // Dark weaves absorb broad light. The brightest ceramic glazes are
        // less reflective than the nickel hardware on intermediate tones.
        float shade=dot(coat,vec3(.22,.67,.11));
        float fabric=(1.-smoothstep(.035,.115,shade))*(1.-.62*smoothstep(.016,.057,coat.b-coat.r));
        float ceramic=smoothstep(.35,.7,shade);
        float metalBand=smoothstep(.018,.075,shade)*(1.-smoothstep(.205,.35,shade))
                       *(1.-smoothstep(.046,.17,abs(coat.b-coat.r)));
        float wear=(1.-.9*fabric)*fleck;
        diffuseColor.rgb*=.93+.19*(weather-.5)+(.23+.2*fabric)*(pits-.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.37,.375),.49*wear);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.24*fabric-.11*metalBand-.07*ceramic
                          +.23*(weather-.5)+.12*(pits-.5)-.12*wear,.28,.85);
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=clamp(metalnessFactor+.27*metalBand+.23*wear-.21*fabric-.17*ceramic,.012,.66);
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=coat*(.92*signal+.32*orange);
      `)
    }
  })
}
