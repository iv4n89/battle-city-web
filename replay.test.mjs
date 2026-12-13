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
  patrol:'110f374f2edee5ebb8734733b4ffa2892370e4b02073101263367ced35e6d943',
  fire:'be37fa3aa7c825282be3b2419b569aeac7ff39908a83ee47ea8168d1678831cc',
  idle:'b89ba2a14ed821a3b51cec3dfc2ea1a250126aaf99aa555f7c2ea1805f335093',
  defeat:'9162f01b65080afcf6ee30273771baeb5a8cf6326a330b5b6f86aaaf3eb2fccf',
  turns:'20447bc175b36fc9fa1297a9ef68bcf63a9f554db37ea6d1dcbc7f4b6375fe2e',
  crossing:'9200e08c1395aadc990eb17b1e75d08c0d474d0f3ee2d7bd7583a23ba7709590'
}
const ends={'patrol-1':547,'defeat-1':2657,'crossing-32':1399,'crossing-35':745}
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
      let previous=0
      for(const pad of inputs){
        draws.length=0
        game.steer(pad&128?1:pad&64?-1:0,pad&32?1:pad&16?-1:0)
        game.tick(1/60,!!(pad&~previous&3),pad)
        previous=pad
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
