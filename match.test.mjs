import {readFileSync} from 'node:fs'
import {tallyAt} from './tally.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {drivePad} from './aim.ts'
import {Match,index} from './match.ts'
const stage={number:1,wave:Array(20).fill(128),rules:{directions:Array(18).fill(160),columns:[6.5,12.5,.5],carriers:[4,11,18],points:[100,200,300,400],drops:[0,1,2,3,4,5,4,3]}}
const empty=()=>Array(169).fill(13)
test('defensa, oleada y modo de exploración',()=>{
 const level=empty()
 const m=new Match(level,stage)
 assert.equal(m.bots.length+m.reserve,20)
 assert.equal(m.walls.size,8)
 assert.equal(m.free(6.5,12.5),false)
 assert.equal(new Match(level,stage,false).walls.size,0)
 assert.deepEqual(level,empty())
})
test('un impacto elimina una franja de ladrillo, pero el acero resiste',()=>{
 const level=empty()
 level[147]=4
 const m=new Match(level,stage)
 m.tick(1/60,true);m.tick(1/60,false);m.tick(1/60,false)
 assert.equal(m.damage.size,2)
 assert.deepEqual([...m.damage.values()],[3,3])
 assert.equal(level[147],4)
 const k=index(4.5,10)
 m.walls.set(k,9)
 assert.ok(m.hit({x:4.5,z:10}))
 assert.equal(m.walls.get(k),9)
})
test('el último enemigo da la victoria',()=>{
 const m=new Match(empty(),stage)
 m.reserve=0; m.bots[0].birth=0
 for(const b of [...m.bots])m.hit({...b,hostile:false})
 assert.equal(m.outcome,'')
 for(let i=0;i<48;i++)m.tick(1/60,false)
 assert.equal(m.outcome,'VICTORIA')
})
test('escudo, pérdida de vidas y derrota',()=>{
 const m=new Match(empty(),stage)
 const hit=()=>m.hit({...m.player,hostile:true})
 hit();assert.equal(m.lives,3)
 for(let i=0;i<3;i++){
   m.shield=0;hit()
   assert.equal(m.lives,3-i)
   assert.equal(m.active,false)
   assert.equal(hit(),false)
   m.freeze=200
   while(m.recovery){
     m.steer(1,0)
     m.tick(1/60,false)
     assert.equal(m.player.x,4.5)
   }
   assert.equal(m.lives,2-i)
   if(i<2)assert.ok(m.shield>2&&m.shield<=3.2)
 }
 assert.equal(m.outcome,'FIN DE PARTIDA')
 assert.equal(new Match(empty(),stage).lives,3)
})
test('la destrucción de la base termina la partida',()=>{
 const m=new Match(empty(),stage)
 m.hit({x:6.5,z:12.5,hostile:true})
 assert.equal(m.outcome,'BASE DESTRUIDA')
})
test('ritmo, orden y límite de apariciones',()=>{
 const game=new Match(empty(),stage)
 const tick=()=>game.tick(1/60,false)
 game.freeze=2000
 for(let i=0;i<186;i++)tick()
 assert.equal(game.bots.length,1)
 tick()
 assert.equal(game.bots.length,2)
 for(let i=0;i<700;i++)tick()
 assert.equal(game.bots.length,4)
 game.bots[0].z=4
 tick()
 assert.deepEqual(game.bots.map(b=>b.x),[6.5,12.5,.5,6.5])
 assert.ok(game.bots[3].carrier)
})
test('un blindado portador entrega un solo objeto y puntúa al cuarto impacto',()=>{
 const g=new Match(empty(),{...stage,wave:[224],rules:{...stage.rules,carriers:[1]}})
 const b=g.bots[0];b.birth=0
 const hit=()=>g.hit({...b,hostile:false})
 hit();assert.ok(g.pickup)
 g.pickup=undefined
 hit();hit()
 assert.equal(g.pickup,undefined)
 assert.equal(g.score,0)
 hit();assert.equal(g.score,400)
 assert.equal(g.sparks.at(-1).pointsSprite,0xc5)
 for(let i=0;i<48;i++)g.tick(1/60,false)
 assert.equal(g.outcome,'VICTORIA')
})
test('seis objetos y caducidad de la protección',()=>{
 const g=new Match(empty(),stage)
 g.collect(0);assert.ok(g.shield>10)
 g.collect(1);assert.equal(g.freeze,640)
 g.collect(2);assert.equal(g.walls.get(23*26+12),9)
 g.fort=1;g.tick(1/60,false);assert.equal(g.walls.get(23*26+12),4)
 g.collect(3);assert.equal(g.power,1)
 g.bots[0].birth=0;g.collect(4);assert.equal(g.bots.length,0)
 g.collect(5);assert.equal(g.lives,4)
 assert.equal(g.score,3000)
})
test('disparos opuestos se anulan al cruzarse',()=>{
 const g=new Match(empty(),stage)
 g.shots=[{x:2,z:5,dx:1,dz:0,speed:7.5,hostile:false},{x:2.5,z:5,dx:-1,dz:0,speed:7.5,hostile:true}]
 g.tick(1/60,false)
 assert.equal(g.shots.length,0)
})
test('el modo cenital recorre tres píxeles cada cuatro ciclos',()=>{
 const g=new Match(empty(),stage)
 for(let i=0;i<60;i++){g.steer(0,-1);g.tick(1/60,false)}
 assert.equal(g.player.z,12.5-45/16)
})
test('los rápidos avanzan un píxel por ciclo y el resto alterna por ranura',()=>{
 for(const code of [128,160,192,224]){
   const g=new Match(empty(),{...stage,wave:[code]})
   g.random=()=>255
   const b=g.bots[0]
   b.birth=0
   for(let i=0;i<16;i++)g.tick(1/60,false)
   assert.equal(b.z,code===160?1.5:1)
 }
})
test('un choque puede detener al enemigo dos actualizaciones antes de avanzar',()=>{
 const g=new Match(empty(),{...stage,wave:[160]})
 g.random=()=>255
 const b=g.bots[0]
 b.state=0xa0;b.birth=0
 for(const next of [0x88,0x84,0xa0]){
   g.tick(1/60,false)
   assert.equal(b.state,next)
 }
})
test('hielo, parada y reloj de la fortificación',()=>{
 const level=empty()
 level[147]=12
 const g=new Match(level,stage)
 g.player.z=11.5
 g.steer(0,-1);g.tick(1/60,false)
 g.steer(0,0);g.tick(1/60,false)
 assert.equal(g.player.z,11.4375)
 g.steer(0,0)
 assert.equal(g.player.z,11.375)
 g.frame=63
 g.collect(2);assert.equal(g.fort,1217)
 g.collect(1);assert.equal(g.freeze,577)
})
test('las explosiones terminan incluso con la partida detenida',async()=>{
 const {blastFrame,large}=await import('./effects.ts')
 const m=new Match(empty(),stage)
 m.sparks=['impact','tank','base'].map(kind=>({kind,age:0,x:1,z:1}))
 const frames=m.sparks.map(()=>[])
 for(let tick=0;tick<39;tick++){
   for(const s of m.sparks)frames[['impact','tank','base'].indexOf(s.kind)].push(blastFrame(s))
   m.ageEffects()
 }
 assert.deepEqual(frames.map(f=>f.length),[9,36,39])
 assert.deepEqual([...new Set(frames[0])],[0xf1,0xf5,0xf9])
 assert.deepEqual(frames[1].filter((_,i)=>i%6===0),[0xf1,0xf5,0xf9,0xd1,0xe1,0xf9])
 assert.ok(frames[2].some(large))
 assert.deepEqual(m.sparks,[])
})
test('el impacto ocupa su ranura durante nueve fotogramas',()=>{
 const m=new Match(empty(),stage)
 m.freeze=100
 m.player.z=.5
 m.tick(1/60,true)
 assert.equal(m.shots.length,1)
 m.tick(1/60,true)
 assert.equal(m.shots.length,1)
 m.tick(1/60,true)
 for(let i=0;i<8;i++)m.tick(1/60,true)
 assert.equal(m.shots.length,0)
 m.tick(1/60,true)
 assert.equal(m.shots.length,1)
})
test('la fase 36 conserva la dificultad de la 35 y la 70 cierra el ciclo',async()=>{
 const {campaign}=await import('./campaign.ts')
 assert.deepEqual(campaign(35),{map:34,difficulty:35,next:36})
 assert.deepEqual(campaign(36),{map:0,difficulty:35,next:37})
 assert.deepEqual(campaign(70),{map:34,difficulty:35,next:1})
})
test('un objeto cruza el umbral de vida y muestra 500 durante el recuento',()=>{
 const g=new Match(empty(),stage)
 g.score=19800
 g.pickup={...g.player,kind:3}
 g.tick(1/60,false)
 assert.equal(g.lives,4)
 assert.equal(g.score,20300)
 assert.equal(g.popup.ticks,50)
 g.award(20000)
 assert.equal(g.lives,4)
 for(let i=0;i<50;i++)g.tick(1/60,false)
 assert.equal(g.popup,undefined)
})
test('la estrella de entrada bloquea el control hasta el escudo',()=>{
 const g=new Match(empty(),stage)
 g.beginStage()
 for(let i=0;i<36;i++){
   assert.ok(g.star)
   g.steer(1,0);g.tick(1/60,true)
   assert.equal(g.player.x,4.5)
   assert.equal(g.shots.length,0)
 }
 g.tick(1/60,false)
 assert.ok(g.active&&g.shield>0)
})
test('el último rápido retiene su hueco durante 24 imágenes',()=>{
 const g=new Match(empty(),{...stage,wave:[160]})
 const b=g.bots[0]
 b.birth=0
 g.hit({...b,hostile:false})
 for(let i=0;i<23;i++)g.tick(1/60,false)
 assert.equal(g.outcome,'')
 g.tick(1/60,false)
 assert.equal(g.outcome,'VICTORIA')
})
test('el escudo libera el disparo y permite otro intento en la imagen siguiente',()=>{
 const g=new Match(empty(),stage)
 const b=g.bots[0]
 Object.assign(b,{birth:0,x:4.5,z:11.5})
 g.random=()=>255
 g.shots.push({x:4.5,z:12,dx:0,dz:1,speed:7.5,hostile:true,owner:b})
 g.tick(1/60,false)
 assert.equal(g.shots.length,0)
 assert.equal(g.impacts.has(b),false)
 assert.equal(g.sparks.length,0)
})
test('un proyectil vertical respeta las dos mitades de la cuadrícula',()=>{
 const g=new Match(empty(),stage)
 const b=g.bots[0]
 Object.assign(b,{x:.5,z:1,yaw:Math.PI,birth:0})
 g.fire(b,true)
 assert.equal(Math.abs(g.shots[0].dx),0)
 assert.equal(g.shots[0].x,.5)
})
test('el recinto sustituye las seis celdas del mapa sin modificar el editor',()=>{
 const level=empty()
 for(const n of [148,149,150,161,162,163])level[n]=4
 level[150]=11
 const m=new Match(level,stage)
 assert.equal(m.walls.size,8)
 assert.equal(m.terrain[150],13)
 assert.equal(level[150],11)
})
test('un objeto vuelve a sortear las dos coordenadas si coincide con el jugador',()=>{
 const m=new Match(empty(),stage)
 Object.assign(m.player,{x:2,z:5})
 const bytes=[0,1,3,2,7]
 m.random=()=>bytes.shift()
 m.drop()
 assert.deepEqual(m.pickup,{x:11,z:8,kind:stage.rules.drops[7]})
 assert.equal(bytes.length,0)
})
test('el generador conserva el acarreo y lee sus propios registros',async()=>{
 const {CartridgeRandom}=await import('./random.ts')
 const rng=new CartridgeRandom(0x0eff)
 const unexpected=()=>assert.fail('lectura externa inesperada')
 assert.equal(rng.next(10,unexpected),3)
 assert.equal(rng.next(0,unexpected),37)
 rng.cursor=255
 assert.equal(rng.next(0,a=>a+1),4)
 assert.equal(rng.cursor,0)
})
test('la misma semilla y los mismos controles producen la misma partida',()=>{
 const play=()=>{
   const m=new Match(empty(),stage)
   m.beginStage()
   for(let i=0;i<650;i++){
     m.steer(0,i<110?-1:0)
     m.tick(1/60,i%32===0)
   }
   return [m.rng,m.player,m.bots,m.shots,m.score,m.outcome]
 }
 assert.deepEqual(play(),play())
})
test('el contador del hielo sobrevive a una baja y se conserva al reaparecer',()=>{
 const m=new Match(empty(),stage)
 m.shield=0
 m.slide=15
 m.freeze=250
 m.hitTank({...m.player,hostile:true})
 while(m.recovery)m.tick(1/60,false)
 assert.equal(m.slide,15)
 assert.equal(m.lives,2)
})
test('un impacto entre acero y ladrillo activa ambos sonidos',()=>{
 const m=new Match(empty(),stage)
 const events=[]
 m.sound=id=>events.push(id)
 const k=index(6.5,6.5)
 m.walls.set(k-1,4)
 m.walls.set(k,9)
 assert.ok(m.hitTerrain({x:6.5,z:6.5,dx:0,dz:-1,hostile:false}))
 assert.deepEqual(events,[12,13])
 assert.equal(m.damage.get(k-1),12)
 assert.equal(m.walls.get(k),9)
})
test('la fuerza del proyectil se fija al salir y respeta los huecos',()=>{
 const m=new Match(empty(),stage)
 m.power=3
 m.fire(m.player,false)
 m.power=0
 const s=m.shots[0],k=index(s.x,s.z)
 m.walls.set(k,4)
 m.damage.set(k,12)
 assert.equal(m.hitTerrain(s),false)
 assert.equal(m.damage.get(k),12)
 s.z+=.25
 assert.equal(m.hitTerrain(s),true)
 assert.ok(!m.walls.has(k))
})
test('el orden del array no decide qué blindado recibe el impacto',()=>{
 const m=new Match(empty(),stage)
 m.bots=[2,5].map((slot,i)=>({...m.bots[0],x:6+i,z:6,slot,hp:4,code:224,birth:0}))
 m.hitTank({x:6.5,z:6,hostile:false})
 assert.deepEqual(m.bots.map(b=>b.hp),[4,3])
})
test('primeros 100 ticks con mando y generador nativos en tres mapas',()=>{
 const {levels,rules,waves}=JSON.parse(readFileSync(new URL('./game.json',import.meta.url)))
 // $D466 and $90/$98/$A0 for slot 5, captured with the fire scenario.
 for(const [number,cursor,value,x,y,state] of [[1,48,125,120,46,162],[26,61,44,120,24,161],[35,61,239,120,24,138]]){
   const m=new Match(levels[number-1],{number,rules,wave:waves[number-1]})
   m.beginStage()
   for(let i=0;i<100;i++){
     m.steer(0,i>=40?-1:0)
     m.tick(1/60,i>=40&&(i-40)%24===0)
   }
   const b=m.bots[0]
   assert.deepEqual([m.rng.cursor,m.rng.value,b.x*16+16,b.z*16+16,b.state],[cursor,value,x,y,state])
 }
})
test('recuento con una clase vacía y sonido previo a cada cambio de cifra',()=>{
 const at=t=>tallyAt([2,0,1,3],t)
 assert.deepEqual(at(36),{rows:[null,null,null,null],other:[],sounds:1,total:null,total2:null,bonusAt:233,end:353})
 assert.deepEqual(at(37).rows,[1,null,null,null])
 assert.deepEqual(at(85).rows,[2,0,null,null])
 assert.deepEqual(at(115).rows,[2,0,1,null])
 assert.equal(at(218).total,null)
 assert.equal(at(219).total,6)
 assert.equal(tallyAt([0,0,0,0],165).total,0)
})
test('el mando clásico dispara por pulsación y admite dos botones independientes',()=>{
 const m=new Match(empty(),stage)
 m.freeze=400
 m.power=2
 m.classicTick(1)
 m.classicTick(1)
 assert.equal(m.shots.length,1)
 m.classicTick(3)
 assert.deepEqual(m.shots.map(s=>s.slot),[8,0])
 m.classicTick(3)
 assert.equal(m.shots.length,2)
 for(let i=0;i<100;i++)m.classicTick(3)
 assert.equal(m.shots.length,0)
 m.classicTick(0)
 m.classicTick(2)
 assert.equal(m.shots.length,1)
})
test('una victoria sigue resolviendo impactos y objetos hasta el recuento',()=>{
 for(const mode of ['clean','player','base','star']){
   const m=new Match(empty(),{...stage,wave:[128]})
   m.power=1
   const b=m.bots[0]
   b.birth=0
   m.hitTank({...b,hostile:false})
   for(let i=0;i<48;i++)m.classicTick(0)
   assert.equal(m.outcome,'VICTORIA')
   m.shield=0
   m.walls.clear()
   if(mode==='star')m.pickup={...m.player,kind:3}
   if(mode==='base'||mode==='player')m.shots.push({x:mode==='base'?6.5:4.5,z:10.5,dx:0,dz:1,speed:7.5,hostile:true,slot:2})
   const ticks=m.beginEnding()
   assert.equal(ticks,128)
   for(let i=0;i<ticks;i++)m.endingTick()
   assert.equal(m.outcome,mode==='base'?'BASE DESTRUIDA':'VICTORIA')
   assert.equal(m.power,mode==='player'?0:mode==='star'?2:1)
   assert.equal(m.lives,mode==='player'?2:3)
   assert.equal(m.score,mode==='star'?600:100)
 }
})
test('conserva mejoras, puntos y vida extra al cambiar de vuelta y reiniciar la campaña',async()=>{
 const {campaign}=await import('./campaign.ts')
 const {waves,rules,levels}=JSON.parse(readFileSync(new URL('./game.json',import.meta.url)))
 for(const round of [35,70]){
   const m=new Match(levels[34],{number:35,round,rules,wave:waves[34]})
   m.score=19000
   for(let i=0;i<4;i++)m.collect(3)
   m.collect(0)
   m.collect(1)
   m.collect(2)
   assert.deepEqual([m.power,m.lives,m.score],[3,4,22500])
   const target=campaign(round).next
   const {map,difficulty}=campaign(target)
   const next=new Match(levels[map],{number:difficulty,round:target,rules,wave:waves[difficulty-1]})
   next.beginStage()
   next.inherit(m)
   assert.deepEqual([map,difficulty,target],round===35?[0,35,36]:[0,1,1])
   assert.deepEqual([next.power,next.lives,next.score,next.bonusLife],[3,4,22500,true])
   assert.deepEqual([next.shield,next.freeze,next.fort,next.kills],[0,0,0,[0,0,0,0]])
   next.collect(3)
   assert.equal(next.lives,4)
 }
})

