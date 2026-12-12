import {Match,tankHit} from './match.ts'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [hits,paths,recovery]=JSON.parse(readFileSync(0,'utf8'))
const {rules,waves}=JSON.parse(readFileSync('public/local.json','utf8'))
function setup(){
 const m=new Match(Array(169).fill(13),{number:1,rules,wave:waves[0]})
 m.freeze=400
 m.reserve=0
 m.bots=[]
 return m
}
for(const [x,z,hit] of hits)assert.equal(tankHit({x:0,z:0},{x:x/16,z:z/16}),hit)
let m
for(const [code,direction,t,x,z] of paths){
 if(!t){
   m=setup()
   m.power=code>>5
   m.player={x:6.5,z:6.5,yaw:direction*Math.PI/2}
   if(code>=128){m.fire({...m.player,code},true);m.player.x=1}
 }
 m.tick(1/60,!t&&code<128)
 const shot=m.shots[0]
 assert.deepEqual([Math.round(shot.x*16)+16,Math.round(shot.z*16)+16],[x,z])
}
for(const [phase,trace] of recovery.entries()){
 const m=setup()
 m.frame=phase
 m.shield=0
 m.hit({...m.player,hostile:true})
 for(const state of trace){
   m.tick(1/60,false)
   assert.deepEqual([!!m.star,m.active,m.shield>0],state,`fase ${phase}, fotograma ${m.frame}`)
 }
}
console.log(hits.length,'impactos,',paths.length,'posiciones y',recovery.flat().length,'fotogramas de reaparición y escudo verificados')
