import {widthOf,reach,bodyHeight} from './scale.js'
// A Move over low scenery is one atomic, horizontal expenditure. Keep the
// uncompressed 3D path for visibility, AROs, aiming, and playback. In
// particular there can be several samples at the *same* MOV reading.
import * as E from './rules2d/engine.js'
import * as TR from './rules2d/terrain-rules.js'

const EPS=1e-7
const pt=(a,v,d,z=0)=>({x:a.x+v.x*d,y:a.y+v.y*d,z})
const local=(p,w)=>({x:(p.x-w.cx)*w.cs-(p.y-w.cy)*w.sn,y:(p.x-w.cx)*w.sn+(p.y-w.cy)*w.cs})
const unit=(x,y)=>{const d=Math.hypot(x,y);return d>EPS?{x:x/d,y:y/d}:null}

// Intersect a ray with the exact swept circle against a yawed rectangle.
// Two strips and four corner circles avoid phantom collisions at the corners
// of a padded box. Negative padding gives the full-support stopping interval.
function span(a,v,w,pad){
 const q=local(a,w),dx=v.x*w.cs-v.y*w.sn,dy=v.x*w.sn+v.y*w.cs
 const hw=w.w/2,hh=w.h/2
 function strip(x,y){
   if(x<0||y<0)return null
   let lo=0,hi=Infinity
   for(const [o,d,r] of [[q.x,dx,x],[q.y,dy,y]]){
     if(Math.abs(d)<1e-10){if(Math.abs(o)>r+EPS)return null;continue}
     const m=(-r-o)/d,n=(r-o)/d
     lo=Math.max(lo,Math.min(m,n));hi=Math.min(hi,Math.max(m,n))
     if(hi<lo-EPS)return null
   }
   return {lo,hi}
 }
 if(pad<=0)return strip(hw+pad,hh+pad)
 const broad=strip(hw+pad,hh+pad)
 if(!broad||broad.hi<EPS)return null
 let lo=Infinity,hi=-Infinity
 function add(r){if(r){lo=Math.min(lo,r.lo);hi=Math.max(hi,r.hi)}}
 add(strip(hw+pad,hh));add(strip(hw,hh+pad))
 for(const x of [-hw,hw])for(const y of [-hh,hh]){
   const i=x-q.x,j=y-q.y,t=i*dx+j*dy
   const h2=pad*pad-(i*dy-j*dx)**2
   if(h2>0&&t+Math.sqrt(h2)>0)add({lo:Math.max(0,t-Math.sqrt(h2)),hi:t+Math.sqrt(h2)})
 }
 // A path just touching the face still uses ordinary Move and keeps cover.
 if(hi-lo<=EPS||E.pointRect(pt(a,v,(lo+hi)/2),w)>=pad-EPS)return null
 return {lo,hi,w}
}

function supports(a,v,level,unit,r){
 const {lo,hi,z,tiles}=level
 // The 2D core samples an actual disk against a rectangular support.
 // Transform the disk into each face's axes for a rotated low wall.
 for(const w of tiles){
   if(Math.min(w.w,w.h)<r-EPS)continue
   const n=Math.max(2,Math.ceil((hi-lo)/.025))
   for(let k=0;k<=n;k++){
     const p=local(pt(a,v,lo+(hi-lo)*k/n),w)
     if(Math.abs(p.x)>w.w/2+EPS||Math.abs(p.y)>w.h/2+EPS)continue
     if(E.footprintSupport(unit,{...p,z},[{x:-w.w/2,y:-w.h/2,w:w.w,h:w.h,height:z}]))return true
   }
 }
 return false
}

