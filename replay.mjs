import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {extract} from './extract.mjs'
import {Match} from './match.ts'

const {stage,frames,outcome}=JSON.parse(readFileSync(0,'utf8'))
const {levels,waves,rules}=extract(readFileSync(process.argv[2]))
const game=new Match(levels[stage-1],{number:stage,wave:waves[stage-1],rules})
game.beginStage()
const pos=p=>[Math.round(16*p.x)+16,Math.round(16*p.z)+16]
function snapshot(){
 const g=game
 return {
   player:[...pos(g.player),g.active?Math.round(g.player.yaw*2/Math.PI)&3:-1],
   slide:g.slide,tread:g.active?g.tread:null,
   lives:g.lives,shield:g.shield>0,power:g.power,score:g.score,reserve:g.reserve,
   enemies:g.bots.map(b=>[b.slot,...pos(b),b.birth?-1:b.state]).sort((a,b)=>a[0]-b[0]),
   shots:g.shots.map(s=>[Number(s.hostile),...pos(s)]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]),
   walls:[...g.walls].map(([k,v])=>[k,v===4?g.damage.get(k)??15:v===9?16:18]).sort((a,b)=>a[0]-b[0]),
   base:g.outcome!=='BASE DESTRUIDA',item:g.pickup?[...pos(g.pickup),g.pickup.kind]:null
 }
}
const native=!process.argv.includes('--assisted')
const next=game.random
let previous=0,draws=0
const first=new Map()
for(const [i,[pad,bytes,expected]] of frames.entries()){
 let used=0
 // The normal path reads the same state as the browser. Diagnostic
 // mode substitutes only the RAM operand to isolate unrelated differences.
 game.random=()=>{
   const sample=bytes[used++]
   const value=native?next():game.rng.next((i+1)>>6,()=>sample?.[1]??0)
   if(sample){
     draws++
     if((game.rng.cursor!==sample[0]||value!==sample[2])&&!first.has('rng'))
       first.set('rng',{frame:i+1,key:'rng',rom:[sample[0],sample[2]],port:[game.rng.cursor,value]})
   }
   return value
 }
 game.steer(pad&128?1:pad&64?-1:0,pad&32?1:pad&16?-1:0)
 game.tick(1/60,!!(pad&~previous&3),pad)
 previous=pad
 const actual=snapshot()
 actual.random=used
 expected.random=bytes.length
 for(const key of Object.keys(expected)){
   let a=actual[key],b=expected[key]
   if(first.has(key)||isDeepStrictEqual(a,b))continue
   if(key==='walls'){
     const idx=b.findIndex((v,j)=>!isDeepStrictEqual(a[j],v))
     a=a[idx<0?b.length:idx];b=b[idx]
   }
   first.set(key,{frame:i+1,key,rom:b,port:a})
 }
 if(game.outcome&&i+1<frames.length){
   first.set('end',{frame:i+1,key:'end',port:game.outcome})
   break
 }
}
if(!first.has('end')&&outcome!==game.outcome)
 first.set('end',{frame:frames.length,key:'end',rom:outcome,port:game.outcome})
console.log(native?'Sin inyección de RAM':'Con operandos de referencia','· Fase',stage,'·',frames.length,'fotogramas de referencia ·',game.outcome||'fin de entrada')
if(first.size){
 console.error('Primera diferencia por campo',JSON.stringify([...first.values()]))
 process.exitCode=1
}else console.log('Coincidencia de todos los campos comparados y',draws,'extracciones aleatorias')
