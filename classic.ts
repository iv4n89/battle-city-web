import {blastFrame,large} from './effects.ts'
import type {Match,Bot} from './match'
export type Sprite=(code:number,palette:number)=>HTMLCanvasElement

// $DFB6 selects a palette, $DA73 indexes direction and the two tread phases.
export function enemyFrame(game:Match,b:Bot,relative=0){
 const f=game.frame
 if(b.birth)return [0xa1+4*Math.floor(Math.abs(7-(28-b.birth)%14)/2),3]
 const palette=b.carrier?2+((f>>3)&1):game.stage.rules.colors[(b.hp-1)+4*(f&1)]
 const direction=Math.round((b.yaw-relative)*2/Math.PI)&3
 return [b.code+direction*8+b.tread,palette]
}
export const spriteColors:Record<number,string>={0x18:'#ac7c00',0x27:'#fcb044',0x38:'#fce4a0',
   0x0a:'#005200',0x1b:'#00a844',0x3b:'#a0f4bd',0x0c:'#004058',0x10:'#adadad',
   0x20:'#fff',0x04:'#440064',0x16:'#df3018'}
export function spriteCache(patterns:Record<number,number[]>,palette:number[]):Sprite{
 const cache=new Map<number,HTMLCanvasElement>()
 return (code,pal)=>{
   const key=code*4+pal
   let tile=cache.get(key)
   if(!tile){
     tile=document.createElement('canvas')
     tile.width=tile.height=16
     const ctx=tile.getContext('2d')!
     patterns[code].forEach((v,i)=>{
       if(!v)return
       ctx.fillStyle=spriteColors[palette[4*pal+v]]
       ctx.fillRect(i%16,i>>4,1,1)
     })
     cache.set(key,tile)
   }
   return tile
 }
}
export function classic(c:CanvasRenderingContext2D,game:Match,level:number[],images:HTMLCanvasElement[],eagle:HTMLCanvasElement,sprite:Sprite){
 const {frame:f}=game
 c.fillStyle='#000';c.fillRect(0,0,208,208)
 const layer=(id:number)=>level.forEach((v,i)=>{
   if(v===id)c.drawImage(images[id],i%13*16,Math.floor(i/13)*16)
 })
 layer(12)
 const water=f<32?10:(f&32)?30:31
 for(const [k,id] of game.walls)c.drawImage(images[id===4?14+(game.damage.get(k)??15):id===10?water:id],0,0,8,8,k%26*8,Math.floor(k/26)*8,8,8)
 c.drawImage(eagle,96,192)
 function draw(x:number,z:number,code:number,pal:number){
   c.drawImage(sprite(code,pal),Math.round(x*16)-8,Math.round(z*16)-8)
 }
 for(const bot of game.bots){
   const [code,pal]=enemyFrame(game,bot)
   draw(bot.x,bot.z,code,pal)
 }
 for(const pilot of game.pilots){
   const p=pilot.player,yaw=pilot.slot?p.yaw:game.aimYaw
   if(pilot.star)draw(p.x,p.z,pilot.star,3)
   if(pilot.active&&!(pilot.stun&&(f&8)))
     draw(p.x,p.z,pilot.power*32+(Math.round(yaw*2/Math.PI)&3)*8+pilot.tread,pilot.slot)
   if(pilot.active&&pilot.shield>0)draw(p.x,p.z,0x29+((f&2)<<1),2)
 }
 for(const s of game.shots){
   const dir=Math.round(Math.atan2(-s.dx,-s.dz)*2/Math.PI)&3
   c.drawImage(sprite(0xb1+2*dir,2),0,0,8,16,Math.round(s.x*16)-5,Math.round(s.z*16)-8,8,16)
 }
 layer(11)
 for(const s of game.sparks){
   const code=blastFrame(s)
   if(!code)continue
   if(large(code)){
     for(let j=0;j<4;j++)draw(s.x+j%2-.5,s.z+(j>>1)-.5,code+4*j,3)
   }else draw(s.x,s.z,code,3)
 }
 if(game.popup)draw(game.popup.x,game.popup.z,0x3b,2)
 if(game.pickup&&(f&8))draw(game.pickup.x,game.pickup.z,0x81+game.pickup.kind*4,2)
}
