// $CCD4, single player. Count waits for video sync from entry into the routine.
// Audio flags are set one tick before the tile update reaches the screen.
export function tallyAt(kills:number[],frame:number){
 let next=37,sounds=0
 const rows=kills.map((amount,i)=>{
   const count=(start:number)=>Math.max(0,Math.min(amount,1+Math.floor((frame-start)/9)))
   sounds+=count(next-1)
   const visible=frame>=next?count(next):null
   // The loop also visits an empty row once. The last wait before TOTAL
   // is 30 ticks instead of the 20 plus two setup ticks between classes.
   next+=9*amount+(i===3?38:30)
   return visible
 })
 return {rows,sounds,total:frame>=next?sounds:null,end:next+134}
}
