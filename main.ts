/// <reference types="vite/client" />
import {digest,decodeCartridge} from './cartridge.mjs'
import {campaign} from './campaign'
import {Sound,type Track} from './sound'
import {classic,spriteCache,type Sprite} from './classic'
import type {Rules} from './match'
import {explore} from './world'
import {makeScreens,type Screens} from './screens'
import font from '@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2?inline'
import license from '@fontsource/press-start-2p/LICENSE?raw'

document.head.append(document.createComment(license))
const sound=new Sound()
const canvas=document.querySelector('canvas')!
const c=canvas.getContext('2d')!
const gold='#ffcc54', white='#fff2d6', dark='#100e21', muted='#baaec9'
const names=['Ladrillo derecho','Ladrillo inferior','Ladrillo izquierdo','Ladrillo superior','Ladrillo','Acero derecho','Acero inferior','Acero izquierdo','Acero superior','Acero','Agua','Bosque','Hielo','Vacío']
type Screen='closing'|'opening'|'stage'|'ending'|'over'|'result'|'title'|'editor'|'play'|'pause'
type Action=()=>void
type Target={x:number,y:number,w:number,h:number,action:Action,index?:number}
let screen:Screen='title', focus=0, level=0, brush=4, cell=84
let w=0,h=0,portrait=false
let sheets:ReturnType<typeof makeScreens>,ruins:HTMLCanvasElement
let levels:number[][]=[],original:number[][]=[],images:HTMLCanvasElement[]=[]
let eagle:HTMLCanvasElement, goldenEagle:HTMLCanvasElement
let rules:Rules,waves:number[][],sprite:Sprite
const field=document.createElement('canvas')
field.width=field.height=208
const pixels=field.getContext('2d')!
let world:ReturnType<typeof explore>|undefined
let targets:Target[]=[], options:Action[]=[]
let boardX=0,boardY=0,painting=false,message='',until=0
const order=[4,9,10,11,12,13,0,1,2,3,5,6,7,8]
const number=()=>String(world?.game.round??level+1).padStart(2,'0')
function resize(){
 portrait=innerWidth/innerHeight<1.32
 const scale=Math.min(innerWidth/(portrait?288:410),innerHeight/(portrait?444:270))
 w=canvas.width=Math.round(innerWidth/scale)
 h=canvas.height=Math.round(innerHeight/scale)
 c.imageSmoothingEnabled=false

 draw()
}
function rect(x:number,y:number,width:number,height:number,color:string){
 c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),width,height)
}
function text(value:string,x:number,y:number,color=white,size=8,align:CanvasTextAlign='left'){
 c.font=size+'px Arcade,monospace';c.textAlign=align;c.textBaseline='top'
 c.fillStyle=color;c.fillText(value,Math.round(x),Math.round(y))
}
function notify(value:string){
 message=value;until=performance.now()+2400
 setTimeout(draw,2450);draw()
}
let tally=0
let tallyStart=0,lastCount=0
function animateTally(now:number){
 if(screen!=='result'||!world)return
 const elapsed=Math.floor((now-tallyStart)*60/1000)
 if(elapsed!==tally){tally=elapsed;draw()}
 const end=32+4*30+9*world.game.kills.reduce((a,b)=>a+b,0)+9+90
 if(tally<end)animation=requestAnimationFrame(animateTally)
 else if(world.game.outcome!=='VICTORIA')goto('over')
 else play(true,world.retro,true)
}
function goto(next:Screen){
 cancelAnimationFrame(animation)
 sceneStart=performance.now()
 sceneFrame=next==='title'?240:0
 if(next==='title'){
   sceneStart-=4000
   sheets.scores(lastScore,best)
 }
 if(next==='ending'&&world){
   lastScore=world.game.score
   best=Math.max(best,lastScore)
   sound.clear()
   if(world.game.outcome!=='VICTORIA')sound.play(7,world.game.lives?11:8)
 }
 if(next==='over'){sound.clear();sound.play(24,25,26)}
 if(['title','closing','opening','ending','over'].includes(next))animation=requestAnimationFrame(animate)
 if(next==='pause'){sound.clear();sound.play(0)}
 if(next==='result'&&world){
   tally=lastCount=0;tallyStart=performance.now()
   animation=requestAnimationFrame(animateTally)
   sound.clear()
 }
 if(next!=='play'&&next!=='opening'&&document.pointerLockElement===canvas)document.exitPointerLock()
 screen=next;focus=0;message='';painting=false
 fingers.clear()
 if(next==='play'||next==='opening')captureMouse()
 world?.pause(next!=='play')
 draw()
}
function leave(next:Screen){
 sound.clear()
 world?.stop();world=undefined;goto(next)
}
function play(combat=false,retro=false,advance=false){
 sound.clear()
 sound.unlock()
 const previous=advance?world?.game:undefined
 const round=previous?campaign(previous.round).next:world?.game.round??level+1
 const {map,difficulty}=campaign(round)
 level=map
 world?.stop();world=undefined
 try{
   world=explore(document.body,levels[level],images,goldenEagle,combat,()=>{
     if(world?.game.outcome)goto('ending')
     else{
       if(world?.game.combat)sound.motor(world.moving())
       draw()
     }
   },{rules,wave:waves[difficulty-1],number:difficulty,round},retro,sprite)
   if(previous){
     world.game.score=previous.score
     world.game.lives=previous.lives
     world.game.power=previous.power
     world.game.bonusLife=previous.bonusLife
   }
   if(combat){
     world.game.sound=id=>sound.play(id)
     sound.play(1,2,3)
   }
   goto(combat?'opening':'play')
 }
 catch(err){console.error(err);goto('title');notify(err instanceof Error && err.message.startsWith('Deja')?'DEJA UNA CASILLA LIBRE':'WEBGL 2 NO DISPONIBLE')}
}
function change(step:number){
 level=(level+step+levels.length)%levels.length
 draw()
}
function full(){
 const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
 if(!task)notify('PANTALLA COMPLETA NO DISPONIBLE')
 else task.catch(()=>notify('PANTALLA COMPLETA NO DISPONIBLE'))
}
function menu(x:number,y:number,rows:[string,Action][]){
 options=rows.map(row=>row[1])
 rows.forEach(([label,action],i)=>{
   const top=y+i*21
   if(i===focus){
     // Miniature tank cursor
     const left=x-22
     rect(left,top,10,2,gold);rect(left,top+7,10,2,gold)
     rect(left+1,top+3,8,3,gold);rect(left+8,top+4,6,1,gold)
   }
   text(label,x+1,top+2,dark)
   text(label,x,top,i===focus?gold:white)
   targets.push({x:x-25,y:top-6,w:192,h:20,action,index:i})
 })
}
let retroChoice=true,lastScore=0,best=20000
let sceneStart=0,sceneFrame=0,animation=0
function animate(now:number){
 animation=0
 const frame=Math.max(0,Math.floor((now-sceneStart)*60/1000))
 if(screen==='title'){
   if(frame>>2!==sceneFrame>>2||frame<241){sceneFrame=frame;draw()}
 }else if(screen==='closing'&&frame>=16){goto('stage');return}
 else if(screen==='opening'&&frame>=16){goto('play');return}
 else if(screen==='ending'){
   const game=world!.game
   if(frame>=(game.outcome==='VICTORIA'?128:256)){goto('result');return}
   for(let i=sceneFrame;i<frame;i++){game.frame++;game.ageEffects()}
   world!.render()
   sceneFrame=frame
   draw()
 }else if(screen==='over'){
   if(frame>=108){leave('title');return}
 }
 else if(screen==='opening'||screen==='closing'){sceneFrame=frame;draw()}
 else return
 animation=requestAnimationFrame(animate)
}
function selectStage(retro:boolean){
 sound.unlock()
 retroChoice=retro
 goto('closing')
}
function skipIntro(){
 sceneStart=performance.now()-4000
 sceneFrame=240
 draw()
}
function title(){
 rect(0,0,w,h,'#000')
 if(choose){
   const x=w/2,y=h/2
   rect(0,0,w,h,'#000')
   text('BATTLE CITY',x,y-56,'#ec4624',18,'center')
   text('EDICIÓN JAPONESA · NES',x,y-25,white,8,'center')
   rect(x-94,y,188,28,gold)
   text('ABRIR COPIA .NES',x,y+10,'#000',8,'center')
   text('EL ARCHIVO SE LEE EN TU EQUIPO',x,y+48,muted,8,'center')
   return
 }
 if(!levels.length){text(message?'ERROR DE CARGA':'CARGANDO...',w/2,h/2,white,8,'center');return}
 const scale=Math.min(w/256,h/240)
 const x=Math.floor((w-256*scale)/2),y=Math.floor((h-240*scale)/2)
 const scroll=screen==='title'?Math.max(0,240-sceneFrame):0
 c.save()
 c.translate(x,y)
 c.scale(scale,scale)
 c.beginPath();c.rect(0,0,256,240);c.clip()
 c.drawImage(sheets.title,0,scroll)
 if(!scroll)c.drawImage(sprite(24+((sceneFrame&4)?4:0),0),64,132+16*focus)
 c.restore()
 if(screen!=='title')return
 if(scroll){
   targets.push({x:0,y:0,w,h,action:skipIntro})
   return
 }
 options=[()=>selectStage(true),()=>selectStage(false),()=>goto('editor')]
 options.forEach((action,index)=>targets.push({x:x+52*scale,y:y+(132+16*index)*scale,w:162*scale,h:16*scale,action,index}))
 const left=w-29,top=10
 for(const a of [0,1])for(const b of [0,1]){
   rect(left+a*10,top+b*13,5,2,muted)
   rect(left+a*13,top+b*10,2,5,muted)
 }
 targets.push({x:w-42,y:0,w:42,h:38,action:full})
}
function stage(){
 rect(0,0,w,h,'#747474')
 const x=Math.round(w/2),y=Math.round(h/2)
 c.drawImage(sheets.stageLabel(level+1),x-36,y-4)
 for(const dir of [-1,1]){
   const left=x+dir*62
   text(dir<0?'<':'>',left,y-4,level===(dir<0?0:34)?'#555':'#000',8,'center')
   targets.push({x:left-20,y:y-18,w:40,h:36,action:()=>selectNumber(dir)})
 }
 text('START',x,y+41,'#000',8,'center')
 text('MENÚ',x,y+76,'#202020',8,'center')
 targets.push({x:x-40,y:y-18,w:80,h:78,action:()=>play(true,retroChoice)})
 targets.push({x:x-40,y:y+64,w:80,h:32,action:()=>goto('title')})
}
function selectNumber(delta:number){
 level=Math.max(0,Math.min(34,level+delta))
 draw()
}
function curtain(){
 const rows=screen==='closing'?sceneFrame+1:16-sceneFrame
 const height=Math.ceil(h*rows/30)
 rect(0,0,w,height,'#747474');rect(0,h-height,w,height,'#747474')
}
function button(label:string,x:number,y:number,width:number,action:Action){
 rect(x,y,width,18,'#382b49')
 text(label,x+width/2,y+5,white,8,'center')
 targets.push({x,y,w:width,h:18,action})
}
function editor(){
 rect(0,0,w,h,dark)
 boardX=Math.round(w/2)-(portrait?104:188)
 boardY=portrait?38:Math.round(h/2)-98
 const x=boardX,y=boardY
 text('NIVEL '+number(),x,y-22,gold)
 button('<',x+74,y-27,22,()=>change(-1))
 button('>',x+100,y-27,22,()=>change(1))
 button('MENÚ',x+151,y-27,57,()=>goto('title'))
 rect(x-3,y-3,214,214,'#766781')
 levels[level].forEach((id,i)=>c.drawImage(images[id],x+i%13*16,y+Math.floor(i/13)*16))
 c.drawImage(eagle,x+96,y+192)
 const cx=x+cell%13*16,cy=y+Math.floor(cell/13)*16
 c.strokeStyle=gold;c.lineWidth=1;c.strokeRect(cx+.5,cy+.5,15,15)
 const tx=portrait?x:x+234,ty=portrait?y+224:y
 text('TERRENO',tx,ty,gold)
 const cols=portrait?7:5
 order.forEach((id,i)=>{
   const a=tx+i%cols*28,b=ty+16+Math.floor(i/cols)*27
   rect(a,b,24,24,brush===id?gold:'#483c59')
   c.drawImage(images[id],a+2,b+2,20,20)
   targets.push({x:a,y:b,w:24,h:24,action:()=>{brush=id;draw()}})
 })
 const row=ty+(portrait?74:102)
 text(names[brush].toUpperCase(),tx,row,white)
 button('EXPLORAR 3D',tx,row+17,137,play)
 button('RESTAURAR',tx,row+40,137,()=>{levels[level]=original[level].slice();draw()})
 if(!portrait){
   text('Q/E  PIEZA',tx,row+74,muted)
   text('ESP  PINTAR',tx,row+87,muted)
   text('SUPR BORRAR',tx,row+100,muted)
 }
}
const touch=navigator.maxTouchPoints>0
let mouseMode=matchMedia('(pointer:fine)').matches
let requesting=false
function captureMouse(){
 if(!mouseMode||!world||world.retro||requesting||document.pointerLockElement||
    !canvas.requestPointerLock||!navigator.userActivation?.isActive)return
 requesting=true
 try{
   canvas.requestPointerLock()?.catch(()=>{requesting=false})
 }catch{requesting=false}
}
document.addEventListener('pointerlockerror',()=>{requesting=false})
document.addEventListener('pointerlockchange',()=>{
 requesting=false
 if(document.pointerLockElement===canvas){
   if(screen!=='play'&&screen!=='opening')document.exitPointerLock()
 }else if(screen==='play'&&world&&!world.retro)goto('pause')
})
document.addEventListener('mousemove',e=>{
 if(screen==='play'&&world&&!world.retro&&world.game.active)
   world.game.player.yaw-=e.movementX*.003
})
const fingers=new Map<number,{kind:'move'|'aim'|'fire',last:number}>()
function control(e:PointerEvent,x:number,y:number){
 if(!world)return
 const {game,input}=world
 if(e.pointerType==='mouse'&&!world.retro){
   if(e.type==='pointerdown'&&e.button===0){
     captureMouse()
     if(game.active)input.tap=input.fire=true
   }
   return
 }
 if(e.type==='pointerdown'){
   canvas.setPointerCapture(e.pointerId)
   const kind=e.pointerType==='mouse'?'aim':x<105&&y>h-110?'move':
     game.combat&&Math.hypot(x-w+49,y-h+54)<36?'fire':'aim'
   fingers.set(e.pointerId,{kind,last:e.clientX})
   if(kind==='fire'||(e.pointerType==='mouse'&&e.button===0))input.tap=input.fire=true
 }
 const finger=fingers.get(e.pointerId)
 if(!finger)return
 if(finger.kind==='move'){
   const dx=x-56,dz=y-h+58,scale=Math.max(29,Math.hypot(dx,dz))
   input.x=dx/scale;input.z=dz/scale
 }else if(finger.kind==='aim'&&!world.retro&&game.active){
   game.player.yaw-=(e.clientX-finger.last)*3.6/innerWidth
   finger.last=e.clientX
 }
}
function release(e:PointerEvent){
 painting=false
 const kind=fingers.get(e.pointerId)?.kind
 fingers.delete(e.pointerId)
 if(!world)return
 if(kind==='move')world.input.x=world.input.z=0
 if(kind==='fire'||e.pointerType==='mouse')world.input.fire=false
}
function hud(){
 if(!world)return
 const {game,input}=world
 const cx=Math.round(w/2),cy=Math.round(h/2)
 function disc(x:number,y:number,r:number,color:string){
   c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
 }
 if(world.retro){
   classic(pixels,game,levels[level],images,game.outcome==='BASE DESTRUIDA'?ruins:eagle,sprite)
   const size=Math.floor(Math.min(h-(touch&&portrait?142:24),w-(touch&&!portrait?232:64)))
   const x=Math.floor((w-size-38)/2),y=Math.floor((h-size-(portrait&&touch?114:0))/2)
   rect(0,0,w,h,'#747474')
   c.drawImage(field,x,y,size,size)
   const side=x+size+7
   for(let i=0;i<game.reserve;i++){
     const a=side+i%2*9,b=y+12+Math.floor(i/2)*9
     rect(a,b,7,5,'#000');rect(a+3,b+5,1,2,'#000')
     rect(a+2,b+1,3,2,'#747474')
   }
   text('1P',side,y+110,dark)
   c.drawImage(sprite(0,0),side,y+120,10,10)
   text(String(Math.max(0,game.lives-1)),side+12,y+122,dark)
   rect(side,y+143,1,16,dark);rect(side+1,y+143,14,9,'#b52f10')
   text(number(),side,y+162,dark)
   text(String(game.score),side+21,y+185,dark,8,'right')
 }else if(game.combat){
   const {player:p}=game
   rect(10,10,58,58,'#100e21ce')
   for(const [id,tile] of game.walls)rect(13+id%26*2,13+Math.floor(id/26)*2,2,2,tile===4?'#935046':tile===10?'#467abb':'#afacbc')
   rect(37,61,4,4,gold)
   if(game.pickup)rect(11+game.pickup.x*4,11+game.pickup.z*4,4,4,'#ff85ed')
   for(const b of game.bots)rect(12+b.x*4,12+b.z*4,3,3,'#ff4242')
   rect(12+p.x*4,12+p.z*4,3,3,'#55ffdd')
   rect(12+p.x*4-Math.sin(p.yaw)*4,12+p.z*4-Math.cos(p.yaw)*4,2,2,white)
   rect(72,10,128,34,'#100e21ce')
   text('VIDAS '+game.lives+' '+game.score,78,16,game.shield>0?'#64ffe2':gold)
   text('ENEMIGOS '+(game.reserve+game.bots.length),78,30)
   for(const d of [-9,4]){
     rect(cx+d,cy,6,2,white);rect(cx,cy+d,2,6,white)
   }
   rect(cx,cy,2,2,gold)
   if(game.recovery){
     rect(0,0,w,h,'#0009')
     if(game.star)c.drawImage(sprite(game.star,3),cx-16,cy-16,32,32)
   }
   if(game.shield>0){
     rect(cx-84,h-79,168,18,'#100e21bd')
     text(game.lives===3?'DEFIENDE LA BASE':'ESCUDO ACTIVO',cx,h-74,'#63ffde',8,'center')
   }
   if(game.lives<3&&game.shield>2.65)rect(0,0,w,h,'#ff442231')
 }
 if(touch&&screen==='play'){
   disc(56,h-58,38,'#100e2188')
   disc(56+input.x*25,h-58+input.z*25,15,'#fff2d6be')
   if(game.combat){
     disc(w-49,h-54,29,'#100e2199')
     disc(w-49,h-54,23,input.fire?white:gold)
     disc(w-49,h-54,12,dark);disc(w-49,h-54,8,gold)
     rect(w-50,h-70,2,32,dark);rect(w-65,h-55,32,2,dark)
   }
 }
}