test('cada aparición despeja solo su propia casilla de hielo',()=>{
 const level=empty()
 for(const i of [0,6,12])level[i]=12
 const m=new Match(level,stage)
 assert.deepEqual([...m.ice],[0,12])
 m.spawnNext()
 assert.deepEqual([...m.ice],[0])
 m.spawnNext()
 assert.equal(m.ice.size,0)
})

test('el disparo sigue al tanque con independencia de la orientación anterior',()=>{
 for(const previous of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   for(const [x,z] of [[0,-1],[-1,0],[0,1],[1,0]]){
     const g=new Match(empty(),stage)
     Object.assign(g.player,{x:6.5,z:6.5,yaw:previous})
     g.classicTick(drivePad(x,z)|1,true)
     assert.deepEqual([g.shots[0].dx,g.shots[0].dz],[x,z])
     assert.equal(g.player.x,6.5+x/16)
     assert.equal(g.player.z,6.5+z/16)
   }
 }
})

test('CONSTRUCTION respeta la defensa editada y restaura el águila',async()=>{
 const {blankMap}=await import('./construction.ts')
 const custom={...stage,constructed:true}
 const map=blankMap()
 const fresh=new Match(map,custom)
 assert.deepEqual([...fresh.walls.keys()].sort(),[...new Match(empty(),stage).walls.keys()].sort())
 map[149]=13
 map[162]=9
 const edited=new Match(map,custom)
 assert.equal(edited.walls.size,6)
 assert.equal(edited.terrain[162],13)
 assert.equal(map[162],9)
})

