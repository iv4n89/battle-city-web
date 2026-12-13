/// <reference types="vite/client" />
import {connectRoom} from './online'
import {Construction,blankMap,padKeys} from './construction'
import {heading,touchLayout} from './aim'
import {terrainPixels} from './scenery'
import {makeDemo,demoFrames} from './demo'
import {makeHud} from './hud'
import {tallyAt} from './tally'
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
type Screen='online'|'demo'|'record'|'closing'|'opening'|'stage'|'ending'|'over'|'result'|'title'|'editor'|'play'|'pause'
type Action=()=>void
type Target={x:number,y:number,w:number,h:number,action:Action,index?:number}
let screen:Screen='title', focus=0, level=0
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
let demo:ReturnType<typeof makeDemo>
let recordImages:HTMLCanvasElement[]
let recordFrames=0
let nes:Record<number,string>
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let classicHud:ReturnType<typeof makeHud>
let pauseOptions=false
let endingFrames=0
let tally=0
let tallyStart=0,lastCount=0
function animateTally(now:number){
 if(screen!=='result'||!world)return
 const elapsed=Math.floor((now-tallyStart)*60/1000)
 if(elapsed!==tally){tally=elapsed;draw()}
 const {end}=tallyAt(world.game.kills,tally,world.game.second?.kills)
 if(tally<end)animation=requestAnimationFrame(animateTally)
 else if(world.game.outcome!=='VICTORIA')goto('over')
 else play(true,world.retro,true)
}
function goto(next:Screen,remote=false){
 if(next==='title'||next==='editor')disconnect()
 // The host serializes pause requests against the end of the stage.
 if(room&&((screen==='play'&&next==='pause')||(screen==='pause'&&next==='play'))){
   if(room.pads.host||!remote)room.pause(next==='pause')
   if(!room.pads.host&&!remote)return
 }
 cancelAnimationFrame(animation)
 sceneStart=performance.now()
 sceneFrame=next==='title'?240:0
 if(next==='title'){
   sceneStart-=4000
   sheets.scores(lastScore,best,lastScore2)
 }
 if(next==='editor'){cursor=new Construction();pad=0}
 if(next==='ending'&&world){
   endingFrames=world.game.beginEnding()
   record=best
   sound.clear()
   if(world.game.outcome!=='VICTORIA')sound.play(7,world.game.lives?11:8)
 }
 if(next==='over'){sound.clear();sound.play(24,25,26)}
 if(next==='record'){
   sound.clear();sound.play(21,22,23)
   recordImages=sheets.highScore(best,nes)
   recordFrames=sound.tracks[21].notes.reduce((sum,n)=>sum+n[0],0)
 }
 if(['editor','title','demo','record','closing','opening','ending','over'].includes(next))animation=requestAnimationFrame(animate)
 pauseOptions=false
 if(next==='pause'){
   sound.pause(true)
   if(world?.retro)animation=requestAnimationFrame(animate)
 }else if(screen==='pause'&&next==='play')sound.pause(false)
 if(next==='result'&&world){
   lastScore=world.game.score
   lastScore2=world.game.second?.score
   if(world.game.outcome!=='VICTORIA')best=Math.max(best,lastScore,lastScore2??0)
   tally=lastCount=0;tallyStart=performance.now()
   animation=requestAnimationFrame(animateTally)
   sound.clear()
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
 const constructed=!advance&&(world?.game.stage.constructed??(screen==='editor'?custom:prepared))
 if(combat)prepared=false
 const previous=advance?world?.game:undefined
 const round=previous?campaign(previous.round).next:constructed?1:world?.game.round??level+1
 const {map,difficulty}=campaign(round)
 level=map
 world?.stop();world=undefined
 try{
   world=explore(document.body,constructed?construction:levels[level],images,goldenEagle,combat,()=>{
     if(world?.game.outcome)goto('ending')
     else{
       if(world?.game.combat)sound.motor(world.moving())
       draw()
     }
   },{rules,wave:waves[difficulty-1],number:difficulty,round,constructed,coop:combat&&coop&&(retro||!!room)},retro,sprite,room?.pads)
   if(previous)world.game.inherit(previous)
   if(combat){
     world.game.sound=id=>sound.play(id)
     sound.play(1,2,3)
   }
   goto(combat?'opening':'play')
 }
 catch(err){console.error(err);goto('title');notify(err instanceof Error && err.message.startsWith('Deja')?'DEJA UNA CASILLA LIBRE':'WEBGL 2 NO DISPONIBLE')}
}
let cursor=new Construction(),pad=0
let custom=true,covered=false,prepared=false,hasMap=false
let construction=blankMap()
const editMap=()=>custom?construction:levels[level]
function paint(id:number){
 if(cursor.cell===162){
   if(!custom)return
   covered=true
 }
 editMap()[cursor.cell]=id
}
function editTick(){
 if(cursor.tick(pad))paint(cursor.brush)
}
function tapPiece(button:number){
 if(cursor.tick(button))paint(cursor.brush)
 cursor.tick(0)
 draw()
}
function restoreMap(){
 if(custom){construction=blankMap();covered=false}
 else levels[level]=original[level].slice()
 draw()
}
function finishEditor(){
 prepared=custom
 if(custom){hasMap=true;level=0;covered=false;construction[162]=13}
 goto('title')
}
function change(step:number){
 const index=((custom?0:level+1)+step+36)%36
 custom=index===0
 level=Math.max(0,index-1)
 cursor=new Construction()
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
let coop=false,lastScore2:number|undefined
let retroChoice=true,lastScore=0,best=20000,record=20000
let sceneStart=0,sceneFrame=0,animation=0
function animate(now:number){
 animation=0
 const frame=Math.max(screen==='title'&&sceneFrame>=240?240:0,Math.floor((now-sceneStart)*60/1000))
 if(screen==='title'){
   if(frame>=240+640){goto('demo');return}
   if(frame>>2!==sceneFrame>>2||frame<241){sceneFrame=frame;draw()}
 }else if(screen==='editor'){
   const redraw=!!pad||((frame^sceneFrame)&16)
   for(let i=Math.max(sceneFrame,frame-60);i<frame&&pad;i++)editTick()
   sceneFrame=frame
   if(redraw)draw()
 }else if(screen==='demo'||screen==='record'){
   if(frame>=(screen==='demo'?demoFrames:recordFrames)){leave('title');return}
   if(frame!==sceneFrame){sceneFrame=frame;draw()}
 }else if(screen==='closing'&&frame>=16){goto('stage');return}
 else if(screen==='opening'&&frame>=16){goto('play');return}
 else if(screen==='pause'&&world?.retro&&!pauseOptions){
   const start=world.game.frame
   if(((start+frame)>>4)!==((start+sceneFrame)>>4)){sceneFrame=frame;draw()}
 }
 else if(screen==='ending'){
   const game=world!.game
   for(let i=sceneFrame;i<Math.min(frame,endingFrames);i++)game.endingTick()
   if(frame>=endingFrames){goto('result');return}
   world!.render()
   sceneFrame=frame
   draw()
 }else if(screen==='over'){
   if(frame>=108){finishOver();return}
 }
 else if(screen==='opening'||screen==='closing'){sceneFrame=frame;draw()}
 else return
 animation=requestAnimationFrame(animate)
}
function finishOver(){
 leave(Math.max(lastScore,lastScore2??0)>record?'record':'title')
}
function selectStage(retro:boolean,two=false){
 coop=two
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
 options=[()=>selectStage(true),()=>selectStage(true,true),()=>{custom=true;goto('editor')},()=>selectStage(false)]
 options.forEach((action,index)=>targets.push({x:x+52*scale,y:y+(132+16*index)*scale,w:162*scale,h:16*scale,action,index}))
 const left=w-29,top=10
 for(const a of [0,1])for(const b of [0,1]){
   rect(left+a*10,top+b*13,5,2,muted)
   rect(left+a*13,top+b*10,2,5,muted)
 }
 targets.push({x:w-42,y:0,w:42,h:38,action:full})
}
let room:ReturnType<typeof connectRoom>|undefined
let lobby:'choose'|'digits'|'waiting'|'connecting'='choose'
let roomCode=''
let online3D=false
function toggleView(){
 online3D=!online3D
 draw()
}
function disconnect(){
 room?.close()
 room=undefined
}
function online(){
 disconnect()
 lobby='choose'
 roomCode=''
 goto('online')
}
function join(code:string){
 sound.unlock()
 lobby='connecting'
 draw()
 try{
   room=connectRoom(level,code,{
     waiting(id){roomCode=id;lobby='waiting';draw()},
     start(stage){
       level=stage;prepared=false;coop=true
       play(true,!online3D)
     },
     pause(paused){
       if((screen==='play'||screen==='opening')&&paused)goto('pause',true)
       else if(screen==='pause'&&!paused)goto('play',true)
     },
     error(reason){
       if(screen==='over'||(screen==='result'&&world?.game.outcome!=='VICTORIA')){disconnect();return}
       if(screen==='online')online()
       else leave('title')
       notify(reason)
     }
   })
 }catch{online();notify('WEBRTC NO DISPONIBLE')}
}
function enterDigit(d:string){
 if(d==='<')roomCode=roomCode.slice(0,-1)
 else if(d==='OK'){
   if(roomCode.length===8)join(roomCode)
   return
 }else if(roomCode.length<8)roomCode+=d
 draw()
}
function drawRoom(){
 const x=w/2,y=h/2
 rect(0,0,w,h,'#000')
 text('2 PLAYER ONLINE',x,y-113,gold,12,'center')
 if(lobby==='choose'){
   text('STAGE '+number(),x,y-89,white,9,'center')
   const view=online3D?'3D':'2D'
   button('MI VISTA   < '+view+' >',x-84,y-69,168,toggleView)
   text(online3D?(touch?'FLECHAS CURVAS PARA GIRAR':'W/S MARCHA   A/D GIRO'):'TABLERO CLÁSICO',x,y-45,muted,7,'center')
   menu(x-61,y-22,[['CREAR SALA',()=>join('')],['UNIRSE CON CÓDIGO',()=>{lobby='digits';draw()}],['VOLVER',()=>goto('stage')]])
   text('I  AMARILLO    II  VERDE',x,y+47,white,8,'center')
   text('CADA JUGADOR ELIGE SU VISTA',x,y+61,muted,7,'center')
   text('WEBRTC · PEERJS · STUN GOOGLE',x,y+76,muted,7,'center')
   text('JUEGA CON GENTE DE CONFIANZA',x,y+90,muted,7,'center')
   return
 }
 if(lobby==='digits'){
   text(roomCode.padEnd(8,'-'),x,y-79,white,16,'center')
   ;['1','2','3','4','5','6','7','8','9','<','0','OK'].forEach((d,i)=>{
     const left=x-87+i%3*60,top=y-50+Math.floor(i/3)*34
     rect(left,top,54,30,'#382b49')
     text(d,left+27,top+10,d==='OK'?gold:white,10,'center')
     targets.push({x:left,y:top,w:54,h:30,action:()=>enterDigit(d)})
   })
 }else if(lobby==='waiting'){
   text('COMPARTE ESTE CÓDIGO',x,y-62,white,9,'center')
   text(roomCode,x,y-28,gold,22,'center')
   text('ESPERANDO AL JUGADOR II',x,y+22,white,8,'center')
   text('STAGE '+number()+'   ·   '+(online3D?'3D':'2D'),x,y+48,muted,8,'center')
 }else text('CONECTANDO...',x,y-12,white,10,'center')
 button('CANCELAR',x-56,y+96,112,online)
}

function stage(){
 rect(0,0,w,h,'#747474')
 const x=Math.round(w/2),y=Math.round(h/2)
 if(!retroChoice){
   text('1 PLAYER 3D',x,y-83,'#000',10,'center')
   text(touch?'ARRIBA / ABAJO   MARCHA':'W / S   AVANZAR Y RETROCEDER',x,y-58,'#000',8,'center')
   text(touch?'IZQ / DER   GIRO DE 90°':'A / D   GIRAR 90° POR TOQUE',x,y-42,'#000',8,'center')
 }else if(coop){
   text('2 PLAYERS',x,y-83,'#000',10,'center')
   text(touch?'I   IZQUIERDA':'I   WASD + ESPACIO',x,y-58,'#000',8,'center')
   text(touch?'II  DERECHA':'II  FLECHAS + INTRO',x,y-42,'#000',8,'center')
 }
 if(prepared)text('CONSTRUCTION',x,y-4,'#000',8,'center')
 else c.drawImage(sheets.stageLabel(level+1),x-36,y-4)
 for(const dir of [-1,1]){
   const left=x+dir*62
   text(dir<0?'<':'>',left,y-4,(dir<0?prepared||(!hasMap&&!level):level===34)?'#555':'#000',8,'center')
   targets.push({x:left-20,y:y-18,w:40,h:36,action:()=>selectNumber(dir)})
 }
 text(coop?'START LOCAL':'START',x,y+38,'#000',8,'center')
 if(coop)button(touch?'ONLINE':'ONLINE  [O]',x-62,y+59,124,online)
 text('MENÚ',x,y+(coop?95:76),'#202020',8,'center')
 targets.push({x:x-48,y:y-18,w:96,h:74,action:()=>play(true,retroChoice)})
 targets.push({x:x-40,y:y+(coop?84:64),w:80,h:32,action:()=>goto('title')})
}
function selectNumber(delta:number){
 const index=Math.max(hasMap?-1:0,Math.min(34,(prepared?-1:level)+delta))
 prepared=index===-1
 level=Math.max(0,index)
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
 rect(0,0,w,h,'#000')
 const left=Math.round((w-(portrait?256:400))/2)
 const top=Math.max(0,Math.round((h-(portrait?424:240))/2))
 boardX=left+16;boardY=top+16
 rect(left,top,256,240,'#666')
 rect(boardX,boardY,208,208,'#000')
 const {cell,brush}=cursor
 editMap().forEach((id,i)=>{
   const x=boardX+i%13*16,y=boardY+Math.floor(i/13)*16
   if(id===14||id===15)c.drawImage(images[4],0,0,8,8,x+(id===14?8:0),y+8,8,8)
   else c.drawImage(images[id],x,y)
 })
 if(!custom||!covered)c.drawImage(eagle,boardX+96,boardY+192)
 if(reduced.matches||(sceneFrame&16))c.drawImage(sprite(0,0),boardX+cell%13*16,boardY+Math.floor(cell/13)*16+1)
 const tx=left+(portrait?24:262),ty=top+(portrait?249:0)
 const cols=portrait?7:5,step=portrait?30:28,width=cols*step-4
 function key(label:string,x:number,y:number,size:number,action:Action){
   rect(x,y,size,20,'#666')
   text(label,x+size/2,y+6,'#fff',8,'center')
   targets.push({x,y,w:size,h:20,action})
 }
 key('<',tx,ty,24,()=>change(-1))
 key('>',tx+width-24,ty,24,()=>change(1))
 text(custom?'CONSTRUCTION':'MAPA '+number(),tx+width/2,ty+6,gold,portrait?8:6,'center')
 for(let id=0;id<14;id++){
   const x=tx+id%cols*step,y=ty+28+Math.floor(id/cols)*step
   rect(x,y,step-4,step-4,brush===id?gold:'#666')
   rect(x+2,y+2,step-8,step-8,'#000')
   c.drawImage(images[id],x+4,y+4,step-12,step-12)
   targets.push({x,y,w:step-4,h:step-4,action:()=>{cursor.brush=id;cursor.placed=false;draw()}})
 }
 const row=ty+30+Math.ceil(14/cols)*step
 text(names[brush].toUpperCase(),tx+width/2,row,'#fff',portrait?8:7,'center')
 const half=width/2-2
 key('A  +',tx,row+16,half,()=>tapPiece(1))
 key('B  -',tx+half+4,row+16,half,()=>tapPiece(2))
 key('START',tx,row+41,half,finishEditor)
 key('VER 3D',tx+half+4,row+41,half,()=>play())
 key('RESTAURAR',tx,row+66,width,restoreMap)
 if(!portrait)text('A/B PIEZA',tx+width/2,row+102,muted,8,'center')
}
const touch=navigator.maxTouchPoints>0
type Finger={second:boolean,fire:boolean,x:number,z:number}
const fingers=new Map<number,Finger>()
function syncPad(second:boolean){
 if(!world)return
 const pad=second?world.input2:world.input
 pad.x=pad.z=0
 pad.fire=false
 for(const finger of fingers.values()){
   if(finger.second!==second)continue
   if(finger.fire)pad.fire=true
   else if(finger.x||finger.z){pad.x=finger.x;pad.z=finger.z}
 }
}
function control(e:PointerEvent,x:number,y:number){
 if(!world)return
 const {game}=world
 const duo=!!game.second&&!room
 const mouse=e.pointerType==='mouse'
 const finger=fingers.get(e.pointerId)
 const second=finger?.second??(duo&&!mouse&&x>w/2)
 const {buttons,step,fx,fy}=touchLayout(w,h,portrait,duo,second)
 const button=buttons.find(b=>Math.abs(x-b.cx)<=step/2&&Math.abs(y-b.cy)<=step/2)
 if(e.type==='pointerdown'){
   const fire=game.combat&&(mouse?e.button===0:Math.hypot(x-fx,y-fy)<(duo?26:35))
   if(!fire&&(mouse||!button))return
   canvas.setPointerCapture(e.pointerId)
   fingers.set(e.pointerId,{second,fire,x:button?.x??0,z:button?.z??0})
   if(!world.retro&&button?.x&&!fire)world.requestTurn(button.x)
   if(fire)(second?world.input2:world.input).tap=true
 }else if(finger&&!finger.fire){
   if(!world.retro&&button?.x&&button.x!==finger.x)world.requestTurn(button.x)
   finger.x=button?.x??0;finger.z=button?.z??0
 }else return
 syncPad(second)
}
function release(e:PointerEvent){
 painting=false
 const finger=fingers.get(e.pointerId)
 if(!finger)return
 fingers.delete(e.pointerId)
 syncPad(finger.second)
}
function hud(){
 if(!world)return
 const {game,input}=world
 const cx=Math.round(w/2),cy=Math.round(h/2)
 function disc(x:number,y:number,r:number,color:string){
   c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
 }
 // Both views draw the same live board, without advancing the simulation.
 if(world.retro||game.combat)
   classic(pixels,game,game.terrain,images,game.outcome==='BASE DESTRUIDA'?ruins:eagle,sprite)
 if(world.retro){
   const kind=screen==='pause'?'pause':screen==='ending'&&game.outcome!=='VICTORIA'?'ending':undefined
   const frame=classicHud(field,game.reserve,game.lives,game.round,kind,sceneFrame+(kind==='pause'?game.frame:0),game.second?.lives)
   const available=h-(portrait&&touch?122:0)
   const scale=Math.min(available/240,(w-(portrait?0:touch?(w<480?204:226):104))/256)
   const width=Math.round(256*scale),height=Math.round(240*scale)
   rect(0,0,w,h,'#666')
   c.drawImage(frame,Math.round((w-width)/2),Math.round((available-height)/2),width,height)
   if(room)text(room.pads.host?'I':'II',12,12,room.pads.host?gold:'#80d329',10)
 }else if(game.combat){
   // Exactly half resolution keeps every 8×8 tile on a 4×4 pixel grid.
   const size=field.width/2
   rect(8,8,size+6,size+6,'#666')
   c.drawImage(field,11,11,size,size)
   const pilot=world.viewer()
   const stats=size+18
   rect(stats,8,124,34,'#100e21ce')
   text('VIDAS '+pilot.lives+' '+pilot.score,stats+6,14,pilot.shield>0?'#64ffe2':gold)
   text('ENEMIGOS '+(game.reserve+game.bots.length),stats+6,28)
   // The map stays north-up. This arrow follows the camera through each turn.
   const yaw=pilot.drive.angle(pilot.player.yaw)
   rect(stats,44,74,20,'#100e21ce')
   c.save()
   c.translate(stats+10,54)
   c.rotate(-yaw)
   for(let i=0;i<4;i++)rect(-i*2-1,-7+i*2,4*i+2,2,gold)
   rect(-2,1,4,6,gold)
   c.restore()
   text(['NORTE','OESTE','SUR','ESTE'][heading(yaw)],stats+22,50,gold)
   if(room){
     const spectating=pilot!==world.local
     rect(stats,66,124,18,'#100e21ce')
     text((spectating?'VIENDO A ':'JUGADOR ')+(pilot.slot?'II':'I'),stats+6,71,pilot.slot?'#80d329':gold)
   }
   if(!pilot.drive.turning){
     for(const d of [-9,4]){
       rect(cx+d,cy,6,2,white);rect(cx,cy+d,2,6,white)
     }
     rect(cx,cy,2,2,gold)
   }
   if(pilot.recovery){
     rect(0,0,w,h,'#0009')
     if(pilot.star)c.drawImage(sprite(pilot.star,3),cx-16,cy-16,32,32)
   }
   if(pilot.stun&&pilot.active){
     const top=touch&&w<410?h-144:h-79
     rect(cx-72,top,144,21,'#100e21ce')
     text('INMOVILIZADO',cx,top+4,gold,8,'center')
     rect(cx-66,top+15,Math.ceil(132*pilot.stun/200),2,gold)
   }else if(pilot.shield>0){
     const top=touch&&w<410?h-144:h-79
     rect(cx-84,top,168,18,'#100e21bd')
     text(pilot.lives===3?'DEFIENDE LA BASE':'ESCUDO ACTIVO',cx,top+5,'#63ffde',8,'center')
   }
   if(pilot.lives<3&&pilot.shield>2.65)rect(0,0,w,h,'#ff442231')
 }
 if(touch&&screen==='play'){
   const duo=!!game.second&&!room
   for(const second of duo?[false,true]:[false]){
     const pad=second?world.input2:input,color=second?'#80d329':gold
     const {buttons,step,fx,fy}=touchLayout(w,h,portrait,duo,second)
     for(const {cx,cy,x,z} of buttons){
       const pressed=pad.x===x&&pad.z===z
       const r=step/2-1
       rect(cx-r,cy-r,r*2,r*2,'#090911')
       rect(cx-r+2,cy-r+2,r*2-4,r*2-4,pressed?color:'#353446')
       if(!pressed)rect(cx-r+2,cy-r+2,r*2-4,2,'#65647a')
       const ink=pressed?dark:duo?color:white
       if(x&&!world.retro){
         // Bent arrows distinguish quarter-turns from the classic D-pad.
         rect(cx-6,cy-5,12,4,ink)
         rect(cx-x*6-2,cy-5,4,13,ink)
         for(let i=0;i<4;i++)rect(cx+x*(9-i*2)-1,cy-4-i*2,2,4*i+2,ink)
         continue
       }
       for(let i=0;i<5;i++){
         const offset=8-i*2
         if(x)rect(cx+x*offset-1,cy-i*2-1,2,4*i+2,ink)
         else rect(cx-i*2-1,cy+z*offset-1,4*i+2,2,ink)
       }
       rect(cx-x*4-3,cy-z*4-3,6,6,ink)
     }
     if(!game.combat)continue
     disc(fx,fy,duo?25:29,dark)
     disc(fx,fy,duo?21:23,pad.fire?white:color)
     if(duo)text(second?'II':'I',fx,fy-5,dark,10,'center')
     else{
       disc(fx,fy,12,dark);disc(fx,fy,8,pad.fire?white:gold)
       rect(fx-1,fy-16,2,32,dark);rect(fx-16,fy-1,32,2,dark)
     }
   }
 }
}

function draw(){
 targets=[];options=[]
 c.clearRect(0,0,w,h)
 if(screen==='title'||screen==='closing')title()
 if(screen==='stage')stage()
 if(screen==='online')drawRoom()
 if(screen==='over'||screen==='demo'||screen==='record'){
   rect(0,0,w,h,'#000')
   const scale=Math.min(w/256,h/240)
   const image=screen==='demo'?demo(sceneFrame):screen==='record'?recordImages[reduced.matches?3:sceneFrame&3]:sheets.over
   c.drawImage(image,(w-256*scale)/2,(h-240*scale)/2,256*scale,240*scale)
   targets.push({x:0,y:0,w,h,action:screen==='over'?finishOver:()=>leave('title')})
 }
 if(screen==='ending'||screen==='opening')hud()
 if(screen==='ending'&&world&&!world.retro&&world.game.outcome!=='VICTORIA'){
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
   const {rows,sounds,total,other,total2,bonusAt}=tallyAt(game.kills,tally,game.second?.kills)
   if(game.second&&tally>=bonusAt&&!game.bonusWinner){
     game.finishTally()
     if(game.bonusWinner)sound.play(27)
   }
   if(sounds>lastCount){sound.play(19,20);lastCount=sounds}
   const scale=Math.min(w/256,h/240)
   const x=Math.round(w/2),y=Math.round(h/2-120*scale)
   c.drawImage(sheets.results(tally,game.round,record,game.score,rows,rules.points,total,sprite,
     game.second?{score:game.second.score,rows:other,total:total2,bonus:game.bonusWinner?.slot}:undefined),
     Math.round(x-128*scale),y,256*scale,240*scale)
   if(!game.second)menu(x-58,Math.round(y+204*scale),[
     [won?'SIGUIENTE NIVEL':'REINTENTAR',()=>{const retro=world?.retro;play(true,retro,won)}],
     ['MENÚ PRINCIPAL',()=>leave('title')]])
 }
 if(screen==='pause'&&world?.retro&&!pauseOptions){
   hud()
   const resume=()=>goto('play')
   targets.push({x:0,y:0,w,h,action:resume})
   button('MENÚ',w-50,36,46,()=>{pauseOptions=true;draw()})
   rect(w-36,10,24,22,'#100e2199')
   for(let i=0;i<6;i++)rect(w-28+i*2,15+i,2,12-2*i,white)
 }else if(screen==='pause'){
   rect(0,0,w,h,'#100e21dc')
   const x=Math.round(w/2)-74,y=Math.round(h/2)-77
   text('PAUSA',w/2,y,gold,16,'center')
   menu(x+15,y+35,[['CONTINUAR',()=>goto('play')],['EDITOR DE NIVELES',()=>{custom=!!world?.game.stage.constructed;leave('editor')}],
     [document.fullscreenElement?'MODO VENTANA':'PANTALLA COMPLETA',full],
     [sound.muted?'SONIDO  OFF':'SONIDO  ON',()=>{sound.toggle();draw()}],['MENÚ PRINCIPAL',()=>leave('title')]])
   text(world&&!world.retro?(touch?'ARRIBA / ABAJO MARCHA · LADOS GIRO':'W/S MARCHA · A/D GIRO DE 90°'):world?.game.second&&!room?(touch?'I  CONTROLES IZQUIERDOS':'I  WASD + ESPACIO'):(touch?'FLECHAS PARA MOVER':'FLECHAS O WASD PARA MOVER'),w/2,y+133,muted,8,'center')
   text(world?.game.second&&!room?(touch?'II  CONTROLES DERECHOS':'II  FLECHAS + INTRO'):world?.game.combat?(touch?'BOTÓN AMARILLO PARA DISPARAR':'CLIC O ESPACIO PARA DISPARAR'):'EXPLORACIÓN',w/2,y+148,muted,8,'center')
 }
 if(message && performance.now()<until){
   rect(0,h-28,w,28,dark);text(message,w/2,h-18,gold,8,'center')
 }
 const label='Battle City · '+screen+' · Nivel '+number()+(room&&world?' · '+(world.retro?'2D':'3D')+' · P'+(world.local.slot+1):'')+(screen==='online'?' · '+lobby+' '+roomCode:'')
 if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label)
}
function pointer(e:PointerEvent){
 const x=e.clientX*w/innerWidth,y=e.clientY*h/innerHeight
 const hit=targets.findLast(t=>x>=t.x&&x<t.x+t.w&&y>=t.y&&y<t.y+t.h)
 canvas.style.cursor=hit?'pointer':screen==='play'?'none':'default'
 if(!levels.length)return
 if(screen==='play'&&(!hit||fingers.has(e.pointerId))){control(e,x,y);return}
 if(hit){
   if(hit.index!==undefined && focus!==hit.index){focus=hit.index;if(screen==='title')sceneStart=performance.now()-4000;draw()}
   if(e.type==='pointerdown')hit.action()
 }else if(screen==='editor' && x>=boardX&&x<boardX+208&&y>=boardY&&y<boardY+208){
   if(e.type==='pointerdown')painting=true
   if(!painting)return
   cursor.cell=Math.floor((y-boardY)/16)*13+Math.floor((x-boardX)/16)
   cursor.placed=false
   if(e.buttons)paint(e.buttons&2?13:cursor.brush)
   draw()
 }
}
canvas.addEventListener('pointerdown',pointer)
canvas.addEventListener('pointermove',pointer)
canvas.addEventListener('lostpointercapture',release)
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
 if(screen==='title'&&sceneFrame<240){skipIntro();return}
 if(screen==='demo'||screen==='record'){leave('title');return}
 if(screen==='over'&&(k==='Enter'||k==='Space')){finishOver();return}
 if(screen==='title')sceneStart=performance.now()-4000
 if(screen==='online'){
   if(k==='Escape'){if(lobby==='choose')goto('stage');else online();return}
   if(lobby==='digits'){
     if(/^[0-9]$/.test(e.key))enterDigit(e.key)
     if(k==='Backspace')enterDigit('<')
     if(k==='Enter')enterDigit('OK')
     return
   }
   if(lobby!=='choose')return
   if(k==='ArrowLeft'||k==='ArrowRight'||k==='KeyV'){if(!e.repeat)toggleView();return}
 }
 if(screen==='stage'){
   if(coop&&k==='KeyO'){online();return}
   if(k==='Escape')goto('title')
   if(k==='ArrowLeft'||k==='ArrowDown'||k==='KeyB')selectNumber(-1)
   if(k==='ArrowRight'||k==='ArrowUp'||k==='KeyA')selectNumber(1)
   if(k==='Enter'||k==='Space')play(true,retroChoice)
   return
 }
 if(k==='Escape'||k==='KeyP'){
   if(screen==='result')leave('title')
   else if(screen==='editor'){prepared=false;goto('title')}
   else if(screen==='play')goto('pause')
   else if(screen==='pause')goto('play')
   return
 }
 if(screen==='pause'&&world?.retro&&!pauseOptions){
   if(!e.repeat&&(k==='Enter'||k==='Space')){goto('play');return}
   if(['ArrowDown','ArrowUp','KeyS','KeyW'].includes(k)){pauseOptions=true;draw();return}
 }
 if(options.length){
   if(k==='ArrowDown'||k==='KeyS')focus=(focus+1)%options.length
   if(k==='ArrowUp'||k==='KeyW')focus=(focus+options.length-1)%options.length

   if(!e.repeat&&(k==='Enter'||k==='Space'))options[focus]()
 }else if(screen==='editor'){
   if(e.repeat)return
   if(padKeys[k]){
     pad|=padKeys[k]
     editTick()
   }
   if(k==='KeyQ'||k==='KeyE'){
     cursor.brush=(cursor.brush+(k==='KeyE'?1:13))%14
     cursor.placed=false
   }
   if(k==='Space')paint(cursor.brush)
   if(k==='Delete'||k==='Backspace')paint(13)
   if(k==='KeyR'&&e.shiftKey)restoreMap()
   if(k==='PageDown'||k==='PageUp')change(k==='PageUp'?-1:1)
   if(k==='Enter')finishEditor()
 }
 if(screen!=='play')draw()
}
window.onkeyup=e=>{
 if(screen==='editor'&&padKeys[e.code]){
   pad&=~padKeys[e.code]
   cursor.previous&=pad
   if(!(pad&240))cursor.repeated=0
 }
}
window.onresize=resize
window.onblur=()=>{pad=cursor.previous=cursor.repeated=0;if(screen==='play')goto('pause')}
document.onfullscreenchange=resize
async function loadData(){
 const pages=import.meta.env.MODE==='pages'
 if(pages&&window.parent!==window){
   const payload=await new Promise<unknown>(resolve=>{
     const done=(value:unknown)=>{
       clearTimeout(timer)
       window.removeEventListener('message',receive)
       resolve(value)
     }
     function receive(event:MessageEvent){
       if(event.source!==window.parent||event.data?.type!=='battle-city:data:v1')return
       done(event.data.payload)
     }
     const timer=setTimeout(()=>done(null),750)
     window.addEventListener('message',receive)
     // This readiness signal contains no data. The parent checks the exact
     // Pages origin and frame before returning the asset bundle.
     window.parent.postMessage('battle-city:ready:v1','*')
   })
   const bundle=payload as {presentation?:Partial<Screens>,tracks?:Track[]}|null
   if(bundle?.presentation?.record&&bundle.tracks?.[18]?.loopFrom)return payload
 }
 const url=pages?new URL('./game.json',import.meta.url):document.querySelector<HTMLMetaElement>('#data')?.content ?? './local.json'
 const response=await fetch(url)
 if(!response.ok||!response.headers.get('content-type')?.includes('json'))throw Error('Datos ausentes')
 return response.json()
}
async function start(){
 resize()
 const face=new FontFace('Arcade','url('+font+')')
 document.fonts.add(await face.load())
 const data:{scenery:{attributes:number[],palettes:number[]},presentation:Screens,ruins:number[],tracks:Track[],rules:Rules,bricks:number[][],waves:number[][],sprites:Record<number,number[]>,levels:number[][],tiles:number[][],eagle:number[],eaglePalette:number[]}=await loadData()
 if(!data.presentation||!data.scenery)throw Error('Vuelve a ejecutar npm run extract')
 sheets=makeScreens(data.presentation)
 sheets.scores(lastScore,best,lastScore2)
 sound.tracks=data.tracks
 rules=data.rules;waves=data.waves;sprite=spriteCache(data.sprites,rules.palettes)
 nes={0x30:'#fcfcfc',0x0f:'#000000',0x17:'#994e00',0x06:'#6c0600',0x00:'#666666',
   0x3c:'#a4e4fc',0x10:'#adadad',0x12:'#1c2cbb',0x29:'#80d329',0x09:'#287300',0x0b:'#154500',0x04:'#440064',0x16:'#df3018',0x20:'#fff'}
 demo=makeDemo(data.scenery.palettes,rules.palettes,nes)
 classicHud=makeHud(data.presentation,data.scenery.palettes.slice(0,4).map(code=>nes[code]),
   rules.palettes.slice(12,16).map(code=>nes[code]))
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
 images=terrainPixels(data).map(pixels=>{
   const tile=document.createElement('canvas')
   tile.width=tile.height=16
   const ctx=tile.getContext('2d')!
   pixels.forEach((v,i)=>{
     if(v===null)return
     ctx.fillStyle=nes[v]
     ctx.fillRect(i%16,i>>4,1,1)
   })
   return tile
 })
 sceneStart=performance.now()
 animation=requestAnimationFrame(animate)
 draw()
}
start().catch(err=>{console.error(err);message='FALTAN DATOS · VER README';until=Infinity;draw()})
