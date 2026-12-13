import type {Track} from './sound.ts'

type Voice={note:number,left:number,pending:boolean}
export type Write={id:number,note:number}|null|'hold'

// $EA7E first sends the highest priority pending note on each channel,
// then advances every sequence, including notes that lost arbitration.
export class Channels {
 private voices=new Map<number,Voice>()
 private stopped=new Map<number,Voice>()
 private requests=new Set<number>()
 paused=false
 get active(){
   if(this.paused)return this.voices.has(0)||this.requests.has(0)
   return this.voices.size>0||this.requests.size>0
 }
 play(...ids:number[]){
   for(const id of ids){
     // $0300 is re-enabled one tick before $EB4F replaces the old note.
     const previous=this.stopped.get(id)
     if(previous){this.voices.set(id,previous);this.stopped.delete(id)}
     this.requests.add(id)
   }
 }
 stop(id:number){
   const voice=this.voices.get(id)
   if(voice)this.stopped.set(id,voice)
   this.voices.delete(id)
   this.requests.delete(id)
 }
 tick(tracks:Track[],audible?:(channel:number,id:number,note:number,left:number)=>void){
   const output:Write[]=[null,null,null,null]
   const limit=this.paused?1:tracks.length
   for(let id=0;id<limit;id++){
     const v=this.voices.get(id)
     if(!v)continue
     const channel=tracks[id].channel-1
     if(output[channel]!==null)continue
     audible?.(channel,id,v.note,v.left)
     output[channel]=v.pending?{id,note:v.note}:'hold'
     v.pending=false
   }
   for(let id=0;id<limit;id++){
     const track=tracks[id]
     let v=this.voices.get(id)
     if(this.requests.delete(id)){
       v={note:0,left:0,pending:true}
       this.voices.set(id,v)
     }else{
       if(!v||--v.left)continue
       if(++v.note===track.notes.length){
         if(!track.loop){this.voices.delete(id);continue}
         v.note=track.loopFrom??0
       }
     }
     v.left=track.notes[v.note][0]
     v.pending=true
   }
   return output
 }
}
