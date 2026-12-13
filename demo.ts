import asset from './demo.json'
import {spriteColors} from './classic'

export const demoFrames=asset.length
const patterns:Record<number,string>=asset.patterns
export function makeDemo(background:number[],sprites:number[],colors:Record<number,string>){
 const stream=Uint8Array.from(atob(asset.stream),c=>c.charCodeAt(0))
 const board=new Uint8Array(1024)
 function surface(){
   const canvas=document.createElement('canvas')
   canvas.width=256;canvas.height=240
   return canvas.getContext('2d')!
 }
 const scene=surface(),terrain=surface()
 const cache=new Map<number,HTMLCanvasElement>()
 function tile(code:number,pal:number,obj:boolean){
   const key=code+512*(pal+(obj?16:0))
   let image=cache.get(key)
   if(!image){
     image=document.createElement('canvas')
     image.width=image.height=8
     const c=image.getContext('2d')!
     const pixels=patterns[code]
     for(let i=0;i<64;i++){
       const v=Number(pixels[i])
       if(!v)continue
       c.fillStyle=obj?spriteColors[sprites[4*pal+v]]:colors[background[4*pal+v]]
       c.fillRect(i%8,i>>3,1,1)
     }
     cache.set(key,image)
   }
   return image
 }
 let current=-1,pos=0,palette=-1
 function cell(i:number){
   const x=i%32,y=i>>5
   const attr=board[960+(y>>2)*8+(x>>2)]
   const pal=(attr>>((x&2)+2*(y&2)))&3
   terrain.clearRect(x*8,y*8,8,8)
   terrain.drawImage(tile(256+board[i],palette*4+pal,false),x*8,y*8)
 }
 return (frame:number)=>{
   if(frame<current){pos=0;current=palette=-1;board.fill(0)}
   while(current<frame){
     current++
     const next=stream[pos++]
     let redraw=palette!==next
     palette=next
     const count=stream[pos++]*256+stream[pos++]
     for(let j=0;j<count;j++){
       const i=stream[pos++]*256+stream[pos++]
       board[i]=stream[pos++]
       if(i>=960)redraw=true
       if(!redraw)cell(i)
     }
     if(redraw)for(let i=0;i<960;i++)cell(i)
     const size=stream[pos++]
     pos+=size
     if(current!==frame)continue
     scene.fillStyle='#000';scene.fillRect(0,0,256,240)
     for(const behind of [32,0]){
       if(!behind)scene.drawImage(terrain.canvas,0,0)
       for(let i=pos-4;i>=pos-size;i-=4){
         const attr=stream[i+2]
         if((attr&32)!==behind)continue
         const code=stream[i+1],top=(code&254)+256*(code&1)
         const x=stream[i+3],y=stream[i]+1
         scene.drawImage(tile(top,attr&3,true),x,y)
         scene.drawImage(tile(top+1,attr&3,true),x,y+8)
       }
     }
   }
   return scene.canvas
 }
}
