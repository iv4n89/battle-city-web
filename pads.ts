// A 3D command uses bit 2 to identify relative input. Horizontal bits
// are one-shot turns. Vertical and fire bits remain held until released.
export const relative=4
export function driveCommand(turn:number,z:number,buttons:number){
 return relative|(turn<0?64:turn>0?128:0)|(z<0?16:z>0?32:0)|(buttons&3)
}

// Reliable, ordered data channel. Only the host chooses the input pair for
// each tick. The guest consumes the same pairs, including idle frames.
export class Pads {
 readonly host:boolean
 private remote=0
 private pressed=0
 private turns:number[]=[]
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
     if(value&relative){
       if(value&192&&this.turns.length<2)this.turns.push(value&192)
       value&=~192
     }
     this.remote=value
   }else this.frames.push(value)
 }
 get backlog(){return this.frames.length}
 resetInput(){this.turns.length=0;this.last=-1;this.pressed=this.remote=0}
 step(local:number){
   if(this.host){
     const pair=local|((this.remote|this.pressed|(this.turns.shift()??0))<<8)
     this.pressed=0
     this.send(pair)
     return pair
   }
   if(this.last!==local){
     this.send(local)
     this.last=local&relative?local&~192:local
   }
   return this.frames.shift()
 }
}
