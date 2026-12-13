import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {tallyAt} from './tally.ts'

const cases=JSON.parse(readFileSync(0,'utf8'))
for(const [kills,sounds,writes,end] of cases){
 const events=[]
 let previous=tallyAt(kills,0)
 assert.equal(previous.end,end)
 for(let t=1;t<=end;t++){
   const current=tallyAt(kills,t)
   if(current.sounds!==previous.sounds)events.push(t)
   for(const [time,y,n] of writes){
     if(t===time)assert.equal(y===23?current.total:current.rows[(y-12)/3],n)
   }
   previous=current
 }
 assert.equal(writes.length,5+sounds.length)
 assert.deepEqual(events,sounds)
 assert.equal(previous.total,sounds.length)
}
console.log(cases.length,'recuentos con sus tiempos, cifras y avisos sonoros verificados')
