import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,index} from './match.ts'
const empty=()=>Array(169).fill(13)
test('defensa, oleada y modo de exploración',()=>{
 const level=empty()
 const m=new Match(level)
 assert.equal(m.bots.length+m.reserve,20)
 assert.equal(m.walls.size,8)
 assert.equal(m.free(6.5,12.5),false)
 assert.equal(new Match(level,false).walls.size,0)
 assert.deepEqual(level,empty())
})
test('un impacto elimina un cuadrante de ladrillo, pero el acero resiste',()=>{
 const level=empty()
 level[147]=4
 const m=new Match(level)
 m.tick(.05,true);m.tick(.05,false)
 assert.equal(m.walls.size,11)
 assert.equal(level[147],4)
 const k=index(4.5,10)
 m.walls.set(k,9)
 assert.ok(m.hit({x:4.5,z:10}))
 assert.equal(m.walls.get(k),9)
})
test('el último enemigo da la victoria',()=>{
 const m=new Match(empty())
 m.reserve=0
 for(const b of [...m.bots])m.hit({...b,hostile:false})
 assert.equal(m.outcome,'VICTORIA')
})
test('escudo, pérdida de vidas y derrota',()=>{
 const m=new Match(empty())
 const hit=()=>m.hit({...m.player,hostile:true})
 hit();assert.equal(m.lives,3)
 for(let i=0;i<3;i++){m.shield=0;hit()}
 assert.equal(m.outcome,'FIN DE PARTIDA')
 assert.equal(new Match(empty()).lives,3)
})
test('la destrucción de la base termina la partida',()=>{
 const m=new Match(empty())
 m.hit({x:6.5,z:12.5,hostile:true})
 assert.equal(m.outcome,'BASE DESTRUIDA')
})
test('la oleada avanza y termina la partida si nadie defiende',()=>{
 const game=new Match(empty())
 for(let i=0;i<3600&&!game.outcome;i++)game.tick(1/60,false)
 assert.ok(['BASE DESTRUIDA','FIN DE PARTIDA'].includes(game.outcome))
})
