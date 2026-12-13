// States and directions retain the values used by the dispatcher at $DC3D.
// Bits 0-1 are up, left, down, right. The high nibble selects the action.
export type Position={x:number,z:number}
type RandomByte=()=>number
export const spawnDelay=(level:number,coop=false)=>190-level*4-(coop?20:0)
export function chooseTarget(level:number,clock:number,direction:number,random:RandomByte,coop=false){
 const delay=spawnDelay(level,coop)
 if(clock>(delay>>2))return 0xb0|direction
 if(clock>(delay>>3))return 0xd0|direction
 return 0xa0|(random()&3)
}
export function approach(p:Position,goal:Position,table:number[],random:RandomByte){
 const col=1+Math.sign(goal.x-p.x),row=1+Math.sign(goal.z-p.z)
 return table[row*3+col+9*(random()&1)]
}
export function blocked(direction:number,aligned:boolean,random:RandomByte){
 if(random()&3)return 0x88|direction
 return (aligned?0x90:0xa0)|(direction^2)
}
export function advance(state:number,p:Position,player:Position,level:number,clock:number,
 table:number[],random:RandomByte,move:(dx:number,dz:number)=>boolean,coop=false){
 const direction=state&3
 const aligned=Number.isInteger(p.x*2)&&Number.isInteger(p.z*2)
 switch(state&0xf0){
   case 0x80:return state&4?0xa0|direction:state-4
   case 0x90:
     if(random()&1)return 0xa0|((direction+(random()&1?1:-1))&3)
     return chooseTarget(level,clock,direction,random,coop)
   case 0xb0:return approach(p,{x:6.5,z:12.5},table,random)
   case 0xc0:
   case 0xd0:return approach(p,player,table,random)
   case 0xa0:
     if(aligned&&!(random()&15))return chooseTarget(level,clock,direction,random,coop)
     if(!move([0,-1,0,1][direction]/16,[-1,0,1,0][direction]/16))
       return blocked(direction,aligned,random)
     return state
   default:throw Error('Estado de movimiento inválido')
 }
}
