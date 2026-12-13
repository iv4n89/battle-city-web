import {recordMap,type RecordArt} from './record'
export type Screens={
 record:RecordArt,title:number[], over:number[], labels:number[][], palette:number[], glyphs:number[][], flag:number[][]
}

// Draw the cartridge's 32 x 30 background tile grid at its native resolution.
export function makeScreens(data:Screens){
 const colors:Record<number,string>={0x0f:'#000',0x16:'#da3414',0x30:'#fcfcfc'}
 const tiles=data.glyphs.map((glyph,id)=>{
   const tile=document.createElement('canvas')
   tile.width=tile.height=8
   const c=tile.getContext('2d')!
   glyph.forEach((v,i)=>{
     c.fillStyle=colors[data.palette[v]]
     c.fillRect(i%8,i>>3,1,1)
   })
   return tile
 })
 function banner(map:number[]){
   const sheet=document.createElement('canvas')
   sheet.width=256;sheet.height=240
   const c=sheet.getContext('2d')!
   map.forEach((id,i)=>c.drawImage(tiles[id],i%32*8,(i>>5)*8))
   return sheet
 }
 const title=banner(data.title),over=banner(data.over)
 const context=title.getContext('2d')!
 const [player,high,start,build,brand,copyright,rights]=data.labels
 function line(x:number,y:number,ids:number[]){
   ids.forEach((id,i)=>context.drawImage(tiles[id],(x+i)*8,y*8))
 }
 line(2,3,player);line(11,3,high)
 line(11,17,start)
 line(11,19,[50,...start.slice(1)])
 line(11,21,build)
 line(11,23,[...start,32,51,68])
 line(11,25,brand);line(4,27,copyright);line(6,28,rights)
 function scores(last:number,best:number,last2?:number){
   const digits=(value:number)=>Array.from(String(value).padStart(2,'0').slice(-6).padStart(6,' '),v=>v.charCodeAt(0))
   line(4,3,digits(last));line(14,3,digits(best))
   line(22,3,last2===undefined?Array(8).fill(32):[95,107,...digits(last2)])
 }
 const stage=document.createElement('canvas')
 stage.width=72;stage.height=8
 const sc=stage.getContext('2d')!
 function stageLabel(number:number){
   const digits=[number<10?17:110+Math.floor(number/10),110+number%10]
   ;[35,36,37,38,39,17,17,...digits].forEach((id,i)=>{
     const g=data.glyphs[id]
     g.forEach((v,k)=>{
       sc.fillStyle=v?'#747474':'#000'
       sc.fillRect(i*8+k%8,k>>3,1,1)
     })
   })
   return stage
 }
 // $CEF7 and $D0B8 use the same CHR font as the title, with a different
 // attribute map for the record, player label and score.
 const result=banner([])
 const rc=result.getContext('2d')!
 function resultLabel(x:number,y:number,value:string,color?:string){
   for(const letter of value){
     rc.drawImage(tiles[letter.charCodeAt(0)],x*8,y*8)
     x++
   }
   if(color){
     // Color only the lit pixels, retaining the black background.
     rc.globalCompositeOperation='multiply'
     rc.fillStyle=color
     rc.fillRect((x-value.length)*8,y*8,value.length*8,8)
     rc.globalCompositeOperation='source-over'
   }
 }
 function results(frame:number,stage:number,record:number,score:number,rows:(number|null)[],points:number[],total:number|null,sprite:(code:number,pal:number)=>HTMLCanvasElement,second?:{score:number,rows:(number|null)[],total:number|null,bonus?:number}){
   rc.clearRect(0,0,256,240)
   const numeric=(right:number,y:number,n:number,color?:string)=>{
     const digits=String(n)
     resultLabel(right-digits.length,y,digits,color)
   }
   if(frame>=2){
     resultLabel(8,3,'HIkSCORE','#df3018')
     numeric(24,3,record,'#fcb044')
     resultLabel(12,5,'STAGE')
     numeric(20,5,stage)
   }
   if(frame>=3){
     resultLabel(3,7,'^kPLAYER','#df3018')
     numeric(11,9,score,'#fcb044')
     rows.forEach((value,i)=>{
       const y=12+i*3
       resultLabel(14,y,'[')
       if(frame>=4)resultLabel(8,y,'PTS')
       if(frame>=5)rc.drawImage(sprite(0x80+32*i,2),121,y*8-3)
       if(value!==null){
         numeric(7,y,value*points[i])
         numeric(14,y,value)
       }
     })
   }
   if(frame>=5){
     resultLabel(12,22,String.fromCharCode(92).repeat(8))
     resultLabel(6,23,'TOTAL')
   }
   if(total!==null)numeric(14,23,total)
   if(second&&frame>=3){
     resultLabel(21,7,'_kPLAYER','#df3018')
     numeric(29,9,second.score,'#fcb044')
     second.rows.forEach((value,i)=>{
       const y=12+i*3
       resultLabel(17,y,']')
       if(frame>=4)resultLabel(26,y,'PTS')
       if(value!==null){
         numeric(20,y,value)
         numeric(25,y,value*points[i])
       }
     })
     if(second.total!==null)numeric(20,23,second.total)
     if(second.bonus!==undefined){
       const x=second.bonus?22:3
       resultLabel(x,25,'BONUS','#df3018')
       resultLabel(x,26,'1000 PTS','#fcb044')
     }
   }
   return result
 }
 function highScore(score:number,nes:Record<number,string>){
   const cells=recordMap(data.record,score)
   return data.record.palettes.map(palette=>{
     const image=banner([])
     const ctx=image.getContext('2d')!
     cells.forEach((id,i)=>{
       if(!id)return
       data.glyphs[id].forEach((v,j)=>{
         ctx.fillStyle=nes[palette[v]]
         ctx.fillRect((i%32)*8+j%8,(i>>5)*8+(j>>3),1,1)
       })
     })
     return image
   })
 }
 return {title,over,scores,stageLabel,results,highScore}
}
