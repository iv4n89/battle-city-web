import type {Screens} from './screens'

// Two columns of the 32×30 nametable, starting at column 29.
export function sidebar(reserve:number,lives:number,round:number,lives2?:number){
 const cells=Array<number>(60).fill(0x11)
 cells.fill(0x6a,6,6+reserve)
 cells[34]=0x58;cells[35]=0x13
 cells[36]=0x14
 cells.splice(46,4,0x6c,0xfc,0x6d,0xfd)
 function digits(value:number,row:number){
   const ids=Array.from(String(value),d=>0x6e+Number(d))
   cells.splice(2*(row+1)-ids.length,ids.length,...ids)
 }
 digits(Math.max(0,lives-1),18)
 if(lives2!==undefined){
   cells[40]=0x5a;cells[41]=0x13;cells[42]=0x14
   digits(Math.max(0,lives2-1),21)
 }
 digits(round,25)
 return cells
}

// OAM stores the scanline preceding the first visible row.
export function overlay(kind:'pause'|'ending',frame:number){
 const pause=kind==='pause'
 if(pause?!(frame&16):frame<1)return []
 const y=pause?120:232-Math.min(frame,127)
 return Array.from({length:pause?5:4},(_,i)=>[y,(pause?0x17:0x79)+2*i,3,(pause?100:104)+8*i])
}

export function makeHud(data:Screens,colors:string[],spriteColors:string[]){
 const screen=document.createElement('canvas')
 screen.width=256;screen.height=240
 const ctx=screen.getContext('2d')!
 const cache=new Map<number,HTMLCanvasElement>()
 function tile(id:number,obj=false){
   const key=id+(obj?256:0)
   let image=cache.get(key)
   if(!image){
     image=document.createElement('canvas')
     image.width=8;image.height=obj?16:8
     const c=image.getContext('2d')!
     const pixels=obj?data.glyphs[id-1].concat(data.glyphs[id]):data.glyphs[id]??data.flag[id-252]
     pixels.forEach((v,i)=>{
       if(obj&&!v)return
       c.fillStyle=(obj?spriteColors:colors)[v]
       c.fillRect(i%8,i>>3,1,1)
     })
     cache.set(key,image)
   }
   return image
 }
 return (field:HTMLCanvasElement,reserve:number,lives:number,round:number,kind:'pause'|'ending'|undefined,frame:number,lives2?:number)=>{
   ctx.fillStyle=colors[3];ctx.fillRect(0,0,256,240)
   ctx.drawImage(field,16,16)
   sidebar(reserve,lives,round,lives2).forEach((id,i)=>ctx.drawImage(tile(id),232+8*(i%2),8*(i>>1)))
   if(kind)for(const [y,id,,x] of overlay(kind,frame))ctx.drawImage(tile(id,true),x,y+1)
   return screen
 }
}
