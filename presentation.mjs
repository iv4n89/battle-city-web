// $D85E expands the low plane of a CHR glyph into four-pixel brick quarters.
export function readPresentation(rom){
 const prg=address=>rom[0x10+address-0xc000]
 function row(address){
   const result=[]
   while(prg(address)!==255)result.push(prg(address++))
   return result
 }
 function banner(lines){
   const cells=Array(32*30).fill(0)
   for(const [x,y,address] of lines){
     (Array.isArray(address)?address:row(address)).forEach((letter,n)=>{
       for(let j=0;j<8;j++){
         const bits=rom[0x5010+letter*16+j]
         for(let i=0;i<8;i++){
           if(!(bits&(128>>i)))continue
           const a=x+32*n+4*i,b=y+4+4*j
           cells[(b>>3)*32+(a>>3)]|=1<<(((a>>2)&1)+2*((b>>2)&1))
         }
       }
     })
   }
   return cells
 }
 const glyph=code=>Array.from({length:64},(_,i)=>{
   const p=0x5010+code*16+(i>>3),shift=7-(i&7)
   return ((rom[p]>>shift)&1)+2*((rom[p+8]>>shift)&1)
 })
 return {
   record:{
     heading:banner([[16,50,0xd2b5]]),
     digits:Array.from({length:10},(_,i)=>banner([[16,100,[48+i]]]).flatMap((id,n)=>id?[n,id]:[])),
     palettes:Array.from({length:4},(_,i)=>Array.from(rom.subarray(0x15c5+i*16,0x15c9+i*16)))
   },
   title:banner([[26,46,0xd299],[60,86,0xd2a0]]),
   over:banner([[60,70,0xd343],[60,120,0xd348]]),
   labels:[0xd2a5,0xd2b1,0xd2c6,0xd2eb,0xd28f,0xd2f8,0xd320].map(row),
   palette:Array.from(rom.subarray(0x15a5,0x15a9)),
   glyphs:Array.from({length:128},(_,code)=>glyph(code)),flag:[glyph(252),glyph(253)]
 }
}
