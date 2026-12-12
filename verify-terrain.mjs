import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Match,index} from './match.ts'
const samples=JSON.parse(readFileSync(0,'utf8'))
const {waves,rules}=JSON.parse(readFileSync('public/local.json','utf8'))
const m=new Match(Array(169).fill(13),{number:1,wave:waves[0],rules})
function set(k,v){
 if(v)m.walls.set(k,v===18?10:v===16?9:4)
 if(v&&v<16)m.damage.set(k,v)
}
function get(k){
 const tile=m.walls.get(k)
 return tile===10?18:tile===9?16:m.damage.get(k)??0
}
for(const [dir,depth,power,left,right,...expected] of samples){
 m.walls.clear()
 m.damage.clear()
 m.power=power
 const x=6.5+(dir%2?depth/16:0),z=6.5+(dir%2?0:depth/16)
 const k=index(x,z),other=k-(dir%2?26:1)
 set(k,right)
 set(other,left)
 const sounds=new Set()
 m.sound=id=>sounds.add(id)
 const hit=m.hitTerrain({x,z,dx:[0,-1,0,1][dir],dz:[-1,0,1,0][dir],hostile:false})
 assert.deepEqual([get(other),get(k),hit,sounds.has(12),sounds.has(13)],expected,
   JSON.stringify({dir,depth,power,left,right}))
}
console.log(samples.length,'contactos con terreno verificados')
