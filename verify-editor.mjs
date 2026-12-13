import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Construction,blankMap} from './construction.ts'
import {dx,dz} from './aim.ts'

const rom=readFileSync(process.argv[2])
const [initial,ticks,directions]=JSON.parse(readFileSync(0,'utf8'))
const tile=id=>Array.from(rom.subarray(0x1adb+id*4,0x1adf+id*4))
const map=blankMap()
const cells=map.map((id,i)=>i===162?[200,202,201,203]:id===14?[0,0,0,15]:id===15?[0,0,15,0]:tile(id))
assert.deepEqual(initial,Array.from({length:676},(_,i)=>{
 const x=i%26,y=Math.floor(i/26)
 return cells[(y>>1)*13+(x>>1)][(x&1)+2*(y&1)]
}))
const cursor=new Construction()
for(const [index,[pad,x,y,brush,painted,sprites]] of ticks.entries()){
 const draw=cursor.tick(pad)
 assert.deepEqual([24+16*(cursor.cell%13),24+16*Math.floor(cursor.cell/13),cursor.brush],[x,y,brush],String(index))
 assert.deepEqual(draw?tile(cursor.brush):[],painted,String(index))
 assert.deepEqual((index+1)&16?[y-8,0,0,x-8,y-8,2,0,x]:[],sprites,String(index))
}
assert.deepEqual(dx.map((v,i)=>[v,dz[i]]),directions)
console.log(ticks.length,'fotogramas de CONSTRUCTION y cuatro direcciones verificados')
