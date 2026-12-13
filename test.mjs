import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {extract} from './extract.mjs'
import {sidebar,overlay} from './hud.ts'
test('rechaza archivos incompatibles',()=>assert.throws(()=>extract(Buffer.alloc(24592)),/japonesa/))
test('decodifica la ROM local',{skip:!process.env.ROM},()=>{
  const {levels,tiles,eagle,eaglePalette}=extract(readFileSync(process.env.ROM))
  assert.deepEqual(eaglePalette,[0x0f,0x17,0x06,0x00])
  assert.equal(eagle.length,256)
  assert.equal(eagle.slice(16,32).join(''),'3300000000000033')
  assert.equal(eagle.slice(14*16,15*16).join(''),'0000330330330000')
  assert.equal(levels.length,35)
  assert.ok(levels.every(m=>m.length===169 && m.every(t=>t>=0 && t<=13)))
  assert.equal(levels.flat().filter(x=>x===13).length,2912)
  assert.equal(levels[0][45],9)
  assert.ok(tiles[13].every(x=>!x))
  assert.deepEqual(tiles[4].slice(0,8),[2,2,2,2,3,2,2,2])
})
test('aplica las 35 oleadas de la ROM al motor',{skip:!process.env.ROM},async()=>{
  const {Match}=await import('./match.ts')
  const {levels,rules,waves,sprites,bricks}=extract(readFileSync(process.env.ROM))
  assert.deepEqual(waves[0],[...Array(18).fill(128),160,160])
  assert.deepEqual(waves[1].slice(0,6),[224,224,160,160,160,160])
  assert.deepEqual(rules.columns,[6.5,12.5,.5])
  assert.deepEqual(rules.points,[100,200,300,400])
  assert.equal(bricks.length,16)
  for(const [i,wave] of waves.entries()){
    const m=new Match(levels[i],{rules,wave,number:i+1})
    for(let n=0;n<20;n++){
      if(n)m.spawnNext()
      const b=m.bots.pop()
      assert.equal(b.code,wave[n])
      assert.equal(b.x,rules.columns[n%3])
      assert.equal(b.carrier,[4,11,18].includes(n+1))
      assert.equal(b.hp,b.code===224?4:1)
      for(let j=0;j<32;j+=4)assert.equal(sprites[b.code+j].length,256)
    }
    assert.equal(m.reserve,0)
  }
})
test('audio extraído y síntesis PCM',{skip:!process.env.ROM},async()=>{
 const {synthesize}=await import('./sound.ts')
 const {tracks}=extract(readFileSync(process.env.ROM))
 assert.equal(tracks.length,28)
 assert.deepEqual(tracks.filter(t=>t.loop).map(t=>tracks.indexOf(t)),[17,18])
 for(const [id,t] of tracks.entries()){
   const samples=synthesize(t)
   if(id>=1&&id<=3)assert.equal(samples.length,264*800)
   assert.ok(samples.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
   assert.ok(samples.some(v=>Math.abs(v)>.001),'silencio en pista '+id)
 }
})
test('extrae los rótulos y los gráficos de fin de partida',{skip:!process.env.ROM},()=>{
 const {presentation:p,sprites,eagle,ruins}=extract(readFileSync(process.env.ROM))
 assert.deepEqual(p.palette,[15,22,22,48])
 assert.deepEqual([p.title,p.over].map(map=>map.filter(Boolean).length),[101,107])
 for(const map of [p.title,p.over]){
   assert.equal(map.length,960)
   assert.ok(map.every(id=>id>=0&&id<16))
 }
 assert.notDeepEqual(ruins,eagle)
 for(const id of [0x79,0x7d,0xd1,0xd5,0xd9,0xdd,0xe1,0xe5,0xe9,0xed,0xf1,0xf5,0xf9])
   assert.equal(sprites[id].length,256)
})
test('cada modelo conserva la silueta CHR en sus dos fases de oruga',{skip:!process.env.ROM},async()=>{
 const {tankGeometry}=await import('./tanks.ts')
 const {sprites}=extract(readFileSync(process.env.ROM))
 for(const code of [128,160,192,224])for(const phase of [0,4]){
   const pixels=sprites[code+phase]
   const rgba=new Uint8ClampedArray(pixels.flatMap(v=>[v*80,v*80,v*80,v?255:0]))
   const geometry=tankGeometry(code,rgba,phase)
   const pos=geometry.attributes.position
   const footprint=new Set()
   assert.ok(geometry.attributes.color.array.every(Number.isFinite))
   for(let i=0;i<pos.count;i+=6){
     const x=Math.floor(8+8*(pos.getX(i)+pos.getX(i+2)))
     const z=Math.floor(8+8*(pos.getZ(i)+pos.getZ(i+2)))
     if(pos.getY(i)===pos.getY(i+2))footprint.add(x+16*z)
   }
   assert.deepEqual(footprint,new Set(pixels.flatMap((v,i)=>v?[i]:[])))
   geometry.dispose()
 }
})

test('marcador de reserva, vidas restantes y fase',()=>{
 const cells=sidebar(19,3,7)
 assert.deepEqual(cells.slice(24,26),[0x6a,0x11])
 assert.deepEqual(cells.slice(34,38),[0x58,0x13,0x14,0x70])
 assert.deepEqual(cells.slice(46,52),[0x6c,0xfc,0x6d,0xfd,0x11,0x75])
 assert.deepEqual(sidebar(0,11,70).slice(36,38),[0x6f,0x6e])
 assert.deepEqual(sidebar(0,0,70).slice(50,52),[0x75,0x6e])
})

test('intermitencia de pausa y desplazamiento de GAME OVER',()=>{
 assert.deepEqual(overlay('pause',15),[])
 assert.deepEqual(overlay('pause',16)[4],[120,31,3,132])
 assert.deepEqual(overlay('pause',32),[])
 assert.equal(overlay('ending',1)[0][0],231)
 assert.equal(overlay('ending',127)[0][0],105)
 assert.deepEqual(overlay('ending',256),overlay('ending',127))
})

test('la demo contiene todos los patrones de fondo y sprites de cada fotograma',()=>{
 const {stream,length,patterns}=JSON.parse(readFileSync('demo.json'))
 const bytes=Buffer.from(stream,'base64')
 let pos=0
 assert.equal(length,3041)
 for(let frame=0;frame<length;frame++){
   assert.ok(bytes[pos++]<3)
   const count=bytes.readUInt16BE(pos);pos+=2
   for(let n=0;n<count;n++){
     const offset=bytes.readUInt16BE(pos);pos+=2
     assert.ok(offset<1024)
     const id=bytes[pos++]
     if(offset<960)assert.equal(patterns[256+id].length,64)
   }
   const size=bytes[pos++]
   assert.equal(size%4,0)
   for(let n=0;n<size;n+=4){
     const code=bytes[pos+1],top=(code&254)+256*(code&1)
     assert.equal(patterns[top].length+patterns[top+1].length,128)
     pos+=4
   }
 }
 assert.equal(pos,bytes.length)
})

test('el récord se alinea a la derecha y conserva el rótulo',async()=>{
 const {recordMap}=await import('./record.ts')
 const art=JSON.parse(readFileSync('game.json')).presentation.record
 const cells=recordMap(art,20100)
 assert.deepEqual(cells.slice(0,416),art.heading.slice(0,416))
 assert.ok(cells.slice(416).some(Boolean))
 assert.ok(cells.slice(416).every((v,i)=>!v||i%32>=10))
 assert.equal(cells.length,960)
})

test('prioridad, pausa y duración del motor en reposo',async()=>{
 const {Channels}=await import('./channels.ts')
 const {tracks}=JSON.parse(readFileSync('game.json'))
 const mixer=new Channels()
 mixer.play(18)
 const starts=[]
 for(let i=0;i<16;i++){
   const write=mixer.tick(tracks)[1]
   if(write&&write!=='hold')starts.push(i)
 }
 assert.deepEqual(starts,[1,2,6,10,14])
 mixer.play(6,13,15)
 mixer.tick(tracks)
 const writes=mixer.tick(tracks)
 assert.equal(writes[0].id,15)
 assert.equal(writes[1].id,6)
 mixer.paused=true
 mixer.play(0)
 assert.deepEqual(mixer.tick(tracks),[null,null,null,null])
 assert.equal(mixer.tick(tracks)[1].id,0)
})

test('los huecos de los árboles conservan la transparencia',async()=>{
 const {terrainPixels}=await import('./scenery.ts')
 const data=JSON.parse(readFileSync('game.json'))
 const images=terrainPixels(data)
 assert.ok(images[11].includes(null))
 assert.deepEqual(images[11].map(v=>v===null),data.tiles[11].map(v=>!v))
 assert.ok(images[13].every(v=>v===15))
})
