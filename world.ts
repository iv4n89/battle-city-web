import {driveCommand,type Pads} from './pads'
import {drivePad,fieldOfView} from './aim'
import {tankGeometry} from './tanks'
import {blastFrame,large} from './effects'
import * as T from 'three'
import {Match,type Pilot,type Stage} from './match'
import {enemyFrame,type Sprite} from './classic'

function scene3D(host:HTMLElement,level:number[],images:HTMLCanvasElement[],eagle:HTMLCanvasElement,game:Match,sprite:Sprite,viewer:()=>Pilot){
 const combat=game.combat
 const scene=new T.Scene()
 scene.background=new T.Color(0x000000)
 const camera=new T.PerspectiveCamera(fieldOfView,1,.025,30)
 const cube=new T.BoxGeometry()
 const textures=images.map((image,i)=>{
   const tex=new T.CanvasTexture(image)
   if(i>=14){tex.repeat.set(.5,.5);tex.offset.y=.5}
   tex.colorSpace=T.SRGBColorSpace
   tex.magFilter=tex.minFilter=T.NearestFilter
   return tex
 })
 const materials=textures.map(map=>new T.MeshLambertMaterial({map}))
 const floor=new T.MeshLambertMaterial({color:0x111114})
 const edge=new T.MeshLambertMaterial({color:0x686b72})
 function box(x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material){
   const mesh=new T.Mesh(cube,mat)
   mesh.position.set(x,y,z)
   mesh.scale.set(w,h,d)
   scene.add(mesh)
   return mesh
 }
 box(6.5,-.06,6.5,13,.1,13,floor)
 for(const i of [-.25,13.25]){
   box(i,.32,6.5,.5,.64,14,edge)
   box(6.5,.32,i,13,.64,.5,edge)
 }
 const ground=new Map<number,T.Mesh>()
 const walls=new Map<number,T.Mesh>()
 function syncWalls(){
   for(const [i,mesh] of ground)if(level[i]===13){scene.remove(mesh);ground.delete(i)}
   for(const [key,m] of walls)if(!game.walls.has(key)){scene.remove(m);walls.delete(key)}
   for(const [key,id] of game.walls){
     const material=materials[id===4?14+(game.damage.get(key)??15):id]
     const current=walls.get(key)
     if(current){current.material=material;continue}
     const guard=combat&&key>=23*26&&key%26>=11&&key%26<=14
     const h=id===10?.01:guard?.73:1
     const mesh=new T.Mesh(cube,material)
     mesh.position.set(key%26*.5+.25,h/2,Math.floor(key/26)*.5+.25)
     mesh.scale.set(.5,h,.5)
     scene.add(mesh);walls.set(key,mesh)
   }
 }
 syncWalls()
 level.forEach((id,i)=>{
   if(id!==11&&id!==12)return
   const height=id===11?.16:.01
   ground.set(i,box(i%13+.5,height/2,Math.floor(i/13)+.5,1,height,1,materials[id]))
 })
 const emblem=new T.CanvasTexture(eagle)
 emblem.colorSpace=T.SRGBColorSpace
 emblem.magFilter=emblem.minFilter=T.NearestFilter
 const badge=new T.SpriteMaterial({map:emblem,alphaTest:.5})
 const face=new T.MeshBasicMaterial({map:emblem})
 const glow=new T.MeshBasicMaterial({color:0xffef99})
 const hot=new T.MeshBasicMaterial({color:0xff6a24})
 const baseMeshes:T.Object3D[]=[]
 if(combat){
   // The upper sign stays visible over the one-unit brick enclosure.
   baseMeshes.push(box(6.5,.44,12.5,.87,.87,.87,face))
   const sign=new T.Sprite(badge)
   sign.scale.setScalar(.92)
   sign.position.set(6.5,1.49,12.5)
   scene.add(sign);baseMeshes.push(sign)
 }
 const sheets=new Map<number,T.CanvasTexture>()
 function makeSprite(){
   const m=new T.Sprite(new T.SpriteMaterial({alphaTest:.5}))
   scene.add(m)
   return m
 }
 const models=Array.from({length:8},makeSprite)
 function show(i:number,x:number,z:number,code:number,palette:number){
   const key=code*4+palette
   let map=sheets.get(key)
   if(!map){
     let art=sprite(code,palette)
     if(large(code)){
       art=document.createElement('canvas')
       art.width=art.height=32
       for(let j=0;j<4;j++)art.getContext('2d')!.drawImage(sprite(code+4*j,palette),j%2*16,(j>>1)*16)
     }
     map=new T.CanvasTexture(art)
     map.colorSpace=T.SRGBColorSpace
     map.magFilter=map.minFilter=T.NearestFilter
     sheets.set(key,map)
   }
   const m=models[i]??(models[i]=makeSprite())
   m.scale.setScalar(large(code)?2:1)
   m.visible=true
   m.position.set(x,.5,z)
   m.material.map=map
 }
 const hulls=new Map<number,T.BufferGeometry>()
 const paint=new T.MeshBasicMaterial({vertexColors:true})
 const tanks:T.Mesh[]=[]
 function tank(i:number,code:number,tread:number,palette:number,x:number,z:number,yaw:number){
   const key=(code+tread)*4+palette
   let shape=hulls.get(key)
   if(!shape){
     const pixels=sprite(code+tread,palette).getContext('2d')!.getImageData(0,0,16,16)
     shape=tankGeometry(code,pixels.data,tread)
     hulls.set(key,shape)
   }
   let mesh=tanks[i]
   if(!mesh){mesh=new T.Mesh(shape,paint);tanks[i]=mesh;scene.add(mesh)}
   mesh.geometry=shape
   mesh.position.set(x,0,z)
   mesh.rotation.y=yaw
   mesh.visible=true
 }
 const effects:T.Mesh[]=[]
 function updateScene(){
   const pilot=viewer(),p=pilot.player
   camera.position.set(p.x,.52,p.z)
   camera.rotation.y=pilot.drive.angle(p.yaw)
   if(!combat)return
   syncWalls()
   for(const model of models)model.visible=false
   for(const mesh of tanks)if(mesh)mesh.visible=false
   game.bots.forEach((bot,i)=>{
     const [code,pal]=enemyFrame(game,bot,camera.rotation.y)
     if(bot.birth)show(i,bot.x,bot.z,code,pal)
     else tank(i,bot.code,bot.tread,pal,bot.x,bot.z,bot.yaw)
   })
   // Slots 0–5 are reserved for enemies, including their spawn stars.
   const ally=pilot===game?game.second:game
   if(ally){
     const {x,z,yaw}=ally.player
     if(ally.star)show(6,x,z,ally.star,3)
     if(ally.active&&!(ally.stun&&(game.frame&8)))
       tank(6,ally.power*32,ally.tread,ally.slot,x,z,ally.drive.angle(yaw))
   }
   const item=game.pickup
   if(item)show(7,item.x,item.z,0x81+item.kind*4,2)
   let count=0
   function effect(x:number,z:number,size:number,mat:T.Material){
     let m=effects[count++]
     if(!m){m=new T.Mesh(cube,mat);effects.push(m);scene.add(m)}
     m.visible=true;m.position.set(x,.5,z);m.scale.setScalar(size);m.material=mat
     m.rotation.set(size,2*size,size)
   }
   for(const s of game.shots)effect(s.x,s.z,.105,s.hostile?hot:glow)
   for(const m of baseMeshes)m.visible=game.outcome!=='BASE DESTRUIDA'
   let next=8
   for(const s of game.sparks){
     const code=blastFrame(s)
     if(code)show(next++,s.x,s.z,code,3)
   }
   for(let i=count;i<effects.length;i++)effects[i].visible=false
 }
 updateScene()
 const sun=new T.DirectionalLight(0xffebcc,2.1)
 sun.position.set(6,9,4)
 scene.add(sun,new T.HemisphereLight(0xffffff,0xcca788,1.55))
 const renderer=new T.WebGLRenderer({antialias:true})
 function resize(){
   const w=host.clientWidth,h=host.clientHeight
   camera.aspect=w/h
   camera.updateProjectionMatrix()
   renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5))
   renderer.setSize(w,h,false)
   renderer.render(scene,camera)
 }
 resize()
 host.append(renderer.domElement)
 window.addEventListener('resize',resize)
 return {
   draw(){updateScene();renderer.render(scene,camera)},
   stop(){
     window.removeEventListener('resize',resize)
     for(const m of models)m.material.dispose()
     for(const resource of [paint,...hulls.values(),cube,...textures,...materials,...sheets.values(),floor,edge,emblem,badge,face,glow,hot,renderer])resource.dispose()
     renderer.forceContextLoss()
     renderer.domElement.remove()
   }
 }
}
export function explore(host:HTMLElement,level:number[],images:HTMLCanvasElement[],eagle:HTMLCanvasElement,combat:boolean,refresh:()=>void,stage:Stage,retro:boolean,sprite:Sprite,net?:Pads){
 const game=new Match(level,stage,combat)
 if(combat)game.beginStage()
 const local=net&&!net.host?game.second!:game
 const ally=local===game?game.second:game
 const viewer=()=>!local.lives&&ally?.lives?ally:local
 let turn=0
 function requestTurn(side:number){
   if(net)turn=side
   else local.drive.request(side)
 }
 const scene=retro?undefined:scene3D(host,game.terrain,images,eagle,game,sprite,viewer)
 let paused=false
 const keys=new Set<string>()
 const controller=new AbortController()
 const opts={signal:controller.signal}

 window.addEventListener('keydown',e=>{
   if(paused)return
   keys.add(e.code)
   if(!retro&&!e.repeat){
     if(e.code==='KeyA'||e.code==='ArrowLeft')requestTurn(-1)
     if(e.code==='KeyD'||e.code==='ArrowRight')requestTurn(1)
   }
 },opts)
 window.addEventListener('keyup',e=>keys.delete(e.code),opts)
 window.addEventListener('blur',()=>keys.clear(),opts)
 const input={x:0,z:0,fire:false,tap:false}
 const input2={...input}
 const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
 let moving=false
 let last=performance.now(),pending=0,raf=0
 function frame(now:number){
   raf=requestAnimationFrame(frame)
   pending+=Math.max(0,Math.min(.2,(now-last)/1000))
   last=now
   if(paused){pending=0;return}
   const dt=1/60
   // Keep intermediate views visible even when a slow GPU misses frames.
   if(net&&net.backlog>3)pending=Math.max(pending,Math.min(60,net.backlog-1)*dt)
   if(!retro&&(turn||local.drive.turning)&&(!net||net.backlog<12))pending=Math.min(pending,3*dt)
   while(pending>=dt&&!game.outcome){
     pending-=dt
     let x=axis('KeyD','KeyA')+input.x,z=axis('KeyS','KeyW')+input.z
     if(!game.second||net){x+=axis('ArrowRight','ArrowLeft');z+=axis('ArrowDown','ArrowUp')}
     const buttons=Number(input.tap||input.fire||keys.has('Space'))|(retro&&keys.has('KeyX')?2:0)
     const fire2=Number(input2.tap||input2.fire||keys.has('Enter')||keys.has('NumpadEnter'))|(keys.has('ShiftRight')?2:0)
     if(net){
       const command=retro?drivePad(x,z)|buttons|fire2:driveCommand(turn,z,buttons|fire2)
       const pair=net.step(command)
       turn=0
       input.tap=false
       if(pair===undefined){pending=0;break}
       game.onlineTick(pair)
       moving=game.pilots.some(p=>p.active&&!!(p.directions||p.sliding))
     }else if(!retro){
       moving=local.drive.tick(game,z,!!buttons)
     }else{
       const direction=drivePad(x,z)
       const dir2=game.second?drivePad(axis('ArrowRight','ArrowLeft')+input2.x,axis('ArrowDown','ArrowUp')+input2.z):0
       game.classicTick(direction|buttons,false,dir2|fire2)
       moving=!!direction&&(game.active||!!game.star)||!!dir2&&!!(game.second?.active||game.second?.star)
     }
     input.tap=input2.tap=false
   }
   scene?.draw()
   refresh()
 }
 raf=requestAnimationFrame(frame)
 function stop(){
   controller.abort()
   cancelAnimationFrame(raf)
   scene?.stop()
 }
 return {game,input,input2,retro,local,viewer,requestTurn,stop,render:()=>scene?.draw(),moving:()=>moving,pause(value:boolean){paused=value;keys.clear();turn=0;if(!net)local.drive.release();for(const pad of [input,input2]){pad.x=pad.z=0;pad.fire=pad.tap=false}}}
}
