import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {recordMap} from './record.ts'
const data=JSON.parse(readFileSync('public/local.json'))
for(const [score,cells] of JSON.parse(readFileSync(0,'utf8')))
  assert.deepEqual(recordMap(data.presentation.record,score),cells)
