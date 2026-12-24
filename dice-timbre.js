// Offline mono foley, in seconds. These are decaying material modes, not a
// sequence of notes. A different contact point excites the same tray each time.
// [frequency Hz, amplitude decay time ms, relative response]
const tray = [
  [137,19,.072], [213,19,.121], [293,20,.088], [362,13,.108],
  [463,12,.095], [571,15,.119], [762,8,.12], [917,6,.077],
  [1172,6,.09], [1520,5,.11], [2170,4,.085], [3036,3,.072]
]
const shell = [
  [716,16,.063], [738,14,.049], [1064,18,.078], [1093,15,.051],
  [1424,18,.081], [1676,10,.075], [1947,9,.1], [2134,47,.039], [2072,28,.031], [1604,59,.034], [2847,31,.021],
  [2548,8,.174], [2877,5,.143], [3329,7,.103], [4081,4,.124],
  [4741,3.2,.087], [5210,3,.079], [6325,2,.068]
]

export function synthDice({side=0,beat=0,count=1,sampleRate=48000}={}) {
  const sr=sampleRate
  count=Math.min(8,Math.max(1,count|0))
  const pcm=new Float32Array(Math.floor(sr*.40))
  // Isolated repeatable surface texture. Never sample from the game RNG.
  let seed=(0x5a71bf13 ^ side<<24 ^ beat<<16 ^ count*1709)>>>0
  const noise=()=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return (seed>>>0)/2147483648-1
  }
  const pitch=(side?1.2:1)*[1,.991,.982][beat]
  const hardness=[1,.94,.86][beat]
  const spread=hardness*(.012*Math.min(count-1,5)+.009)
  const time=t=>Math.round(sr*t)

  function strike(t,gain,tune,edge) {
    const start=time(t)
    for(const modes of [tray,shell])for(const [hz,ms,volume] of modes){
      const wood=modes===tray
      const f=hz*(wood?1:tune)*(1+noise()*(wood?.008:.018))
      const tau=ms*.001*(1+.19*noise())*(wood?1:hardness)
      const level=(noise() > .30 ? 1 : -1)*gain*volume*(1+.36*noise())*(wood?1:hardness*edge)
      // A decaying sinusoidal impulse response, integrated recursively.
      const a=2*Math.PI*f/sr, r=Math.exp(-1/(tau*sr))
      const b=2*r*Math.cos(a), c=r*r
      let prev=0,next=level*Math.sin(a)
      const stop=Math.min(pcm.length,start+time(7*tau))
      for(let i=start+1;i<stop;i++){
        pcm[i]+=next
        const last=next
        next=b*next-c*prev;prev=last
      }
    }
    // Tiny surface irregularities under the contact patch produce a short,
    // broadband snap. Roll off both the sub-bass and the brittle top octave.
    const hi=1-Math.exp(-2*Math.PI*5400*hardness/sr)
    const lo=1-Math.exp(-2*Math.PI*980/sr)
    let x=0,y=0,z=0,amp=gain*edge*2.1*hardness
    const decay=Math.exp(-1/(.0026*sr))
    for(let i=start,end=start+time(.022);i<end;i++){
      x+=hi*(noise()-x);y+=hi*(x-y);z+=lo*(y-z)
      pcm[i]+=(y-z)*amp; amp*=decay
    }
  }
  for(let k=0;k<count;k++){
    const t=k===0?0:spread*(k+.42*noise())/(count-1)
    const tune=pitch*(1+.021*noise())
    const gain=k===0?1:.72+.19*noise()
    strike(t,gain,tune,1)
    // A corner brushes the tray, then a much lighter neighboring face lands.
    strike(t+.00375+.0016*noise(),gain*(.43+.093*noise()),tune,1.34)
    strike(t+(.031+.014*noise())*hardness,gain*(.36+.089*noise()),tune,1.36)
    if(k===0)strike(t+.054+.009*noise(),gain*.133,tune,1.03)
  }

  // Short room, non-periodic wall reflections. Only the filtered dry sound
  // feeds the taps; there is no feedback or dependence on a Web Audio graph.
  const room=new Float32Array(pcm.length)
  const damping=1-Math.exp(-2*Math.PI*3620/sr)
  for(let i=1;i<pcm.length;i++)room[i]=room[i-1]+damping*(pcm[i]-room[i-1])
  for(const [delay,gain] of [[.0047,-.14],[.0091,.12],[.0166,.10],[.0238,-.079],
    [.0321,.061],[.0443,-.043],[.058,.031],[.073,-.024],[.092,.013],[.116,-.007]]){
    const d=time(delay)
    for(let i=d;i<pcm.length;i++)pcm[i]+=gain*room[i-d]
  }
  for(let k=0;k<42;k++){
    const age=.009+.003*k+.0011*noise()
    const d=time(age),gain= .119*Math.exp(-age/.047)*noise()
    for(let i=d;i<pcm.length;i++)pcm[i]+=gain*room[i-d]
  }
  // Gentle transient rounding, DC rejection and a bounded peak for mixing
  // both sides. An extra die increases perceived density, not the peak cap.
  let dc=0,peak=0,energy=0,prior=0
  const cut=1-Math.exp(-2*Math.PI*46/sr)
  for(let i=0;i<pcm.length;i++){
    const x=pcm[i]
    dc+=cut*(x-dc)
    const y=x-dc
    pcm[i]=y/Math.sqrt(1+.17*y*y)
    const filtered=(pcm[i]+prior)*.5
    prior=pcm[i]; pcm[i]=filtered
    peak=Math.max(peak,Math.abs(filtered))
    energy+=filtered*filtered
  }
  const target=.026*count**.31*[1,.63,.38][beat]
  const gain=Math.min([.47,.30,.18][beat]/peak,target*Math.sqrt(pcm.length/energy))
  for(let i=0;i<pcm.length;i++)pcm[i]*=gain*Math.min(1,i/(.00009*sr),(pcm.length-1-i)/(.025*sr))
  return pcm
}
