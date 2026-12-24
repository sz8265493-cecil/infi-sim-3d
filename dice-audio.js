import {synthDice} from './dice-timbre.js'

export const PAN=[-.3,.3]
export const GAIN=.9
const clipKey=({side,beat,count})=>side*100+beat*10+count

// The animation owns time. Queue only the next 45ms in the audio clock so
// that the contacts land between renders, even on a slow frame. A contact
// that has already started is never triggered a second time by a control.
export function diceAudio(button) {
  const Audio=window.AudioContext || window.webkitAudioContext
  let ctx,enabled=!!Audio,scene,position=0,speed=1,paused=false
  const cache=new Map(),heard=new Set(),voices=new Map()
  function show(){
    if(!button)return
    button.textContent=enabled?'音效 开':'音效 关'
    button.setAttribute('aria-pressed',String(enabled))
    button.disabled=!Audio
  }
  function unlock(){
    if(!enabled)return
    try{
      if(!ctx)ctx=new Audio({latencyHint:'interactive'})
      if(ctx.state!=='running')ctx.resume()?.catch(()=>{})
    }catch{
      // No audio device or the browser denied audio. Leave the film usable.
      enabled=false
      show()
    }
  }
  if(Audio){
    window.addEventListener('pointerdown',unlock,{capture:true,passive:true})
    window.addEventListener('keydown',unlock,true)
  }

  function buffer(event){
    const {side,beat,count}=event,key=clipKey(event)
    if(!cache.has(key)){
      const sampleRate=ctx.sampleRate===44100?44100:48000
      const data=synthDice({side,beat,count,sampleRate})
      const clip=ctx.createBuffer(1,data.length,sampleRate)
      clip.getChannelData(0).set(data)
      cache.set(key,clip)
    }
    return cache.get(key)
  }
  function play(event,when){
    const clip=buffer(event),source=ctx.createBufferSource()
    const gain=ctx.createGain(),pan=ctx.createStereoPanner?.()
    source.buffer=clip
    gain.gain.value=GAIN
    source.connect(gain)
    if(pan){
      pan.pan.value=PAN[event.side]
      gain.connect(pan)
      pan.connect(ctx.destination)
    }else gain.connect(ctx.destination)
    voices.set(event,{source,gain,when})
    source.onended=()=>{
      // Cancellation may have queued a replacement for the same event.
      if(voices.get(event)?.source===source){
        voices.delete(event)
        heard.add(event)
      }
      source.disconnect();gain.disconnect();pan?.disconnect()
    }
    source.start(when)
  }
  function cancel(pendingOnly=false){
    if(!voices.size)return
    const now=ctx.currentTime
    for(const [event,{source,gain,when}] of voices){
      if(when<=now){
        heard.add(event)
        if(pendingOnly)continue
        gain.gain.setValueAtTime(GAIN,now)
        gain.gain.linearRampToValueAtTime(0,now+.006)
        source.stop(now+.006)
      }else source.stop()
      voices.delete(event)
    }
  }
  function stop(){
    cancel()
    heard.clear()
    scene=null
    position=0
  }
  function sync(next,t,rate=1,holding=false){
    if(next!==scene){
      stop()
      scene=next
    }else if(holding||t<position-.001)cancel()
    else if(rate!==speed)cancel(true)
    position=t;speed=rate;paused=holding
    if(!scene?.sounds?.length)return
    const ready=enabled && ctx?.state==='running'
    const now=ctx?.currentTime??0
    let warm
    for(const event of scene.sounds){
      if(voices.has(event)||heard.has(event))continue
      const seconds=(event.at-t)/rate
      // Never dump old impacts after a seek, suppressed tab or late unlock.
      if(seconds<-.09 || (!ready && seconds<=0)){
        heard.add(event)
        continue
      }
      if(!ready||paused)continue
      if(seconds<=.045)play(event,now+Math.max(0,seconds))
      else if(seconds<.24&&!warm&&!cache.has(clipKey(event)))warm=event
    }
    // Synthesize at most one upcoming clip per frame outside the deadline.
    if(warm)buffer(warm)
  }

  show()
  if(button)button.onclick=e=>{
    e.stopPropagation()
    enabled=!enabled
    show()
    if(!enabled)cancel()
    else unlock()
  }
  return {sync,stop}
}
