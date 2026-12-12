import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Match} from './match.ts'
const [crossings,overlaps]=JSON.parse(readFileSync(0,'utf8'))
const {waves,rules}=JSON.parse(readFileSync('public/local.json','utf8'))
const setup=()=>new Match(Array(169).fill(13),{number:1,wave:waves[0],rules})
const coord=pixel=>(pixel-16)/16
for(const [before,draws,after] of crossings){
 const m=setup()
 m.player.x=m.player.z=coord(120)
 m.bots=before.map(([slot,x,z,dir])=>({...m.bots[0],slot,x:coord(x),z:coord(z),state:160+dir,code:160,birth:0}))
 let i=0
 m.random=()=>draws[i++]??255
 m.steer(0,0)
 m.tick(1/60,false)
 assert.deepEqual(m.bots.map(b=>[16*b.x+16,16*b.z+16,b.state,b.tread]),after,JSON.stringify({before,draws}))
 assert.equal(i,draws.length+4)
}
for(const [left,right,x,hp1,hp2] of overlaps){
 const m=setup()
 m.bots=[left,right].map((slot,i)=>({...m.bots[0],slot,x:coord(112+16*i),z:coord(120),code:224,hp:4,birth:0}))
 m.hitTank({x:coord(x),z:coord(120),hostile:false})
 assert.deepEqual(m.bots.map(b=>b.hp),[hp1,hp2],JSON.stringify({left,right,x}))
}
console.log(crossings.length,'cruces y',overlaps.length,'impactos entre dos enemigos verificados')