test('el editor mantiene los límites, la repetición y el ciclo de piezas',async()=>{
 const {Construction}=await import('./construction.ts')
 const cursor=new Construction()
 cursor.tick(64)
 assert.equal(cursor.cell,0)
 for(let i=0;i<19;i++)cursor.tick(128)
 assert.equal(cursor.cell,2)
 cursor.tick(0)
 cursor.tick(2)
 assert.equal(cursor.brush,0)
 cursor.tick(0)
 cursor.tick(2)
 assert.equal(cursor.brush,13)
 cursor.tick(0)
 cursor.tick(1)
 assert.equal(cursor.brush,0)
})

test('las teclas siempre corresponden a los mismos ejes del mapa',()=>{
 assert.deepEqual([[0,-1],[-1,0],[0,1],[1,0],[0,0],[1,1],[-1,-1]].map(([x,z])=>drivePad(x,z)),[16,64,32,128,0,128,64])
})

test('el hielo conserva la dirección del tanque y del disparo durante el deslizamiento',()=>{
 const level=empty()
 level[147]=12
 const g=new Match(level,stage)
 g.player.z=11.5
 g.classicTick(drivePad(0,-1),true)
 g.classicTick(0,true)
 g.classicTick(drivePad(-1,0)|1,true)
 assert.equal(g.player.x,4.5)
 assert.equal(g.player.z,11.375)
 assert.equal(g.shots[0].x,g.player.x)
 assert.equal(g.shots[0].z,g.player.z-.5)
 assert.equal(g.shots[0].dz,-1)
})

