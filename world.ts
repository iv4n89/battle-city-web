import * as T from 'three'

export function explore(host:HTMLElement,canvas:HTMLCanvasElement,level:number[],images:HTMLCanvasElement[]){
 const solid=new Set<number>()
 const scene=new T.Scene()
 scene.background=new T.Color(0x9fc6dc)
 scene.fog=new T.Fog(0x9fc6dc,8,21)
 const camera=new T.PerspectiveCamera(76,1,.025,30)
 const cube=new T.BoxGeometry()
 const textures=images.map(image=>{
   const tex=new T.CanvasTexture(image)
   tex.colorSpace=T.SRGBColorSpace
   tex.magFilter=tex.minFilter=T.NearestFilter
   return tex
 })
 const materials=textures.map(map=>new T.MeshLambertMaterial({map}))
 const floor=new T.MeshLambertMaterial({color:0x454541})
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
 // Each map cell contains four 8x8 patterns. Preserve gaps in half walls.
 level.forEach((id,i)=>{
   const x=i%13,z=Math.floor(i/13)
   if(id===13)return
   if(id===11 || id===12){
     const h=id===11?.16:.01
     box(x+.5,h/2,z+.5,1,h,1,materials[id])
     return
   }
   for(let j=0;j<4;j++){
     const a=j%2,b=j>>1
     if(id<10 && [a===0,b===0,a===1,b===1,false][id%5])continue
     solid.add((z*2+b)*26+x*2+a)
     const h=id===10?.01:1
     box(x+a*.5+.25,h/2,z+b*.5+.25,.5,h,.5,materials[id<5?4:id<10?9:id])
   }
 })
 function free(x:number,z:number){
   for(const a of [x-.21,x+.21])for(const b of [z-.21,z+.21]){
     if(a<0||b<0||a>=13||b>=13||solid.has(Math.floor(b*2)*26+Math.floor(a*2)))return false
   }
   return true
 }
 const start=[160,...Array.from({length:169},(_,i)=>168-i)].find(i=>free(i%13+.5,Math.floor(i/13)+.5))
 if(start===undefined)throw Error('Deja una casilla libre para entrar.')
 camera.position.set(start%13+.5,.52,Math.floor(start/13)+.5)
 const sun=new T.DirectionalLight(0xffebcc,2.1)
 sun.position.set(6,9,4)
 scene.add(sun,new T.HemisphereLight(0xffffff,0xcca788,1.55))
 const renderer=new T.WebGLRenderer({antialias:true})
 function resize(){
   const w=host.clientWidth,h=host.clientHeight
   camera.aspect=w/h
   camera.updateProjectionMatrix()
   renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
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
 canvas.style.touchAction='none'
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{if(!paused && e.buttons)camera.rotation.y-=e.movementX*.006}
 const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
 let last=performance.now()
 renderer.setAnimationLoop(now=>{
   const dt=Math.max(0,Math.min(.04,(now-last)/1000))
   last=now
   if(paused)return
   camera.rotation.y+=axis('ArrowLeft','ArrowRight')*dt*2
   const v=new T.Vector3(axis('KeyD','KeyA'),0,axis('KeyS','KeyW')).normalize().multiplyScalar(dt*2.7).applyQuaternion(camera.quaternion)
   const p=camera.position
   if(free(p.x+v.x,p.z))p.x+=v.x
   if(free(p.x,p.z+v.z))p.z+=v.z
   renderer.render(scene,camera)
 })
 function stop(){
   controller.abort()
   renderer.setAnimationLoop(null)
   for(const resource of [cube,...textures,...materials,floor,edge,renderer])resource.dispose()
   renderer.forceContextLoss()
   canvas.onpointerdown=canvas.onpointermove=null
   renderer.domElement.remove()
 }
 return {stop,pause(value:boolean){paused=value;keys.clear()}}
}
