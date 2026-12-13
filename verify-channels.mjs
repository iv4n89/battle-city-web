import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Channels} from './channels.ts'
const {tracks}=JSON.parse(readFileSync('public/local.json'))
const mixes=JSON.parse(readFileSync(0,'utf8'))
for(const [i,ticks] of mixes.entries()){
 const channels=new Channels()
 for(const [frame,[requests,paused,expected]] of ticks.entries()){
   channels.paused=!!paused
   for(const id of requests){
     if(id<0||(!id&&!paused))channels.stop(Math.abs(id))
     else channels.play(id)
   }
   const output=channels.tick(tracks).map(w=>w&&w!=='hold'?[w.id,...tracks[w.id].notes[w.note].slice(1)]:w)
   assert.deepEqual(output,expected,'mix '+i+' frame '+frame)
 }
}
console.log(mixes.flat().length,'ticks de mezcla verificados en cuatro canales')