test('el tanque 3D avanza 45 píxeles por segundo y queda bloqueado por media casilla',()=>{
 const level=empty()
 level[9*13+4]=5
 const g=new Match(level,stage)
 const forward=drivePad(0,-1)
 for(let i=0;i<60;i++)g.classicTick(forward,true)
 assert.equal(g.player.z,10.5)
 assert.equal(g.player.x,4.5)
 const clear=new Match(empty(),stage)
 for(let i=0;i<60;i++)clear.classicTick(forward,true)
 assert.equal(clear.player.z,12.5-45/16)
})

const duo=()=>new Match(empty(),{...stage,coop:true})
test('dos mandos independientes y seis huecos de enemigo',()=>{
 const g=duo()
 g.classicTick(17,false,65)
 assert.equal(g.player.z,12.5-1/16)
 assert.equal(g.second.player.x,8.5-1/16)
 assert.deepEqual(g.shots.map(s=>s.slot),[1,0])
 for(let i=0;i<6;i++)g.spawnNext()
 assert.deepEqual(g.bots.map(b=>b.slot),[7,6,5,4,3,2])
})
test('el compañero queda inmóvil durante 200 pasos y conserva el disparo',()=>{
 const g=duo(),p=g.second
 g.bots=[];g.cooldown=999;p.shield=0
 g.hitTank({...p.player,owner:g.player})
 g.classicTick(0,false,17)
 assert.equal(g.shots[0].owner,p.player)
 while(p.stun)g.classicTick(0,false,16)
 assert.equal(g.frame,267)
 assert.equal(p.player.z,12.5)
 assert.equal(p.lives,3)
 g.classicTick(0,false,16)
 assert.ok(p.player.z<12.5)
})
test('la partida sigue si queda un tanque, incluso al cambiar de fase',()=>{
 const g=duo()
 g.lives=1;g.shield=0
 g.hitTank({...g.player,hostile:true})
 for(let i=0;i<33;i++)g.classicTick(0)
 assert.equal(g.lives,0)
 assert.ok(!g.outcome)
 const next=duo()
 next.inherit(g);next.beginStage()
 for(let i=0;i<40;i++)next.classicTick(0)
 assert.ok(!next.active&&next.second.active)
 next.second.lives=1;next.second.shield=0
 next.hitTank({...next.second.player,hostile:true})
 for(let i=0;i<33;i++)next.classicTick(0)
 assert.equal(next.outcome,'FIN DE PARTIDA')
})
test('el segundo conserva sus puntos y la estrella, cobra el bonus una vez',()=>{
 const g=duo(),p=g.second,b=g.bots[0]
 g.pickup={...p.player,kind:3}
 g.classicTick(0)
 b.birth=0
 g.hitTank({...b,owner:p.player})
 assert.deepEqual([p.power,p.score,p.kills[0],g.score,g.power],[1,600,1,0,0])
 g.outcome='VICTORIA'
 g.finishTally();g.finishTally()
 const next=duo()
 next.inherit(g)
 assert.deepEqual([next.second.score,next.second.power,next.second.kills[0]],[1600,1,0])
})
test('los enemigos reparten la persecución entre los tanques vivos',()=>{
 for(const [first,second,expected] of [[3,3,[0xc0,0xd0]],[3,0,[0xd0,0xd0]],[0,3,[0xc0,0xc0]]]){
   const g=duo()
   g.spawnNext()
   g.lives=first;g.second.lives=second
   g.frame=22*64
   g.random=()=>0
   for(const b of g.bots)Object.assign(b,{birth:0,code:0xa0,state:0x90})
   g.classicTick(0)
   assert.deepEqual(g.bots.map(b=>b.state),expected)
 }
})

