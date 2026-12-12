import * as T from 'three'
import {Match} from './match'

export function explore(host:HTMLElement,level:number[],images:HTMLCanvasElement[],eagle:HTMLCanvasElement,combat:boolean,refresh:()=>void){
 const game=new Match(level,combat)
 const scene=new T.Scene()
 scene.background=new T.Color(0x000000)
 const camera=new T.PerspectiveCamera(76,1,.025,30)
 const cube=new T.BoxGeometry()
 const textures=images.map(image=>{
   const tex=new T.CanvasTexture(image)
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
 }
 box(6.5,-.06,6.5,13,.1,13,floor)
 for(const i of [-.25,13.25]){
   box(i,.32,6.5,.5,.64,14,edge)
   box(6.5,.32,i,13,.64,.5,edge)
 }
 const walls=new Map<number,T.Mesh>()
 for(const [key,id] of game.walls){
   const guard=combat&&key>=23*26&&key%26>=11&&key%26<=14
   const h=id===10?.01:guard?.73:1
   const mesh=new T.Mesh(cube,materials[id])
   mesh.position.set(key%26*.5+.25,h/2,Math.floor(key/26)*.5+.25)
   mesh.scale.set(.5,h,.5)
   scene.add(mesh);walls.set(key,mesh)
 }
 level.forEach((id,i)=>{
   if(id!==11&&id!==12)return
   const height=id===11?.16:.01
   box(i%13+.5,height/2,Math.floor(i/13)+.5,1,height,1,materials[id])
 })
 const red=new T.MeshLambertMaterial({color:0xe24531})
 const black=new T.MeshLambertMaterial({color:0x282534})
 const emblem=new T.CanvasTexture(eagle)
 emblem.colorSpace=T.SRGBColorSpace
 emblem.magFilter=emblem.minFilter=T.NearestFilter
 const badge=new T.SpriteMaterial({map:emblem,alphaTest:.5})
 const face=new T.MeshBasicMaterial({map:emblem})
 const glow=new T.MeshBasicMaterial({color:0xffef99})
 const hot=new T.MeshBasicMaterial({color:0xff6a24})
 if(combat){
   // The upper sign stays visible over the one-unit brick enclosure.
   box(6.5,.44,12.5,.87,.87,.87,face)
   const sign=new T.Sprite(badge)
   sign.scale.setScalar(.92)
   sign.position.set(6.5,1.49,12.5)
   scene.add(sign)
 }
 const models=Array.from({length:4},()=>{
   const group=new T.Group()
   function part(mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
     const m=new T.Mesh(cube,mat)
     m.scale.set(w,h,d);m.position.set(x,y,z);group.add(m)
   }
   for(const side of [-1,1]){
     part(black,side*.225,.14,0,.14,.28,.7)
     for(let i=-1;i<=1;i++)part(edge,side*.232,.15,i*.22,.15,.15,.12)
     part(glow,side*.17,.3,-.325,.09,.07,.03)
   }
   part(red,0,.27,0,.43,.22,.64)
   part(black,0,.4,0,.33,.06,.36)
   part(red,0,.52,0,.42,.19,.4)
   part(black,0,.52,-.35,.1,.1,.44)
   part(glow,0,.56,-.21,.16,.03,.03)
   scene.add(group)
   return group
 })
 const effects:T.Mesh[]=[]
 function updateScene(){
   const p=game.player
   camera.position.set(p.x,.52,p.z)
   camera.rotation.y=p.yaw
   if(!combat)return
   if(walls.size!==game.walls.size)for(const [id,m] of walls){
     if(!game.walls.has(id)){scene.remove(m);walls.delete(id)}
   }
   models.forEach((m,i)=>{
     const bot=game.bots[i]
     m.visible=!!bot
     if(bot){m.position.set(bot.x,0,bot.z);m.rotation.y=bot.yaw}
   })
   let count=0
   function effect(x:number,z:number,size:number,mat:T.Material){
     let m=effects[count++]
     if(!m){m=new T.Mesh(cube,mat);effects.push(m);scene.add(m)}
     m.visible=true;m.position.set(x,.5,z);m.scale.setScalar(size);m.material=mat
     m.rotation.set(size,2*size,size)
   }
   for(const s of game.shots)effect(s.x,s.z,.105,s.hostile?hot:glow)
   for(const s of game.sparks)effect(s.x,s.z,s.time*2.2,s.time>.14?glow:hot)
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
 let paused=false
 host.append(renderer.domElement)
 const keys=new Set<string>()
 const controller=new AbortController()
 const opts={signal:controller.signal}
 window.addEventListener('resize',resize,opts)
 window.addEventListener('keydown',e=>{if(!paused)keys.add(e.code)},opts)
 window.addEventListener('keyup',e=>keys.delete(e.code),opts)
 window.addEventListener('blur',()=>keys.clear(),opts)
 const input={x:0,z:0,fire:false,tap:false}
 const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
 let last=performance.now()
 renderer.setAnimationLoop(now=>{
   const dt=Math.max(0,Math.min(.05,(now-last)/1000))
   last=now
   if(paused)return
   const p=game.player
   p.yaw+=axis('ArrowLeft','ArrowRight')*dt*2
   const x=axis('KeyD','KeyA')+input.x,z=axis('KeyS','KeyW')+input.z
   const scale=dt*2.7/Math.max(1,Math.hypot(x,z))
   const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
   game.move(p,(x*cos+z*sin)*scale,(z*cos-x*sin)*scale)
   game.tick(dt,input.tap||input.fire||keys.has('Space'))
   input.tap=false
   updateScene()
   renderer.render(scene,camera)
   refresh()
 })
 function stop(){
   controller.abort()
   renderer.setAnimationLoop(null)
   for(const resource of [cube,...textures,...materials,floor,edge,red,black,emblem,badge,face,glow,hot,renderer])resource.dispose()
   renderer.forceContextLoss()
   renderer.domElement.remove()
 }
 return {game,input,stop,pause(value:boolean){paused=value;keys.clear();input.x=input.z=0;input.fire=input.tap=false}}
}
