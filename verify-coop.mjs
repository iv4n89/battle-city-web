import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Match} from './match.ts'
import {tallyAt} from './tally.ts'

const [spawns,contacts,tallies,lastSlot,delays]=JSON.parse(readFileSync(0,'utf8'))
const {rules,waves,levels}=JSON.parse(readFileSync('public/local.json'))
const make=()=>new Match(levels[0],{number:1,wave:waves[0],rules,coop:true})
const game=make()
assert.equal(game.bots[0].slot,lastSlot)
assert.deepEqual(levels.slice(0,35).map((level,i)=>new Match(level,{number:i+1,wave:waves[i],rules,coop:true}).cooldown),delays)
assert.deepEqual([game,game.second].map(p=>[p.player.x*16+16,p.player.z*16+16]),spawns)
for(const [target,shield,dx,stun,shot] of contacts){
 const g=make(),players=[g,g.second],p=players[target]
 p.shield=shield
 p.player.x=p.player.z=6.5
 const hit=g.hitTank({x:6.5+dx/16,z:6.5,owner:players[1-target].player,hostile:false})
 assert.deepEqual([p.stun,hit?(g.absorbed?0:51):64],[stun,shot])
}
for(const [a,b,lives,base,end,sounds,bonus,scores] of tallies){
 const g=make()
 g.kills=a;g.second.kills=b;g.lives=lives
 g.outcome=base?'VICTORIA':'BASE DESTRUIDA'
 const events=[]
 let previous=0
 for(let t=0;t<=end;t++){
   const result=tallyAt(a,t,b)
   if(result.sounds>previous)events.push(t)
   previous=result.sounds
   if(t===result.bonusAt)g.finishTally()
   if(t===end)assert.deepEqual([result.end,events,g.bonusWinner?result.bonusAt:null,g.score,g.second.score],
     [end,sounds,bonus,...scores])
 }
}
console.log('2 apariciones,',contacts.length,'impactos entre compañeros y',tallies.length,'recuentos verificados')