test('cada cruceta tiene cuatro botones independientes sin invadir el disparo',async()=>{
 const {touchLayout}=await import('./aim.ts')
 for(const [w,h] of [[288,444],[288,624],[410,270],[584,270]]){
   for(const duo of [false,true]){
     for(const second of duo?[false,true]:[false]){
       const {buttons,step,fx,fy}=touchLayout(w,h,w<h,duo,second)
       assert.deepEqual(buttons.map(b=>drivePad(b.x,b.z)),[16,64,32,128])
       for(const {cx,cy} of buttons){
         assert.ok(cx>=step/2&&cx<=w-step/2&&cy>=step/2&&cy<=h-step/2)
         const gap=(n)=>Math.max(0,Math.abs(n)-step/2)
         assert.ok(Math.hypot(gap(cx-fx),gap(cy-fy))>=(duo?26:35))
         if(duo)assert.equal(cx>w/2,second)
       }
     }
   }
 }
})

for(const views of ['22','23','32','33'])test('online '+views+' reproduce ambos mandos pese a retrasos y ráfagas',async()=>{
 const {Pads,driveCommand}=await import('./pads.ts')
 const sent=[],inputs=[]
 const host=new Pads(true,n=>sent.push(n)),guest=new Pads(false,n=>inputs.push(n))
 const a=duo(),b=duo()
 const view=g=>[g.frame,g.player,g.second.player,g.score,g.second.score,g.reserve,g.bots,g.shots,[...g.damage],g.outcome]
 const snapshots=[]
 function consume(pad){
   const pair=guest.step(pad)
   if(pair===undefined)return
   b.onlineTick(pair)
   assert.deepEqual(view(b),snapshots.shift())
 }
 for(let tick=0;tick<1200;tick++){
   const fire=Number(tick%21===0)
   consume(views[1]==='3'?driveCommand(tick%51===0?-1:0,tick%64<32?-1:1,fire):(tick%64<32?16:128)|fire)
   if(tick%4===0)for(const value of inputs.splice(0))host.receive(value)
   const shot=Number(tick%19===0)
   const pair=host.step(views[0]==='3'?driveCommand(tick%73===0?1:0,tick%96<48?-1:1,shot):(tick%96<48?64:32)|shot)
   a.onlineTick(pair)
   snapshots.push(structuredClone(view(a)))
   if(tick%7===0){
     for(const value of sent.splice(0))guest.receive(value)
     while(guest.backlog>2)consume(0)
   }
 }
 for(const value of sent)guest.receive(value)
 while(guest.backlog)consume(0)
 assert.equal(snapshots.length,0)
})
test('online conserva disparos breves y libera los controles al pausar',async()=>{
 const {Pads}=await import('./pads.ts')
 const host=new Pads(true,()=>{})
 host.receive(17);host.receive(16)
 assert.equal(host.step(0),17<<8)
 assert.equal(host.step(0),16<<8)
 host.resetInput()
 assert.equal(host.step(0),0)
})