export function createVaults(ctx,{steps,can,adapter,nearby,budget}){
 const {R,walls,ready}=ctx
 const finance=u=>budget(adapter(u),'move')
 const contacts=(a,v,len)=>walls.filter(w=>Math.abs(w.cx-a.x)<=w.w/2+w.h/2+R+len&&
   Math.abs(w.cy-a.y)<=w.w/2+w.h/2+R+len).map(w=>span(a,v,w,R))
   .filter(q=>q&&q.lo<len-EPS).sort((p,q)=>p.lo-q.lo)
 function occupants(u,path,allies){
   const end=path.at(-1)
   for(const v of nearby(u)){
     const friend=u.side===v.side,h=ready(v)?bodyHeight(v):3/25.4
     const overlap=z=>z<(v.z||0)+h-EPS&&z+ctx.H>(v.z||0)+EPS
     if(friend||!ready(v)){
       if((allies||!friend)&&overlap(end.z)&&E.dist(end,v)<reach(u,v)-EPS)return '落点已有单位占用'
       continue
     }
     for(let i=1;i<path.length;i++){
       const a=path[i-1],b=path[i]
       if(!overlap(a.z)&&!overlap(b.z))continue
       const d=E.segmentDistance(v,a,b)
       if(v.camo&&d<reach(u,v)+.001)return '不能接触敌方迷彩标记'
       if(d<reach(u,v)-EPS||d<=reach(u,v)+EPS&&(b!==end||Math.abs(end.z-(v.z||0))>.001||E.dist(end,v)>reach(u,v)+EPS))
         return '不能越过敌方轮廓，请在接敌处停下'
     }
   }
 }
 // The fireteam planner owns final friendly occupancy across simultaneous
 // routes. The solo controls also ask us to check friendly endpoints.
 function vaultSegment(u,start,end,max=Infinity,allies=false){
   const cost=E.dist(start,end)
   if(!Number.isFinite(cost)||cost<EPS||u.wall||start.wall)return null
   const v=unit(end.x-start.x,end.y-start.y),z0=start.z||0
   const hits=contacts(start,v,cost)
   if(!hits.length)return null
   if(steps.locate(start)&&!hits.some(q=>q.w.height<=ctx.H))return null
   const times=[...new Set([0,cost,...hits.flatMap(q=>[q.lo,Math.min(cost,q.hi)])])].sort((a,b)=>a-b)
   const levels=[]
   for(let i=1;i<times.length;i++){
     const lo=times[i-1],hi=times[i]
     if(hi-lo<=EPS)continue
     const middle=(lo+hi)/2,tiles=hits.filter(q=>q.lo<middle&&q.hi>middle).map(q=>q.w)
     const z=Math.max(0,...tiles.map(w=>w.height)),prev=levels.at(-1)
     if(prev&&prev.z===z){prev.hi=hi;prev.tiles.push(...tiles.filter(w=>w.height===z))}
     else levels.push({z,lo,hi,tiles:tiles.filter(w=>w.height===z)})
   }
   const z1=Math.max(0,...hits.filter(q=>q.hi>cost+EPS&&E.pointRect(end,q.w)<R-EPS).map(q=>q.w.height))
   if(!levels.some(q=>q.z!==z0)&&z1===z0)return null
   if(steps.all.some(w=>{const hit=span(start,v,w,R);return hit&&hit.lo<cost-EPS}))
     return null // let the stair solver measure the incline
   const error=(error,at=end)=>({error,at})
   const actor=adapter(u),H=E.height(actor)
   if(cost>max+EPS)return error('超出本段移动距离，需在本次移动结束前完整落脚')
   if(Math.max(Math.abs(end.x),Math.abs(end.y))>24-R+EPS)return error('底座超出战场')
   if(E.segmentDistance({x:0,y:0},start,end)<.64+R-EPS)return error('中继柱挡住路线')
   if(!can(u,start))return error('翻越前须先完整落脚',start)
   const corner=[{x:start.x,y:start.y,z:z0}]
   function add(p){if(E.dist3(corner.at(-1),p)>EPS)corner.push(p)}
   for(const [i,level] of levels.entries()){
     const {lo,hi,z}=level,from=corner.at(-1).z,to=levels[i+1]?.z??z1
     if(Math.abs(z-from)>H+EPS||Math.abs(to-z)>H+EPS)
       return error('高度差超过轮廓，需攀爬或跳跃',pt(start,v,lo,from))
     if((z-from)*(to-z)>0&&!supports(start,v,level,{...actor,baseRadius:R},R))
       return error('连续升降之间需要至少半个底座的支撑面',pt(start,v,lo,z))
     add(pt(start,v,lo,z));add(pt(start,v,hi,z))
   }
   const landing={x:end.x,y:end.y,z:z1}
   if(!can(u,landing))return error('终点须完整支撑底座，可尝试越到另一侧')
   add(landing)
   const blocked=occupants(u,corner,allies)
   if(blocked)return error(blocked)
   const path=E.samplePath(corner,.049).slice(1).map(({x,y,z})=>({x,y,z,vault:true}))
   if(!path.length)return null
   path[path.length-1]={...landing,vault:true}
   if(ctx.cyber?.blocks&&path.some(p=>ctx.cyber.blocks(u,p)))return error('中继器挡住路线')
   const area=TR.pathError(actor,[corner[0],...path])
   if(area)return error(area)
   const reason=z1>z0?'翻上低台':z1<z0?'翻下低台':'翻越矮障碍'
   return {kind:'vault',short:true,path,cost,max,reason,end:path.at(-1),surface:hits.find(h=>h.w.height===z1)?.w.id||hits[0].w.id}
 }
 function along(u,v,max){
   if(!v||u.wall||max<EPS||steps.locate(u))return []
   const hits=contacts(u,v,max)
   if(!hits.length)return []
   const out=[]
   for(const h of hits){
     if(h.w.height>(u.z||0)+E.height(adapter(u))+EPS)break
     const on=span(u,v,h.w,-R)
     // First try the far side. A wide top is useful if the far side is
     // beyond this MOV or occupied. A narrow railing is never a stop.
     for(const d of [h.hi,on?.lo]){
       if(!d||d<.002||d>max+EPS||out.some(j=>Math.abs(j.cost-d)<.02))continue
       const job=vaultSegment(u,u,pt(u,v,d),max,true)
       if(job?.path)out.push(job)
     }
     if(out.length)break
   }
   return out
 }
 function vaultToward(u,d,max=finance(u)){
   return along(u,unit(d.x,d.y),max)[0]||null
 }
 function vaults(u,max=finance(u)){
   if(u.wall||steps.locate(u))return []
   const options=[]
   function add(v){
     for(const job of along(u,v,max))if(!options.some(o=>E.dist3(o.end,job.end)<.25))options.push(job)
   }
   for(const w of walls){
     if(w.height>(u.z||0)+E.height(adapter(u))+EPS||E.pointRect(u,w)>max+R)continue
     const q=local(u,w)
     const dx=E.clamp(q.x,-w.w/2,w.w/2)-q.x,dy=E.clamp(q.y,-w.h/2,w.h/2)-q.y
     if(Math.hypot(dx,dy)>EPS){
       add(unit(dx*w.cs+dy*w.sn,-dx*w.sn+dy*w.cs))
       if(dx&&dy)add(unit(w.cx-u.x,w.cy-u.y))
     }else if(u.z)for(const k of [-1,1]){
       add({x:k*w.cs,y:-k*w.sn});add({x:k*w.sn,y:k*w.cs})
     }
   }
   return options.sort((a,b)=>a.cost-b.cost)
 }
 return {vaultToward,vaultSegment,vaults}
}
