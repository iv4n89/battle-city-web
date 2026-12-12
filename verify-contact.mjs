import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Match} from './match.ts'
const cases=JSON.parse(readFileSync(0,'utf8'))
const {waves,rules}=JSON.parse(readFileSync('public/local.json','utf8'))
const m=new Match(Array(169).fill(13),{number:1,wave:waves[0],rules})
for(const [x,z,bx,bz,dx,dz,px,pz] of cases){
 Object.assign(m.player,{x:(x-16)/16,z:(z-16)/16})
 Object.assign(m.bots[0],{x:(bx-16)/16,z:(bz-16)/16,birth:0})
 m.markTanks()
 m.move(m.player,dx/16,dz/16)
 assert.deepEqual([16*m.player.x+16,16*m.player.z+16],[px,pz],JSON.stringify({x,z,bx,bz,dx,dz}))
}
console.log(cases.length,'contactos entre tanques verificados')
