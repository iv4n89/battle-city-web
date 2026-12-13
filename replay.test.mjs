import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {Match} from './match.ts'

const {levels,waves,rules}=JSON.parse(readFileSync(new URL('./game.json',import.meta.url)))
const repeat=(n,mask=0)=>Array(n).fill(mask)
const varied=[1,17,24,28,32,35]
const sweep=Array.from({length:35},(_,i)=>i+1)
const route=[...repeat(53,16),...repeat(33,64),...repeat(47,16),...repeat(94,128),
  ...repeat(63,32),...repeat(61,64),...repeat(45)]
const turns=[...repeat(43,16),...repeat(9),...repeat(25,128),...repeat(17),
  ...repeat(35,64),...repeat(21,32),...repeat(35)]
const scenarios={
  patrol:[[1],[...repeat(40),...repeat(120,16),...repeat(80),...repeat(120,32),...repeat(140),
    ...repeat(8,128),...repeat(160).map((_,i)=>Number(i%16===0))]],
  fire:[sweep,[...repeat(40),...repeat(760).map((_,i)=>16+Number(i%24===0))]],
  idle:[[35],repeat(1000)],
  defeat:[[1],repeat(9000)],
  turns:[varied,[...repeat(40),...repeat(4,turns).flat()]],
  crossing:[varied,[...repeat(40),...repeat(4,route).flat().map((pad,i)=>pad|Number(i%19===0))]]
}

// SHA-256 of $D466 results captured by replay.py, in ascending stage order.
// Prefix each frame with the number of draws, including frames with zero draws.
const reference={
  patrol:'0d52adfbe9ce4ab43060b7b76bcc6c28e9d2e2add740f0359771046779bb908b',
  fire:'12c39f69545e9f5cd1c26676d8835bed8ec7cac813aeb809cf5cf73dcbd12835',
  idle:'60c74a1d57f3e3b917b170bca5a8a2f7f32a408861ce0693ccbd7b5e78d8e1d7',
  defeat:'28b0d49aab2bcf3d9a5463f5b27b6faf6d0136f61bbf52d06f5df08f588abd63',
  turns:'2b30f2f68ef4db77536e65f51995816a62d5f49e5df863fcaa8b145fb1b404aa',
  crossing:'d62186fa55f9036879e156574516bde343c4f810051593c6a89a9f1791310935'
}
const ends={'patrol-1':547,'defeat-1':2357,'crossing-17':611,'crossing-28':1505,'crossing-32':649,'crossing-35':745}
for(const [name,[stages,inputs]] of Object.entries(scenarios)){
  test('secuencia aleatoria de la NES · '+name,()=>{
    const hash=createHash('sha256')
    for(const number of stages){
      const game=new Match(levels[number-1],{number,rules,wave:waves[number-1]})
      game.beginStage()
      const next=game.random
      const draws=[]
      game.random=()=>{
        const value=next()
        draws.push(value)
        return value
      }
      for(const pad of inputs){
        draws.length=0
        game.classicTick(pad)
        hash.update(Uint8Array.of(draws.length,...draws))
        if(game.outcome)break
      }
      const end=ends[name+'-'+number]
      assert.equal(game.frame,end??inputs.length)
      assert.equal(game.outcome,end?(name==='defeat'?'FIN DE PARTIDA':'BASE DESTRUIDA'):'')
    }
    assert.equal(hash.digest('hex'),reference[name])
  })
}

test('las dos vistas coinciden al avanzar y disparar en los 35 mapas',async()=>{
 const {drivePad}=await import('./aim.ts')
 for(const number of sweep){
   const make=()=>new Match(levels[number-1],{number,rules,wave:waves[number-1]})
   const top=make(),fps=make()
   top.beginStage();fps.beginStage()
   fps.viewYaw=Math.PI/8
   for(const pad of scenarios.fire[1]){
     top.classicTick(pad)
     fps.classicTick(drivePad(0,pad&16?-1:0,fps.viewYaw)|(pad&1),true)
     assert.deepEqual(fps.player,top.player)
     assert.deepEqual(fps.shots,top.shots)
     assert.deepEqual(fps.bots,top.bots)
     assert.deepEqual(fps.damage,top.damage)
     assert.equal(fps.score,top.score)
     assert.equal(fps.outcome,top.outcome)
   }
 }
})
