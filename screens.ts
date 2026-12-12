export type Screens={
 title:number[], over:number[], labels:number[][], palette:number[], glyphs:number[][]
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
 line(11,19,[...start,32,51,68])
 line(11,21,build)
 line(11,23,brand);line(4,25,copyright);line(6,27,rights)
 function scores(last:number,best:number){
   const digits=(value:number)=>Array.from(String(value).padStart(2,'0').slice(-6).padStart(6,' '),v=>v.charCodeAt(0))
   line(4,3,digits(last));line(14,3,digits(best))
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
 return {title,over,scores,stageLabel}
}
