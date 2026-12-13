import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {campaign} from './campaign.ts'
import {Match} from './match.ts'
import {blastFrame} from './effects.ts'

const [stages,awards,deaths,endings]=JSON.parse(readFileSync(0,'utf8'))
const {waves,rules}=JSON.parse(readFileSync('public/local.json','utf8'))
for(const [i,[map,difficulty,next,wave]] of stages.entries()){
 assert.deepEqual(campaign(i+1),{map,difficulty,next})
 assert.deepEqual(waves[difficulty-1],wave)
}
const setup=()=>new Match(Array(169).fill(13),{number:1,wave:[128],rules})
const game=setup()
for(const [points,lives] of awards){
 game.award(points-game.score)
 assert.equal(game.lives,lives)
}
for(const [code,slot,trace] of deaths){
 const m=setup()
 const b=m.bots[0]
 Object.assign(b,{code,slot,birth:0})
 m.hit({...b,hostile:false})
 for(const value of trace){
   m.tick(1/60,false)
   const effect=m.sparks[0]
   assert.equal(effect&&effect.age>=18?blastFrame(effect):!!effect,value)
   assert.equal(m.outcome==='VICTORIA',!value)
 }
}
console.log(stages.length,'fases,',awards.length,'puntuaciones y',deaths.flatMap(d=>d[2]).length,'fotogramas de baja verificados')

for(const [mode,ticks,lives,base,power,score] of endings){
 const m=setup()
 m.walls.clear()
 m.bots=[]
 m.reserve=0
 m.shield=0
 m.power=1
 m.outcome='VICTORIA'
 if(mode==='star')m.pickup={...m.player,kind:3}
 if(mode==='base'||mode==='player'){
   m.shots.push({x:mode==='base'?6.5:4.5,z:10.5,dx:0,dz:1,speed:7.5,hostile:true,slot:2})
 }
 assert.equal(m.beginEnding(),ticks)
 for(let i=0;i<ticks;i++)m.endingTick()
 assert.deepEqual([m.lives,m.outcome==='VICTORIA',m.power,m.score],[lives,base,power,score],mode)
}
console.log(endings.length,'finales de fase verificados contra $C223')
