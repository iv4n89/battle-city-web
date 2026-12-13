import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sidebar,overlay} from './hud.ts'

const [states,frames]=JSON.parse(readFileSync(0,'utf8'))
for(const [reserve,lives,stage,expected] of states)
  assert.deepEqual(sidebar(reserve,lives,stage),expected)
for(const [kind,frame,bytes] of frames)
  assert.deepEqual(overlay(kind,frame).flat(),bytes)
console.log('HUD',states.length,'OAM',frames.length)
