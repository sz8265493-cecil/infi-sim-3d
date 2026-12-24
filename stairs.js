import {widthOf,reach,bodyHeight} from './scale.js'
// Stair frames use the same local axes as harbor.js and engine.rayBox.
// Progress increases uphill along local -Y, from the foot at s=0 to the
// building face at s=L. All lengths are tabletop inches, including the rise.
const L=3.98,W=1.60,FLIGHT=1.14,LANDING=1.16,UPPER=FLIGHT+LANDING,TOP=UPPER+FLIGHT,N=8
const EPS=1e-6
const layout=[
  [2,3,-1], // blue approach to the shipping office
  [4,0,-1], // customs
  [5,3,-1], // west quay
  [7,1,-1], // power plant, east
  [7,2,1],  // power plant, north
  [10,0,-1] // cold store
]
export const stairOffset=(building,side)=>-(layout.find(([i,k])=>building===i&&k===side)?.[2]||0)*(W/2+.08)
const rect=(cx,cy,w,h,rot,height)=>({cx,cy,x:cx-w/2,y:cy-h/2,w,h,rot,cs:Math.cos(rot),sn:Math.sin(rot),height,bottom:0})
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const alt=(s,t)=>s.height*.5*(clamp(t/FLIGHT,0,1)+clamp((t-UPPER)/FLIGHT,0,1))
const at=(s,t,x=0)=>({
 x:s.cx+s.cs*x+s.sn*(L/2-t),y:s.cy-s.sn*x+s.cs*(L/2-t),z:alt(s,t)
})
function along(s,p){
 const x=p.x-s.cx,y=p.y-s.cy
 return {t:L/2-x*s.sn-y*s.cs,x:x*s.cs-y*s.sn}
}
export function planStairs(walls){
 const list=[]
 for(const [i,side,sign] of layout){
   const w=walls.find(v=>v.id==='building-'+i)
   if(!w)continue
   const rot=w.rot+side*Math.PI/2,sn=Math.sin(rot),cs=Math.cos(rot)
   const shift=sign*((side%2?w.h:w.w)/2-W/2-.10)
   const extent=((side%2?w.w:w.h)+L)/2
   const cx=w.cx+cs*shift+sn*extent,cy=w.cy-sn*shift+cs*extent
   const s={...rect(cx,cy,W,L,rot,w.height),kind:'stairs',id:'stairs-'+i+'-'+side,
      building:w.id,name:w.name||'楼顶 '+i,parts:[]}
   const part=(lo,hi,step=false)=>{
     const p=at(s,(lo+hi)/2)
     s.parts.push({...rect(p.x,p.y,W,hi-lo,rot,alt(s,hi)),id:s.id+'-'+s.parts.length,
       kind:'step',stairs:s.id,lo,hi,step})
   }
   for(const t of [0,UPPER]){
     for(let j=0;j<N;j++)part(t+FLIGHT*j/N,t+FLIGHT*(j+1)/N,true)
     part(t+FLIGHT,t?L:UPPER)
   }
   s.foot=at(s,0);s.landing=at(s,FLIGHT+LANDING/2);s.top=at(s,L)
   list.push(s)
 }
 return list
}
export function drawStairs(g,s,{box,group}){
 const navy=0x304754,edge=0x98acac,dark=0x172e3b,amber=0xf4b64c,lit=0x6be5e3
 const frame=group(g,s.cx,0,s.cy);frame.rotation.y=s.rot
 for(const [i,p] of s.parts.entries()){
   const y=L/2-(p.lo+p.hi)/2,h=p.height,d=p.h
   box(frame,dark,0,h/2,y,W-.044,h,d)
   box(frame,p.step?0x718a8f:0x486573,0,h-.034,y,W,.068,d)
   box(frame,i%4===0||!p.step?amber:edge,0,h-.009,y+d/2-.02,W-.06,.026,.041)
   for(const sign of [-1,1]){
     const x=sign*(W/2-.045)
     box(frame,navy,x,h+.039,y,.085,.078,d)
     if(i%2===0||!p.step)box(frame,lit,x,h+.084,y,.049,.013,.091)
     if(i%3===1)box(frame,0x577080,sign*(W/2-.024),h*.45,y,.035,h*.84,.078)
   }
   if(!p.step){
     for(let k=-1;k<=1;k++)box(frame,navy,k*.39,h+.002,y,.019,.009,d*.83)
     for(let k of [-1,1])box(frame,amber,k*.133,h+.012,y,.335,.011,.063,-k*.54)
   }
 }
 // Floor arrows at the foot are flush paint, not additional solids.
 for(const z of [L/2+.21,L/2+.48])for(let k of [-1,1])
   box(frame,amber,k*.177,.021,z,.428,.019,.079,-k*.49)
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0))
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function createSteps(ctx){
 const {R,walls,troops,present}=ctx
 const all=walls.stairs||[]
 // Painted edge strips sit on the treads. The full 1.60″ supports a base.
 const lane=W/2-R
 const parts=all.flatMap(s=>s.parts)
 function locate(p,pad=0){
   for(const s of all){
     if(Math.abs(p.x-s.cx)>4||Math.abs(p.y-s.cy)>4)continue
     const q=along(s,p)
     if(q.t>=-pad-EPS&&q.t<=L+pad+EPS&&Math.abs(q.x)<=lane+EPS)return {...q,s}
   }
   return null
 }
 // true/false decide a footprint in the stair zone. null means ordinary
 // ground/roof collision handling should decide it.
 function support(p,z){
   for(const s of all){
     if(Math.abs(p.x-s.cx)>4||Math.abs(p.y-s.cy)>4)continue
     const {x,t}=along(s,p)
     if(t>=-R-EPS&&t<=L+R+EPS&&Math.abs(x)<=lane+EPS)
       return Math.abs(z-alt(s,t))<EPS
     if(t>=L&&z>=s.height-EPS)continue
     if(Math.max(Math.abs(x)-W/2,0)**2+Math.max(-t,t-L,0)**2<(R-EPS)**2)return false
   }
   return null
 }
 function stepPoint(u,p){
   if(u.wall||![p.x,p.y].every(Number.isFinite))return null
   const here=locate(u,R),there=locate(p,R)
   let q={x:p.x,y:p.y,z:u.z||0}
   if(here&&there?.s!==here.s){
     const {t,x}=along(here.s,p)
     // Slide against the stringer on oblique WASD approaches. Sideways
     // movement can never leave an elevated flight through an open edge.
     if(t>=-R&&t<=L+R){
       if(Math.abs(t-here.t)<EPS||Math.abs(x-here.x)>2*Math.abs(t-here.t))return null
       q=at(here.s,t,clamp(x,-lane,lane))
     }else if(here.t>0&&here.t<L)return null
   }else if(there){
     if(!here){
       const a=along(there.s,u)
       if(a.t>EPS&&a.t<L-EPS)return null
       if(a.t<=0&&u.z||a.t>=L&&Math.abs((u.z||0)-there.s.height)>EPS)return null
     }
     q.z=alt(there.s,there.t)
   }
   // A frame can request up to 0.39". End coarse steps exactly at a change
   // of gradient, so the caller never charges the straight chord across a
   // landing. Fireteam paths are already resampled in much smaller steps.
   const stair=here?.s||there?.s
   if(stair&&horizontal(u,q)>.05){
     const a=along(stair,u),b=along(stair,q)
     if(Math.abs(a.t-b.t)>EPS){
       let fraction=1
       for(const corner of [0,FLIGHT,UPPER,TOP]){
         const f=(corner-a.t)/(b.t-a.t)
         if(f>1e-5&&f<fraction)fraction=f
       }
       if(fraction<1)q=at(stair,a.t+(b.t-a.t)*fraction,a.x+(b.x-a.x)*fraction)
     }
   }
   if(Math.abs(q.z-(u.z||0))>horizontal(u,q)*1.5+EPS)return null
   return q
 }
 function route(u,s,goal,max,flatCan){
   if(u.wall||!Number.isFinite(max)||max<=0||lane<0)return null
   const loc=locate(u,R),a=along(s,u),roof=walls.find(t=>t.id===s.building)
   if(loc&&loc.s!==s)return null
   const up=loc?goal>loc.t:!(u.z>0)
   const way=[]
   const start=-R-.04,finish=L+R+.02
   const add=(t,x=0)=>way.push(at(s,t,x))
   if(!loc){
     if(!up){
       if(Math.abs((u.z||0)-s.height)>EPS||a.t<L||Math.abs(a.x)>roof.w+roof.h)return null
       add(finish)
     }else{
       // Approach the foot from the clear side of either stringer.
       if(a.t>start&&Math.abs(a.x)>lane+EPS){
         const sign=Math.sign(a.x),radius=R+.05
         // Round the lower corner on a circumscribed quarter-circle. A
         // diagonal straight to the foot would cut through the side wall.
         for(let k=0;k<=4;k++){
           const angle=k*Math.PI/8,t=-radius*Math.sin(angle)
           if(t<a.t-EPS)add(t,sign*(W/2+radius*Math.cos(angle)))
         }
       }
       add(start)
     }
   }
   const t0=loc?loc.t:up?start:finish
   if(Math.abs(goal-t0)<.02||(goal>t0)!==up)return null
   const ends=[0,FLIGHT,FLIGHT+LANDING/2,UPPER,TOP,L]
   for(const t of up?ends:ends.slice().reverse())if(up?t>t0+EPS&&t<goal-EPS:t<t0-EPS&&t>goal+EPS)add(t)
   add(goal)
   const path=[]
   let last={x:u.x,y:u.y,z:u.z||0},cost=0
   const occupied=troops.filter(v=>v!==u&&v.id!==u.id&&!v.hidden&&present(v))
   const clashes=(p,stop)=>occupied.some(v=>{
     if(!stop&&(v.side===u.side||!ctx.ready(v)))return false
     if(Math.max(p.z,v.z||0)>=Math.min(p.z+ctx.H,(v.z||0)+(ctx.ready(v)?bodyHeight(v):.119))-.001)return false
     return horizontal(v,p)<reach(u,v)+(v.side!==u.side&&v.camo ? .025 : -EPS)
   })
   let blocked=false
   outer:for(const target of way){
     const base=last,d=distance(base,target)
     if(d<EPS)continue
     const n=Math.max(1,Math.ceil(d/.085))
     for(let i=1;i<=n;i++){
       const k=Math.min(i/n,(max-cost+distance(base,last))/d)
       const p={x:base.x+k*(target.x-base.x),y:base.y+k*(target.y-base.y),z:base.z+k*(target.z-base.z)}
       const step=distance(last,p)
       if(step<EPS)break outer
       if(Math.max(Math.abs(p.x),Math.abs(p.y))>24-R||Math.hypot(p.x,p.y)<R+.64||
          !flatCan(u,p)||ctx.cyber?.blocks?.(u,p)||clashes(p,false)){blocked=true;break outer}
       path.push(p);last=p;cost+=step
       if(cost>=max-EPS)break outer
     }
   }
   if(blocked&&!path.length)return null
   while(path.length&&clashes(path.at(-1),true)){
     const dropped=path.pop()
     cost-=distance(dropped,path.at(-1)||u)
   }
   if(!path.length||cost<.08)return null
   last=path.at(-1)
   const t=along(s,last).t
   if(!loc&&(up?t<.05||last.z<EPS:t>L-.05||last.z>s.height-EPS))return null
   const level=last.z<EPS?'街面':last.z>s.height-EPS?'屋顶':
      t>=FLIGHT-EPS&&t<=UPPER+EPS?'中层平台':'梯段'
   last.stairWay=up?1:-1
   return {kind:'stairs',short:true,up,path,cost,max,reason:(up?'上楼':'下楼')+' · '+s.name+' · '+level,
      surface:s.building,stairs:s.id,level,clipped:distance(last,way.at(-1))>.001}
 }
 function routes(u,max,flatCan){
   if(u.wall)return []
   const result=[],loc=locate(u,R)
   for(const s of all){
     if(loc&&s!==loc.s)continue
     if(!loc&&horizontal(u,u.z?s.top:s.foot)>max+.6)continue
     const ends=loc?[L+R+.02,-R-.04]:[u.z?-R-.04:L+R+.02]
     ends.push(FLIGHT+LANDING/2)
     for(const t of ends){
       const job=route(u,s,t,max,flatCan)
       if(job&&!result.some(j=>distance(j.path.at(-1),job.path.at(-1))<.22))result.push(job)
     }
   }
   return result
 }
 function hit(p){
   for(const s of all){
     const {x,t}=along(s,p)
     if(t>=0&&t<=L&&Math.abs(x)<=W/2)return {s,t}
   }
   return null
 }
 return {all,parts,support,locate,stepPoint,routes,route,hit}
}

