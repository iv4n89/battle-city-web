// $D44D. The first addition leaves a carry for the indexed zero-page read.
// INC $10 happens before that read, including when X itself equals $10.
export class CartridgeRandom {
 value:number
 cursor:number
 constructor(seed=0){
   this.value=seed&255
   this.cursor=(seed>>8)&255
 }
 next(clock:number,read:(address:number)=>number){
   const sum=((7*this.value)&255)+(clock&255)
   this.cursor=(this.cursor+1)&255
   const sample=this.cursor===15?this.value:this.cursor===16?this.cursor:read(this.cursor)
   this.value=(sum+(sum>>8)+sample)&255
   return this.value
 }
}