test('3D gira progresivamente en el sitio y conserva el disparo hasta completar el giro',async()=>{
 const {TankDrive}=await import('./drive.ts')
 for(const side of [-1,1]){
   const g=new Match(empty(),stage),drive=new TankDrive()
   Object.assign(g.player,{x:6.5,z:6.5})
   drive.request(side)
   let last=0
   for(let i=1;i<=13;i++){
     drive.tick(g,-1,i===3)
     const angle=drive.angle(g.player.yaw)
     const delta=Math.atan2(Math.sin(angle-last),Math.cos(angle-last))
     assert.ok(delta*side<0&&Math.abs(delta)<.2)
     last=angle
     assert.deepEqual([g.player.x,g.player.z],[6.5,6.5])
     assert.equal(g.shots.length,i===13?1:0)
   }
   assert.deepEqual([g.shots[0].dx,g.shots[0].dz],[side,0])
   for(let i=0;i<8;i++)drive.tick(g,-1,false)
   assert.equal(g.player.x,6.5+side*6/16)
   for(let i=0;i<8;i++)drive.tick(g,1,false)
   assert.equal(g.player.x,6.5)
   assert.equal(g.player.yaw,last)
 }
})

test('3D permite una segunda pulsación para dar media vuelta y retroceder disparando',async()=>{
 const {TankDrive}=await import('./drive.ts')
 const g=new Match(empty(),stage),drive=new TankDrive()
 g.player.z=6.5
 for(let i=0;i<60;i++){
   if(i===0||i===6)drive.request(1)
   drive.tick(g,0,false)
 }
 assert.equal(g.player.yaw,Math.PI)
 drive.tick(g,1,true)
 assert.equal(g.player.z,6.5-1/16)
 assert.equal(g.shots[0].dz,1)
})

