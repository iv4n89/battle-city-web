/// <reference types="vite/client" />
import {Sound,type Track} from './sound'
import {classic,spriteCache,type Sprite} from './classic'
import type {Rules} from './match'
import {explore} from './world'
import {landscape} from './art'
import font from '@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2?inline'
import license from '@fontsource/press-start-2p/LICENSE?raw'

document.head.append(document.createComment(license))
const sound=new Sound()
const canvas=document.querySelector('canvas')!
const c=canvas.getContext('2d')!
const gold='#ffcc54', white='#fff2d6', dark='#100e21', muted='#baaec9'
const names=['Ladrillo derecho','Ladrillo inferior','Ladrillo izquierdo','Ladrillo superior','Ladrillo','Acero derecho','Acero inferior','Acero izquierdo','Acero superior','Acero','Agua','Bosque','Hielo','Vacío']
const palettes=[['#000','#a65425','#762710','#929292'],['#000','#c1efff','#888','#2858cb'],['#000','#80d329','#287300','#154500'],['#000','#777','#bbb','#fff']]
type Screen='result'|'title'|'editor'|'play'|'pause'
type Action=()=>void
type Target={x:number,y:number,w:number,h:number,action:Action,index?:number}
let screen:Screen='title', focus=0, level=0, brush=4, cell=84
let w=0,h=0,portrait=false,bg:HTMLCanvasElement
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
const number=()=>String(level+1).padStart(2,'0')
function resize(){
 portrait=innerWidth/innerHeight<1.32
 const scale=Math.min(innerWidth/(portrait?288:410),innerHeight/(portrait?444:270))
 w=canvas.width=Math.round(innerWidth/scale)
 h=canvas.height=Math.round(innerHeight/scale)
 c.imageSmoothingEnabled=false
 bg=landscape(w,h,portrait)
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
 if(tally<370)requestAnimationFrame(animateTally)
}
function goto(next:Screen){
 if(next==='pause'){sound.clear();sound.play(0)}
 if(next==='result'&&world){
   tally=lastCount=0;tallyStart=performance.now()
   requestAnimationFrame(animateTally)
   if(world.game.outcome==='VICTORIA')sound.clear()
   else{sound.clear();sound.play(7,24,25,26)}
 }
 screen=next;focus=0;message='';painting=false
 fingers.clear()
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
 world?.stop();world=undefined
 try{
   world=explore(document.body,levels[level],images,goldenEagle,combat,()=>{
     if(world?.game.outcome)goto('result')
     else{
       if(world?.game.combat)sound.motor(world.moving())
       draw()
     }
   },{rules,wave:waves[level],number:level+1},retro,sprite)
   if(previous){
     world.game.score=previous.score
     world.game.lives=previous.lives
     world.game.power=previous.power
   }
   if(combat){
     world.game.sound=id=>sound.play(id)
     sound.play(1,2,3)
   }
   goto('play')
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
function title(){
 c.drawImage(bg,0,0)
 const x=portrait?Math.round(w/2)-90:Math.round(w*.08)
 const y=portrait?Math.round(h*.49):Math.round(h/2)-102
 for(const [i,name] of ['BATTLE','CITY'].entries()){
   const top=y+44*i
   c.save();c.translate(x,top);c.scale(i?5.5:3.7,5)
   for(let j=4;j>=0;j--){
     c.save();c.translate(0,j/5)
     text(name,0,0,[i?gold:white,'#ff9944','#ce4f37','#702139',dark][j])
     c.restore()
   }
   c.restore()
 }
 if(!levels.length){text(message?'ERROR DE CARGA':'CARGANDO...',x,y+112);return}
 menu(x+23,y+109,[
   ['CLÁSICO 2D',()=>play(true,true)],
   ['JUGAR EN 3D',()=>play(true)],
   ['NIVEL  < '+number()+' >',()=>change(1)],
   ['EDITOR DE NIVELES',()=>goto('editor')],
   [document.fullscreenElement?'MODO VENTANA':'PANTALLA COMPLETA',full]
 ])
 targets.push({x:x+73,y:y+145,w:20,h:19,action:()=>change(-1),index:2})
 if(!portrait){
   text(touch?'TOCA PARA ELEGIR':'W/S ELEGIR  ENTER ACEPTAR',x,h-18,muted)
   if(!touch)text('F PANTALLA COMPLETA',w-14,h-18,muted,8,'right')
 }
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
const fingers=new Map<number,{kind:'move'|'aim'|'fire',last:number}>()
function control(e:PointerEvent,x:number,y:number){
 if(!world)return
 const {game,input}=world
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
 }else if(finger.kind==='aim'&&!world.retro){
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
   classic(pixels,game,levels[level],images,eagle,sprite)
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
   text(String(game.lives-1),side+12,y+122,dark)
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
   if(game.shield>0){
     rect(cx-84,h-79,168,18,'#100e21bd')
     text(game.lives===3?'DEFIENDE LA BASE':'ESCUDO ACTIVO',cx,h-74,'#63ffde',8,'center')
   }
   if(game.lives<3&&game.shield>2.65)rect(0,0,w,h,'#ff442231')
 }
 if(touch){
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
 if(screen==='title')title()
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
     [won?'SIGUIENTE NIVEL':'REINTENTAR',()=>{const retro=world?.retro;if(won)change(1);play(true,retro,won)}],
     ['MENÚ PRINCIPAL',()=>leave('title')]])
 }
 if(screen==='pause'){
   rect(0,0,w,h,'#100e21dc')
   const x=Math.round(w/2)-74,y=Math.round(h/2)-77
   text('PAUSA',w/2,y,gold,16,'center')
   menu(x+15,y+35,[['CONTINUAR',()=>goto('play')],['EDITOR DE NIVELES',()=>leave('editor')],
     [document.fullscreenElement?'MODO VENTANA':'PANTALLA COMPLETA',full],
     [sound.muted?'SONIDO  OFF':'SONIDO  ON',()=>{sound.toggle();draw()}],['MENÚ PRINCIPAL',()=>leave('title')]])
   text(world?.retro?(touch?'DISCO PARA MOVER':'FLECHAS O WASD PARA MOVER'):touch?'IZQUIERDA MOVER · DESLIZA GIRAR':'WASD  MOVER     < >  GIRAR',w/2,y+133,muted,8,'center')
   text(world?.game.combat?(touch?'BOTÓN AMARILLO PARA DISPARAR':'CLIC O ESPACIO PARA DISPARAR'):'EXPLORACIÓN',w/2,y+148,muted,8,'center')
 }
 if(message && performance.now()<until){
   rect(0,h-28,w,28,dark);text(message,w/2,h-18,gold,8,'center')
 }
 const label='Battle City · '+screen+' · Nivel '+number()
 if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label)
}
function pointer(e:PointerEvent){
 const x=e.clientX*w/innerWidth,y=e.clientY*h/innerHeight
 const hit=targets.findLast(t=>x>=t.x&&x<t.x+t.w&&y>=t.y&&y<t.y+t.h)
 canvas.style.cursor=hit?'pointer':screen==='play'?'grab':'default'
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
 if(!levels.length)return
 if(k==='Space'||k.startsWith('Arrow'))e.preventDefault()
 if(e.repeat && ['Escape','Enter','KeyP'].includes(k))return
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
   if(screen==='title'&& (k==='ArrowLeft'||k==='ArrowRight'))change(k==='ArrowLeft'?-1:1)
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
async function start(){
 resize()
 const face=new FontFace('Arcade','url('+font+')')
 document.fonts.add(await face.load())
 const response=await fetch(document.querySelector<HTMLMetaElement>('#data')?.content ?? './local.json')
 if(!response.ok || !response.headers.get('content-type')?.includes('json'))throw Error('Datos ausentes')
 const data:{tracks:Track[],rules:Rules,bricks:number[][],waves:number[][],sprites:Record<number,number[]>,levels:number[][],tiles:number[][],eagle:number[],eaglePalette:number[]}=await response.json()
 if(!data.tracks)throw Error('Vuelve a ejecutar npm run extract')
 sound.tracks=data.tracks
 rules=data.rules;waves=data.waves;sprite=spriteCache(data.sprites,rules.palettes)
 const nes:Record<number,string>={0x0f:'#000000',0x17:'#994e00',0x06:'#6c0600',0x00:'#666666'}
 function emblem(colors:string[]){
   const tile=document.createElement('canvas')
   tile.width=tile.height=16
   const ctx=tile.getContext('2d')!
   data.eagle.forEach((v,i)=>{
     if(!colors[v])return
     ctx.fillStyle=colors[v];ctx.fillRect(i%16,i>>4,1,1)
   })
   return tile
 }
 eagle=emblem(data.eaglePalette.map(code=>nes[code]))
 goldenEagle=emblem(['','#ae6018','#b44914','#ffcd48'])
 levels=data.levels
 original=structuredClone(levels)
 images=data.tiles.concat(data.bricks).map((pixels,id)=>{
   const tile=document.createElement('canvas')
   tile.width=tile.height=16
   const ctx=tile.getContext('2d')!
   pixels.forEach((v,i)=>{
     ctx.fillStyle=palettes[id>=14||id<5?0:id<10?3:id===10?1:id===11?2:3][v]
     ctx.fillRect(i%16,i>>4,1,1)
   })
   return tile
 })
 draw()
}
start().catch(err=>{console.error(err);message='FALTAN DATOS · VER README';until=Infinity;draw()})