function draw(){
 targets=[];options=[]
 c.clearRect(0,0,w,h)
 if(screen==='title'||screen==='closing')title()
 if(screen==='stage')stage()
 if(screen==='over'){
   rect(0,0,w,h,'#000')
   const scale=Math.min(w/256,h/240)
   c.drawImage(sheets.over,(w-256*scale)/2,(h-240*scale)/2,256*scale,240*scale)
   targets.push({x:0,y:0,w,h,action:()=>leave('title')})
 }
 if(screen==='ending'||screen==='opening')hud()
 if(screen==='ending'&&world&&world.game.outcome!=='VICTORIA'){
   const top=Math.max(h/2-8,h-sceneFrame*h/240)
   c.drawImage(sprite(0x79,3),Math.round(w/2)-16,Math.round(top))
   c.drawImage(sprite(0x7d,3),Math.round(w/2),Math.round(top))
 }
 if(screen==='opening'||screen==='closing')curtain()
 if(screen==='editor')editor()
 if(screen==='play'){
   hud()
   const x=w-36
   rect(x,10,24,22,'#100e2199')
   for(const a of [7,14])rect(x+a,15,3,12,white)
   targets.push({x,y:10,w:24,h:22,action:()=>goto('pause')})
 }
 if(screen==='result'&&world){
   rect(0,0,w,h,'#000')
   const game=world.game,won=game.outcome==='VICTORIA'
   const x=Math.round(w/2),y=Math.round(h/2)-121
   text(game.outcome,x,y,won?gold:'#fa6342',12,'center')
   text('STAGE '+number(),x,y+22,white,8,'center')
   text('I-PLAYER',x-86,y+40,'#fa6342')
   text(String(game.score),x+84,y+40,gold,8,'right')
   let start=32,count=0
   game.kills.forEach((amount,i)=>{
     const row=y+60+24*i
     c.drawImage(sprite(0x80+32*i,2),x+63,row)
     if(tally>=start){
       const seen=Math.min(amount,1+Math.floor((tally-start)/9))
       count+=seen
       text(String(seen*rules.points[i])+' PTS',x-9,row+4,white,8,'right')
       text(String(seen)+' <',x+52,row+4,white,8,'right')
     }
     start+=9*(amount+1)+21
   })
   if(count>lastCount){sound.play(19,20);lastCount=count}
   rect(x-86,y+157,172,1,white)
   if(tally>=start+9)text('TOTAL  '+count,x,y+165,white,8,'center')
   menu(x-58,y+194,[
     [won?'SIGUIENTE NIVEL':'REINTENTAR',()=>{const retro=world?.retro;play(true,retro,won)}],
     ['MENÚ PRINCIPAL',()=>leave('title')]])
 }
 if(screen==='pause'){
   rect(0,0,w,h,'#100e21dc')
   const x=Math.round(w/2)-74,y=Math.round(h/2)-77
   text('PAUSA',w/2,y,gold,16,'center')
   menu(x+15,y+35,[['CONTINUAR',()=>goto('play')],['EDITOR DE NIVELES',()=>leave('editor')],
     [document.fullscreenElement?'MODO VENTANA':'PANTALLA COMPLETA',full],
     [sound.muted?'SONIDO  OFF':'SONIDO  ON',()=>{sound.toggle();draw()}],['MENÚ PRINCIPAL',()=>leave('title')]])
   text(world?.retro?(touch?'DISCO PARA MOVER':'FLECHAS O WASD PARA MOVER'):touch?'IZQUIERDA MOVER · DESLIZA GIRAR':'WASD MOVER · RATÓN GIRAR',w/2,y+133,muted,8,'center')
   text(world?.game.combat?(touch?'BOTÓN AMARILLO PARA DISPARAR':'CLIC O ESPACIO PARA DISPARAR'):'EXPLORACIÓN',w/2,y+148,muted,8,'center')
 }
 if(message && performance.now()<until){
   rect(0,h-28,w,28,dark);text(message,w/2,h-18,gold,8,'center')
 }
 const label='Battle City · '+(choose?'Abrir copia .nes':screen)+' · Nivel '+number()
 if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label)
}
function pointer(e:PointerEvent){
 const x=e.clientX*w/innerWidth,y=e.clientY*h/innerHeight
 if(e.type==='pointerdown')mouseMode=e.pointerType==='mouse'
 const hit=document.pointerLockElement===canvas?undefined:targets.findLast(t=>x>=t.x&&x<t.x+t.w&&y>=t.y&&y<t.y+t.h)
 canvas.style.cursor=hit?'pointer':screen==='play'?'grab':'default'
 if(choose&&e.type==='pointerdown'){choose();return}
 if(!levels.length)return
 if(screen==='play'&&(!hit||fingers.has(e.pointerId))){control(e,x,y);return}
 if(hit){
   if(hit.index!==undefined && focus!==hit.index){focus=hit.index;draw()}
   if(e.type==='pointerdown')hit.action()
 }else if(screen==='editor' && x>=boardX&&x<boardX+208&&y>=boardY&&y<boardY+208){
   cell=Math.floor((y-boardY)/16)*13+Math.floor((x-boardX)/16)
   if(e.type==='pointerdown')painting=true
   if(cell!==162&&painting&&e.buttons)levels[level][cell]=e.buttons&2?13:brush
   draw()
 }
}
canvas.addEventListener('pointerdown',pointer)
canvas.addEventListener('pointermove',pointer)
window.onpointerup=window.onpointercancel=release
canvas.oncontextmenu=e=>e.preventDefault()
window.onkeydown=e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 const k=e.code
 if(k==='KeyM'&&!e.repeat){sound.toggle();draw();return}
 if(k==='KeyF'&&!e.repeat){full();return}
 if(choose&&!e.repeat&&(k==='Enter'||k==='Space')){choose();return}
 if(!levels.length)return
 if(k==='Space'||k.startsWith('Arrow'))e.preventDefault()
 if(e.repeat && ['Escape','Enter','KeyP'].includes(k))return
 if(screen==='title'&&sceneFrame<240){skipIntro();return}
 if(screen==='over'&&(k==='Enter'||k==='Space')){leave('title');return}
 if(screen==='stage'){
   if(k==='Escape')goto('title')
   if(k==='ArrowLeft'||k==='ArrowDown'||k==='KeyB')selectNumber(-1)
   if(k==='ArrowRight'||k==='ArrowUp'||k==='KeyA')selectNumber(1)
   if(k==='Enter'||k==='Space')play(true,retroChoice)
   return
 }
 if(k==='Escape'||k==='KeyP'){
   if(screen==='result')leave('title')
   else if(screen==='editor')goto('title')
   else if(screen==='play')goto('pause')
   else if(screen==='pause')goto('play')
   return
 }
 if(options.length){
   if(k==='ArrowDown'||k==='KeyS')focus=(focus+1)%options.length
   if(k==='ArrowUp'||k==='KeyW')focus=(focus+options.length-1)%options.length

   if(!e.repeat&&(k==='Enter'||k==='Space'))options[focus]()
 }else if(screen==='editor'){
   const step:Record<string,number>={ArrowDown:13,ArrowUp:-13,ArrowLeft:-1,ArrowRight:1}
   cell=(cell+(step[k]??0)+169)%169
   if(k==='KeyQ'||k==='KeyE')brush=order[(order.indexOf(brush)+(k==='KeyQ'?13:1))%14]
   if(cell!==162&&k==='Space')levels[level][cell]=brush
   if(cell!==162&&(k==='Delete'||k==='Backspace'))levels[level][cell]=13
   if(k==='KeyR'&&e.shiftKey)levels[level]=original[level].slice()
   if(k==='PageDown'||k==='PageUp')change(k==='PageUp'?-1:1)
   if(k==='Enter')play()
 }
 if(screen!=='play')draw()
}
window.onresize=resize
window.onblur=()=>{if(screen==='play')goto('pause')}
document.onfullscreenchange=resize
let choose:undefined|(()=>void)
function localCopy(){
 return new Promise<unknown>(resolve=>{
   const input=document.createElement('input')
   input.type='file'
   input.accept='.nes,.NES'
   choose=()=>input.click()
   input.onchange=async()=>{
     const file=input.files?.[0]
     if(!file)return
     input.value=''
     try{
       if(file.size!==24592)throw Error()
       const bytes=await file.arrayBuffer()
       const hash=await crypto.subtle.digest('SHA-256',bytes)
       if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')!==digest)throw Error()
       resolve(decodeCartridge(new Uint8Array(bytes)))
       choose=undefined
       message=''
     }catch{notify('COPIA NO COMPATIBLE')}
   }
   draw()
 })
}
async function loadData(){
 if(import.meta.env.MODE==='pages')return localCopy()
 const response=await fetch(document.querySelector<HTMLMetaElement>('#data')?.content ?? './local.json')
 if(!response.ok||!response.headers.get('content-type')?.includes('json'))return localCopy()
 return response.json()
}
async function start(){
 resize()
 const face=new FontFace('Arcade','url('+font+')')
 document.fonts.add(await face.load())
 const data:{scenery:{attributes:number[],palettes:number[]},presentation:Screens,ruins:number[],tracks:Track[],rules:Rules,bricks:number[][],waves:number[][],sprites:Record<number,number[]>,levels:number[][],tiles:number[][],eagle:number[],eaglePalette:number[]}=await loadData()
 if(!data.presentation||!data.scenery)throw Error('Vuelve a ejecutar npm run extract')
 sheets=makeScreens(data.presentation)
 sheets.scores(lastScore,best)
 sound.tracks=data.tracks
 rules=data.rules;waves=data.waves;sprite=spriteCache(data.sprites,rules.palettes)
 const nes:Record<number,string>={0x0f:'#000000',0x17:'#994e00',0x06:'#6c0600',0x00:'#666666',
   0x3c:'#a4e4fc',0x10:'#adadad',0x12:'#1c2cbb',0x29:'#80d329',0x09:'#287300',0x0b:'#154500',0x20:'#fff'}
 function emblem(colors:string[],pattern=data.eagle){
   const tile=document.createElement('canvas')
   tile.width=tile.height=16
   const ctx=tile.getContext('2d')!
   pattern.forEach((v,i)=>{
     if(!colors[v])return
     ctx.fillStyle=colors[v];ctx.fillRect(i%16,i>>4,1,1)
   })
   return tile
 }
 ruins=emblem(data.eaglePalette.map(code=>nes[code]),data.ruins)
 eagle=emblem(data.eaglePalette.map(code=>nes[code]))
 goldenEagle=emblem(['','#ae6018','#b44914','#ffcd48'])
 levels=data.levels
 original=structuredClone(levels)
 images=data.tiles.concat(data.bricks,[data.tiles[10],data.tiles[10]]).map((pixels,id)=>{
   const tile=document.createElement('canvas')
   tile.width=tile.height=16
   const ctx=tile.getContext('2d')!
   const terrain=id>=30?10:id>=14?4:id
   const bank=id>=30?id-29:0
   const offset=16*bank+data.scenery.attributes[terrain]*4
   pixels.forEach((v,i)=>{
     ctx.fillStyle=nes[data.scenery.palettes[offset+v]]
     ctx.fillRect(i%16,i>>4,1,1)
   })
   return tile
 })
 sceneStart=performance.now()
 animation=requestAnimationFrame(animate)
 draw()
}
start().catch(err=>{console.error(err);message='FALTAN DATOS · VER README';until=Infinity;draw()})