test('3D mantiene la inercia sobre hielo aunque cambie la orientación',async()=>{
 const {TankDrive}=await import('./drive.ts')
 const level=empty()
 level[147]=12
 const g=new Match(level,stage),drive=new TankDrive()
 g.player.z=11.5
 drive.tick(g,1,false)
 drive.request(-1)
 for(let i=0;i<13;i++)drive.tick(g,0,false)
 assert.equal(g.player.x,4.5)
 assert.ok(g.player.z>11.5)
 assert.equal(g.player.yaw,Math.PI/2)
})

test('online cada pulsación de giro se consume una vez, incluso si llegan juntas',async()=>{
 const {Pads,driveCommand}=await import('./pads.ts')
 const host=new Pads(true,()=>{}),guest=new Pads(false,n=>host.receive(n))
 const g=duo()
 guest.step(driveCommand(-1,0,0))
 guest.step(driveCommand(-1,0,0))
 for(let i=0;i<60;i++)g.onlineTick(host.step(0))
 assert.equal(g.player.yaw,0)
 assert.equal(g.second.player.yaw,Math.PI)
 assert.deepEqual([g.second.player.x,g.second.player.z],[8.5,12.5])
})

test('online mezcla giro, disparo y marcha atrás del invitado con el control clásico',async()=>{
 const {driveCommand}=await import('./pads.ts')
 const g=duo(),q=g.second
 g.player.z=q.player.z=7.5
 for(let i=0;i<13;i++)g.onlineTick(16|(driveCommand(i===0?1:0,0,Number(i===3))<<8))
 assert.equal(g.player.yaw,0)
 assert.ok(g.player.z<7.5)
 assert.equal(q.player.yaw,Math.PI*1.5)
 assert.equal(q.player.x,8.5)
 assert.deepEqual([g.shots[0].owner,g.shots[0].dx,g.shots[0].dz],[q.player,1,0])
 for(let i=0;i<8;i++)g.onlineTick(driveCommand(0,1,0)<<8)
 assert.equal(q.player.x,8.5-6/16)
 assert.equal(q.player.yaw,Math.PI*1.5)
})
