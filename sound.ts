import {Channels} from './channels.ts'
export type Track={channel:number,notes:number[][],loop:boolean,loopFrom?:number}
const rate=48000,clock=1789773
const lengths=[10,254,20,2,40,4,80,6,160,8,60,10,14,12,26,14,12,16,24,18,48,20,96,22,192,24,72,26,16,28,32,30]
const noisePeriods=[4,8,16,32,64,96,128,160,202,254,380,508,762,1016,2034,4068]

// Render the extracted note events once per sound, independent of display FPS.
export function synthesize({channel,notes}:Track){
 const pcm=new Float32Array(notes.reduce((n,note)=>n+note[0],0)*800)
 let start=0,shift=1,previous=0,filtered=0
 for(const [ticks,control,sweep,low,high] of notes){
   const triangle=channel===3,noise=channel===4
   const halt=control&(triangle?128:32)
   const length=halt?Infinity:lengths[high>>3]*400
   const linear=triangle&&!halt?(control&127)*200:Infinity
   const samples=Math.min(length,linear,ticks*800)
   const duty=[.125,.25,.5,.75][control>>6]
   let timer=((high&7)<<8)|low,phase=0
   const volume=control&15
   for(let i=0;i<ticks*800;i++){
     if(!triangle&&!noise&&(sweep&128)&&(sweep&7)&&i&&i%(400*(1+((sweep>>4)&7)))===0){
       const delta=timer>>(sweep&7)
       timer+=sweep&8?-delta-Number(channel===1):delta
     }
     let sample=0
     if(i<samples&&(noise||timer>=2&&timer<=2047)){
       const envelope=Math.floor(i/(200*(volume+1)))
       const amplitude=control&16?volume:halt?15-(envelope%16):Math.max(0,15-envelope)
       if(noise){
         phase+=clock/(noisePeriods[low&15]*rate)
         while(phase>=1){
           const bit=(shift^(shift>>(low&128?6:1)))&1
           shift=(shift>>1)|(bit<<14);phase--
         }
         sample=(shift&1?1:-1)*amplitude/15
       }else{
         phase=(phase+clock/((triangle?32:16)*(timer+1)*rate))%1
         sample=triangle?1-4*Math.abs(.5-phase):(phase<duty?1:-1)*amplitude/15
       }
     }
     filtered=.994*filtered+sample-previous
     previous=sample
     pcm[start+i]=filtered*(triangle?.13:.09)
   }
   start+=ticks*800
 }
 return pcm
}

export class Sound {
 tracks:Track[]=[]
 muted=false
 private ctx?:AudioContext
 private buffers=new Map<number,{audio:AudioBuffer,starts:number[],length:number}>()
 private sources=new Map<number,{node:AudioBufferSourceNode,id:number,origin:number}>()
 private driver=new Channels()
 private engine=0
 private timer?:number
 private epoch=0
 private frame=0
 private scheduled=new Set<AudioBufferSourceNode>()
 unlock(){
   if(this.muted||!window.AudioContext)return
   try{
     this.ctx??=new window.AudioContext()
     if(this.ctx.state!=='running')void this.ctx.resume().catch(()=>{})
   }catch{this.muted=true}
 }
 clear(){
   if(this.timer!==undefined)window.clearInterval(this.timer)
   this.timer=undefined
   for(const node of this.scheduled)node.stop()
   this.scheduled.clear()
   this.sources.clear()
   this.driver=new Channels()
   this.engine=0
 }
 pause(value:boolean){
   if(this.ctx&&this.timer!==undefined)this.pump(this.ctx)
   this.driver.paused=value
   if(value)this.play(0)
   else{
     this.driver.stop(0)
     this.play()
   }
 }
 toggle(){
   this.muted=!this.muted
   if(this.muted)this.clear()
   else{this.unlock();this.play(0)}
 }
 private prepare(ctx:AudioContext,id:number){
   if(this.buffers.has(id))return
   const track=this.tracks[id],samples=synthesize(track)
   const audio=ctx.createBuffer(1,samples.length,rate)
   audio.getChannelData(0).set(samples)
   let length=0
   const starts=track.notes.map(([ticks])=>{
     const start=length
     length+=ticks
     return start
   })
   this.buffers.set(id,{audio,starts,length})
 }
 play(...ids:number[]){
   const ctx=this.ctx
   if(!ctx||this.muted)return
   const valid=ids.filter(id=>this.tracks[id])
   // Finish synthesis before choosing one start time for all music voices.
   for(const id of valid)this.prepare(ctx,id)
   if(this.timer!==undefined)this.pump(ctx,0)
   this.driver.play(...valid)
   if(this.timer===undefined){
     this.epoch=ctx.currentTime
     this.frame=0
     this.timer=window.setInterval(()=>this.pump(ctx),12)
   }
   // Arm even single-tick effects before returning to rendering, without
   // building up unbounded latency when several requests arrive together.
   this.pump(ctx,2,true)
 }
 // Web Audio plays complete tracks. The 60 Hz driver only needs to change
 // a source on a restart, priority change, pause or discontinuity.
 private route(ctx:AudioContext,channel:number,id:number,note:number,left:number){
   const track=this.tracks[id],buffer=this.buffers.get(id)!
   const offset=buffer.starts[note]+track.notes[note][0]-left
   const loopStart=buffer.starts[track.loopFrom??0]
   const current=this.sources.get(channel)
   if(current?.id===id){
     let position=this.frame-current.origin
     if(track.loop&&position>=buffer.length)
       position=loopStart+(position-loopStart)%(buffer.length-loopStart)
     if(position===offset)return
   }
   const time=this.epoch+this.frame/60
   current?.node.stop(time)
   const node=ctx.createBufferSource()
   node.buffer=buffer.audio
   if(track.loop){
     node.loop=true
     node.loopStart=loopStart/60
     const gain=ctx.createGain()
     gain.gain.value=.29
     node.connect(gain).connect(ctx.destination)
   }else node.connect(ctx.destination)
   node.onended=()=>{
     this.scheduled.delete(node)
     if(this.sources.get(channel)?.node===node)this.sources.delete(channel)
   }
   this.sources.set(channel,{node,id,origin:this.frame-offset})
   this.scheduled.add(node)
   node.start(time,offset/60)
 }
 private pump(ctx:AudioContext,lookahead=2,starting=false){
   const now=(ctx.currentTime-this.epoch)*60
   const until=starting?Math.min(now+4,Math.max(now,this.frame)+2):now+lookahead
   // Advance missed ticks without replaying them late. Keep the original
   // audio epoch even when drawing a frame takes longer than the lookahead.
   while(this.frame<until){
     const audible=this.frame>=Math.floor(now)
     const writes=this.driver.tick(this.tracks,audible?
       (channel,id,note,left)=>this.route(ctx,channel,id,note,left):undefined)
     if(audible){
       for(const [channel,source] of this.sources){
         if(writes[channel]!==null)continue
         source.node.stop(this.epoch+this.frame/60)
         this.sources.delete(channel)
       }
     }
     this.frame++
     if(!this.driver.active&&!this.sources.size){
       window.clearInterval(this.timer)
       this.timer=undefined
       return
     }
   }
 }
 motor(moving:boolean){
   if(!this.ctx||this.muted)return
   const id=moving?17:18
   if(this.engine===id)return
   // $DB0B keeps the idle loop advancing underneath the moving loop.
   if(!this.engine)this.play(18)
   if(moving)this.play(17)
   else{this.pump(this.ctx);this.driver.stop(17)}
   this.engine=id
 }
}
