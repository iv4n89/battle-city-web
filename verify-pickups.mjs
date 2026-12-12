import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Match} from './match.ts'
const samples=JSON.parse(readFileSync(0,'utf8'))
const {waves,rules}=JSON.parse(readFileSync('public/local.json','utf8'))
for(const [kind,power,phase,...expected] of samples){
 const m=new Match(Array(169).fill(13),{number:1,wave:waves[0],rules})
 m.spawnNext()
 const [active,appearing]=m.bots
 active.birth=0
 m.shield=0
 m.power=power
 m.frame=phase
 m.pickup={x:5,z:5,kind}
 m.collect(kind)
 assert.deepEqual([m.lives,m.power,Math.round(m.shield*60),m.freeze,m.fort,
   m.bots.includes(active),m.bots.includes(appearing),m.popup?.ticks,m.score],
   expected,JSON.stringify({kind,power,phase}))
}
console.log(samples.length,'combinaciones de objeto, mejora y reloj verificadas')
