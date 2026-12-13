// Port of the score reader at $EB4F. Expand notes once, at extraction time.
// Rows contain duration in ticks, control, sweep, timer low and timer high.
export function readTracks(rom){
 const view=new DataView(rom.buffer,rom.byteOffset,rom.byteLength)
 const offset=0x10-0xc000
 return Array.from({length:28},(_,id)=>{
   const start=view.getUint16(offset+0xecfe+id*2,true)+offset
   let pos=0,loopFrom=0
   const read=()=>rom[start+pos++]
   const channel=read(),loops=[0,0,0],notes=[]
   let control=read(),sweep=read(),hi=read(),lo=channel===4?read():0,duration=0
   for(let guard=0;guard<2048;guard++){
     const cmd=read()
     if(cmd===0xe8)return {channel,notes,loop:false}
     if(cmd===0xf9){
       // $ECA5 jumps directly to the note, preserving the last duration.
       if(loopFrom)return {channel,notes,loop:true,loopFrom}
       loopFrom=notes.length
       pos=read()
       continue
     }
     if(cmd<=0x60){
       if(cmd<0x60){
         const period=view.getUint16(offset+0xece6+(cmd>>3)*2)>>(cmd&7)
         lo=period&255;hi=(hi&248)|(period>>8)
       }
       if(!duration)throw Error('Duración ausente')
       notes.push([duration,control,sweep,lo,hi])
     }else if(cmd<0xe8)duration=cmd-0x60
     else if(cmd===0xea)control=(control&192)|read()
     else if(cmd===0xee)control=read()
     else if(cmd===0xef)loops.fill(0)
     else if(cmd>=0xf0&&cmd<=0xf2){
       const n=cmd-0xf0,count=read(),target=read()
       if(++loops[n]===count)loops[n]=0
       else pos=target
     }else throw Error('Comando de audio desconocido '+cmd)
   }
   throw Error('Secuencia de audio demasiado larga')
 })
}