// The rules measure the diagonal walking surface through the nosings. Tilt
// the display base gently and lift it against the uphill tread. This is a
// render-only correction; the figure, LoF and movement budget retain their
// original coordinates. Call after resetting both positions each frame.
export function seatBase(base,p,walls,root){
 base.quaternion.identity()
 if(!walls?.stairs?.length||p.wall)return
 const r=widthOf(p),thickness=3/25.4
 for(const s of walls.stairs){
   if(Math.abs(p.x-s.cx)>4||Math.abs(p.y-s.cy)>4)continue
   const {x,t}=along(s,p),h=alt(s,t)
   if(Math.abs(x)>W/2-r+EPS||t<-r||t>L||Math.abs((p.z||0)-h)>.04)continue
   const uphill=alt(s,t+r),downhill=alt(s,t-r)
   if(uphill-downhill<EPS)return
   const angle=.53*Math.atan2(uphill-downhill,2*r)
   const sine=Math.sin(angle/2),cosine=Math.cos(angle)
   base.quaternion.set(s.cs*sine,0,-s.sn*sine,Math.cos(angle/2))
   const projected=r*cosine,slope=Math.tan(angle)
   let lift=0
   for(const v of s.parts){
     const d=Math.max(-projected,v.lo-t)
     if(d>=projected||t+d>v.hi)continue
     const edge=clamp((projected-d)/.15,0,1)
     lift=Math.max(lift,(v.height-h-slope*d)*edge)
   }
   base.position.y+=lift
   if(root)root.position.y+=lift+thickness*(1/cosine-1)
   return
 }
}
