export type Blast={x:number,z:number,age:number,kind:'impact'|'tank'|'base',slot?:number,pointsSprite?:number}

// $DEE2 draws small frames. $DF99 joins four 16x16 sprites for large frames.
export function blastFrame({age,kind,slot,pointsSprite}:Blast){
 if(slot!==undefined){
   if(age>=18)return pointsSprite??0xf1
   return [0xf1,0xf5,0xf9,0xd1,0xe1,0xf9][Math.floor(age/3)]
 }
 if(kind==='impact')return [0xf1,0xf5,0xf9][Math.floor(age/3)]
 if(kind==='base'){
   const phase=Math.floor((38-age)/4)
   return [0,0xf1,0xf5,0xf9,0xd1,0xe1][5-Math.abs(phase-5)]
 }
 return [0xf1,0xf5,0xf9,0xd1,0xe1,0xf9][Math.floor(age/6)]
}
export function large(code:number){return code===0xd1||code===0xe1}
