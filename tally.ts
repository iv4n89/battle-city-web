// $CCD4, both counters advance in parallel. Count waits for video sync from entry into the routine.
// Audio flags are set one tick before the tile update reaches the screen.
export function tallyAt(kills:number[],frame:number,second?:number[]){
 let next=second?39:37,sounds=0
 const other:(number|null)[]=[]
 const rows=kills.map((first,i)=>{
   const amount=Math.max(first,second?.[i]??0)
   const count=(start:number)=>Math.max(0,Math.min(amount,1+Math.floor((frame-start)/9)))
   sounds+=count(next-1)
   const visible=frame>=next?Math.min(first,count(next)):null
   if(second)other.push(frame>=next?Math.min(second[i],count(next)):null)
   // The loop also visits an empty row once. The last wait before TOTAL
   // is 30 ticks instead of the 20 plus two setup ticks between classes.
   next+=9*amount+(i===3?38:30)
   return visible
 })
 const total=(counts:number[])=>frame>=next?counts.reduce((a,b)=>a+b,0):null
 return {rows,other,sounds,total:total(kills),total2:second?total(second):null,bonusAt:next+14,end:next+134}
}
