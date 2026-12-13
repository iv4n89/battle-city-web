// The two corners of the initial enclosure are single 8×8 bricks.
// They are not selectable in the fourteen-piece construction palette.
export function blankMap(){
 const map=Array<number>(169).fill(13)
 map.splice(148,3,14,1,15)
 map.splice(161,3,0,13,2)
 return map
}

export const padKeys:Record<string,number>={
 ArrowRight:128,ArrowLeft:64,ArrowDown:32,ArrowUp:16,KeyA:1,KeyB:2
}

export class Construction {
 cell=0
 brush=0
 repeated=0
 previous=0
 placed=false
 // $C6D2 repeats after 20 ticks and then every five. $C8D0 clamps
 // each axis separately. Moving while holding A/B paints a continuous line.
 tick(pad:number){
   const edge=pad&~this.previous
   this.previous=pad
   const moving=pad&240
   this.repeated=moving?this.repeated+1:0
   if(moving)this.placed=false
   const repeat=this.repeated===20
   if(repeat)this.repeated=15
   const dir=repeat?moving:edge&240
   if(dir){
     const x=this.cell%13,y=Math.floor(this.cell/13)
     if(dir&128)this.cell+=Number(x<12)
     else if(dir&64)this.cell-=Number(x>0)
     else if(dir&32)this.cell+=13*Number(y<12)
     else if(y>0)this.cell-=13
   }
   if(!moving&&(edge&3)){
     if(this.placed)this.brush=(this.brush+((edge&1)?1:13))%14
     this.placed=true
   }
   return !!(pad&3)
 }
}
