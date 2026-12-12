import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {extract} from './extract.mjs'
test('rechaza archivos incompatibles',()=>assert.throws(()=>extract(Buffer.alloc(24592)),/japonesa/))
test('decodifica la ROM local',{skip:!process.env.ROM},()=>{
  const {levels,tiles}=extract(readFileSync(process.env.ROM))
  assert.equal(levels.length,35)
  assert.ok(levels.every(m=>m.length===169 && m.every(t=>t>=0 && t<=13)))
  assert.equal(levels.flat().filter(x=>x===13).length,2912)
  assert.equal(levels[0][45],9)
  assert.ok(tiles[13].every(x=>!x))
  assert.deepEqual(tiles[4].slice(0,8),[2,2,2,2,3,2,2,2])
})
