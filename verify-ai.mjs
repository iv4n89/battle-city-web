import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {approach,blocked,chooseTarget} from './ai.ts'
const table=JSON.parse(readFileSync('public/local.json')).rules.directions
const cases=JSON.parse(readFileSync(0,'utf8'))
for(const row of cases){
 const [kind,a,b,c,d]=row
 const actual=kind==='target'?chooseTarget(a,b,c,()=>d):
   kind==='aim'?approach({x:0,z:0},{x:a,z:b},table,()=>c):blocked(a,b,()=>c)
 assert.equal(actual,row.at(-1),JSON.stringify(row))
}
console.log(cases.length,'decisiones verificadas frente al código 6502')
