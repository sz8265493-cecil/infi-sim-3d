// Industrial waterfront. None of these instances contribute to the table shadow map.
export function offboard({T,geo,scene,box,cyl,group,mesh}){
  const sky=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      void main(){
        vec3 v=normalize(ray);
        float a=max(0.,dot(v,normalize(vec3(-.82,.225,.59))));
        vec3 c=mix(vec3(.98,.765,.565),vec3(.335,.558,.617),smoothstep(.0,.38,v.y));
        c=mix(c,vec3(.102,.258,.37),smoothstep(.3,.95,v.y));
        c+=vec3(.31,.192,.086)*pow(a,12.)+vec3(.34,.28,.197)*pow(a,160.);
        c=mix(c,vec3(1.,.939,.733),smoothstep(.99965,.99972,a));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false;sky.renderOrder=100;sky.name='Harbor sky';scene.add(sky)
  const noise=`
    float hash2d(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise2d(vec2 p){
      vec2 u=fract(p),i=floor(p);
      u=u*u*(3.-2.*u);
      return mix(mix(hash2d(i),hash2d(i+vec2(1,0)),u.x),mix(hash2d(i+vec2(0,1)),hash2d(i+1.),u.x),u.y);
    }`
  const sea=new T.Mesh(new T.PlaneGeometry(410,410),new T.ShaderMaterial({
    fog:true,uniforms:T.UniformsUtils.clone(T.UniformsLib.fog),
    vertexShader:`
      varying vec3 world;
      #include <fog_pars_vertex>
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      varying vec3 world;
      #include <fog_pars_fragment>
      ${noise}
      void main(){
        vec2 p=world.xz;
        vec3 v=normalize(world-cameraPosition);
        float distanceFromPier=max(abs(p.x),abs(p.y))-25.;
        float wave=noise2d(p*vec2(.7,6.7)+noise2d(p*.4)*1.5);
        float swell=noise2d(p*vec2(.24,1.6));
        float streak=smoothstep(.66,.9,.44*swell+.56*wave);
        float skyLight=pow(max(0.,1.+v.y),3.);
        vec3 water=mix(vec3(.046,.147,.172),vec3(.126,.287,.298),swell*.5+wave*.5);
        water=mix(water,vec3(.59,.685,.63),skyLight*.73);
        water+=vec3(.156,.206,.186)*streak;
        float light=pow(max(0.,dot(normalize(v.xz+vec2(.0001)),normalize(vec2(-.82,.59)))),20.);
        water+=light*(.16+streak)*vec3(.74,.54,.31);
        water*=.61+.39*smoothstep(.1,2.4,distanceFromPier);
        gl_FragColor=vec4(water,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  }))
  sea.position.y=-1.7;sea.rotation.x=-Math.PI/2;sea.name='Tidal basin';scene.add(sea)

  const quay=new T.Group(),city=new T.Group(),pi=Math.PI,ink=0x273a44,
    rust=0x9e4432,ochre=0xcf762d,honey=0xf4aa42,steel=0x546a74,ivory=0xd6cdb5
  let seed=27611
  function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
  function beam(g,c,x,y,z,X,Y,Z,width){
    const dir=new T.Vector3(X-x,Y-y,Z-z)
    const bar=box(g,c,(x+X)/2,(y+Y)/2,(z+Z)/2,width,dir.length(),width)
    bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
  }
  function barge(x,z,angle){
    const v=group(quay,x,-1.7,z);v.rotation.y=angle
    box(v,rust,0,.09,0,11.5,.47,2.72)
    box(v,ink,0,.51,0,11.67,.54,2.92)
    box(v,steel,0,.812,0,11.81,.092,3.02)
    for(const s of [-1,1]){
      box(v,ivory,0,.675,1.463*s,11.45,.053,.029)
      for(let j=-5;j<=5;j+=2)box(v,ink,j,.57,1.514*s,.18,.55,.172)
      for(let j=0;j<2;j++){
        const a=1+j*2.96,b=.667*s
        const layers=(s===1&&j===1)?1:2
        for(let t=0;t<layers;t++){
          const y=1.352+t*1.012,c=[rust,0x4f776e,0x3c596b,ochre][Math.floor(rnd()*4)]
          box(v,c,a,y,b,2.89,.977,1.262)
          for(let k=-5;k<=5;k++)box(v,c,a+k*.236,y+.499,b,.076,.044,1.232)
          box(v,ivory,a+.84,y+.49,b,.34,.018,.93)
          for(let k=-1;k<2;k+=2)box(v,steel,a+1.409*k,y,b,.083,1,1.286)
        }
      }
    }
    box(v,ivory,-3.294,1.4,0,2.52,1.1,2.24)
    box(v,ink,-3.294,2.165,0,2.84,.472,2.48)
    box(v,ivory,-3.294,2.49,0,3.04,.178,2.681)
    for(const s of [-1,1]){
      for(let j=-1;j<=1;j++)box(v,0x82a5a4,-3.3+j*.788,2.165,s*1.246,.64,.285,.019)
      box(v,rust,-4.98,1.82,s*.75,.394,1.94,.48)
      box(v,ink,-4.98,2.794,s*.75,.416,.3,.501)
    }
    box(v,steel,-3.53,3.122,0,.089,1.23,.091)
    box(v,ivory,-3.53,3.43,0,.07,.094,1.13)
    box(v,honey,-3.53,3.76,0,.151,.14,.152)
  }
  function gantry(x,z,angle){
    const g=group(quay,x,0,z);g.rotation.y=angle
    box(g,steel,0,-.94,0,20,1.58,4.46)
    for(let s of [-1,1]){
      box(g,ink,0,-.074,s*1.57,19.78,.18,.249)
      for(const t of [-1,1]){
        const X=4.66*s,Z=t*1.57
        box(g,ink,X,.24,Z,1.627,.56,.546)
        box(g,ochre,X,.69,Z,1.58,.428,.506)
        beam(g,ochre,X,.83,Z,X*.77,7.95,Z,.439)
        beam(g,honey,X,.98,Z,X*.445,7.75,Z,.148)
      }
      beam(g,ochre,4.67*s,1,-1.51,3.62*s,7.7,1.51,.176)
      beam(g,ochre,4.67*s,1,1.51,3.62*s,7.7,-1.51,.176)
      const Z=s*1.57
      box(g,ochre,0,7.89,Z,16.07,.52,.53)
      box(g,honey,0,9.18,Z,16.07,.219,.337)
      for(let k=0;k<16;k++)beam(g,ochre,k-8,k%2?9.11:8.08,Z,k-7,k%2?8.08:9.11,Z,.141)
      for(let k=-8;k<=8;k+=4)box(g,ochre,k,8.49,Z,.172,1.27,.241)
      box(g,ink,-1.92+s*.65,5.65,0,.048,4.18,.048)
    }
    for(let k=-8;k<=8;k+=4)box(g,ochre,k,8,0,.256,.285,3.3)
    box(g,steel,-1.92,7.646,0,2.11,.482,3.11)
    box(g,honey,-1.92,3.629,0,2.56,.33,1.177)
    box(g,ivory,2.615,7.031,0,1.94,1.343,2.3)
    box(g,ink,2.615,7.21,0,1.99,.552,2.35)
    box(g,ivory,6.2,8.88,0,2.631,1.72,2.79)
    box(g,rust,6.2,9.767,0,2.681,.094,2.879)
  }
  for(let s of [-1,1]){
    gantry(s*13.2,-s*33,s===1?0:pi)
    barge(s*11.67,-s*28.56,s===1?0:pi)
    barge(-s*28.93,-s*6.78,s*pi/2)
  }
  // The outer towers share a continuous, stepped sea wall.
  const shore=new T.Mesh(new T.RingGeometry(49.5,121,96),new T.MeshLambertMaterial({color:0x687e88}))
  shore.rotation.x=-pi/2;shore.position.y=-.25;scene.add(shore)
  for(let i=0;i<48;i++){
    const a=i*pi/24,p=group(quay,Math.sin(a)*49,-1.72,Math.cos(a)*49)
    p.rotation.y=a
    box(p,steel,0,.85,0,6.5,1.99,3.36)
    box(p,ink,0,1.19,-1.71,6.49,.57,.2)
    box(p,ivory,0,1.86,-1.75,6.52,.12,.17)
    for(let x of [-2.5,0,2.5]){
      box(p,ink,x,.71,-1.96,.37,2.62,.52)
      box(p,honey,x,2.05,-1.96,.37,.12,.52)
    }
  }
  // Three staggered rings give street views a skyline at any heading.
  for(let layer=0;layer<3;layer++){
    const n=[52,74,83][layer]
    for(let j=0;j<n;j++){
      const theta=(j+rnd()*.42)*2*pi/n,r=[51,71,94][layer]+rnd()*7
      const g=group(city,Math.sin(theta)*r,-1.93,Math.cos(theta)*r)
      g.rotation.y=theta
      const c=[0x657d87,0x536977,0x879392,0x8c989b,0x77848d][j%5]
      const h=3+layer*3+Math.pow(rnd(),2)*(8+layer*12),w=2.84+rnd()*3,d=2.8+rnd()*3
      box(g,c,0,h*.5,0,w,h,d)
      box(g,steel,0,h+.126,0,w+.08,.284,d+.09)
      if(j%3!==0)box(g,c,0,h+.689,0,w*.64,1.19,d*.7)
      if(h>16){
        box(g,steel,w*.276,h+2.24,0,.141,4.48,.141)
        box(g,rust,w*.276,h+4.51,0,.214,.22,.214)
        box(g,0x809298,w*.38,h*.48,-d*.503,.434,h*.95,.22)
      }
      if(layer===0)box(g,0x546570,0,.88,0,7.16,1.8,8.24)
    }
  }
  function bake(root,material,label){
    root.updateMatrixWorld(true)
    const items=[]
    root.traverse(m=>{if(m.isMesh)items.push(m)})
    const out=new T.InstancedMesh(new T.BoxGeometry(),material,items.length)
    items.forEach((m,i)=>{out.setMatrixAt(i,m.matrixWorld);out.setColorAt(i,m.material.color)})
    out.name=label;scene.add(out)
  }
  const walls=new T.MeshLambertMaterial()
  walls.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 facade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      facade=vec3(dot(position.xz,s.xz),position.y*s.y,abs(normal.y)+step(s.y,2.));
    `)
    shader.fragmentShader='varying vec3 facade;\n'+noise+'\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 p=facade.xy*vec2(1.62,1.18);
      float windowMask=step(facade.z,.1)*step(.23,fract(p.x))*step(.54,fract(p.y));
      float lit=smoothstep(.76,.875,hash2d(floor(p)));
      diffuseColor.rgb*=1.-.34*windowMask;
      totalEmissiveRadiance+=vec3(.46,.307,.144)*windowMask*lit;
    `)
  }
  bake(city,walls,'Beyond the breakwater')
  bake(quay,new T.MeshLambertMaterial(),'Gantry cranes and barges')
}
