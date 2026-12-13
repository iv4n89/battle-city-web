// Reliable, ordered data channel. Only the host chooses the input pair for
// each tick. The guest consumes the same pairs, including idle frames.
export class Pads {
 readonly host:boolean
 private remote=0
 private pressed=0
 private last=-1
 private frames:number[]=[]
 constructor(host:boolean,send:(value:number)=>void){
   this.host=host
   this.send=send
 }
 private send:(value:number)=>void
 receive(value:number){
   if(!Number.isInteger(value)||value<0||value>(this.host?255:65535))return
   if(this.host){
     this.pressed|=value&~this.remote&3
     this.remote=value
   }else this.frames.push(value)
 }
 get backlog(){return this.frames.length}
 resetInput(){this.last=-1;this.pressed=this.remote=0}
 step(local:number){
   if(this.host){
     const pair=local|((this.remote|this.pressed)<<8)
     this.pressed=0
     this.send(pair)
     return pair
   }
   if(this.last!==local){this.send(local);this.last=local}
   return this.frames.shift()
 }
}
