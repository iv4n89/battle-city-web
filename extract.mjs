import {readPresentation} from './presentation.mjs'
import {readTracks} from './music.mjs'
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

export function extract(rom) {
  // Offsets verified only for this exact NES 2.0 dump.
  if(createHash('sha256').update(rom).digest('hex') !== '166ec235b062aa337045832843e2916f96f12dcf08972ad747016dbe77db761c')
    throw Error('Se requiere la copia japonesa verificada. Consulta el README.')
  const levels = Array.from({length:35}, (_,n) => Array.from({length:169}, (_,i) => {
    const byte = rom[0x308a + 91*n + 7*Math.floor(i/13) + Math.floor(i%13/2)]
    return (i%13%2 ? byte : byte>>4)&15
  }))
  const decode = (patterns,bank=0x5010) => Array.from({length:256}, (_,i) => {
    const x=i%16, y=i>>4
    const pattern=patterns[(y>>3)*2 + (x>>3)]
    const p=bank + pattern*16 + y%8, shift=7-x%8
    return ((rom[p]>>shift)&1) | (((rom[p+8]>>shift)&1)<<1)
  })
  const tiles=Array.from({length:14},(_,id)=>decode(rom.subarray(0x1adb+id*4,0x1adf+id*4)))
  // $D37D contains four six-pattern rows, each terminated by $FF.
  const eagle=decode([rom[0x138d],rom[0x138e],rom[0x1394],rom[0x1395]])
  const eaglePalette=Array.from(rom.subarray(0x1575,0x1579))
  // $E42B reads four run lengths. $E3CB consumes those runs in order.
  const waves=levels.map((_,n)=>{
    const codes=[]
    for(let i=4*n;i<4*n+4;i++){
      const code=rom[0x24fc+i], count=rom[0x2588+i]
      if(![0x80,0xa0,0xc0,0xe0].includes(code))throw Error('Tipo de enemigo desconocido')
      for(let j=0;j<count;j++)codes.push(code)
    }
    if(codes.length!==20)throw Error('Oleada incompleta')
    return codes
  })
  // $DA73/$DA7B pair two 8x16 sprites. Bit 0 selects the pattern bank.
  function sprite(code){
    const t=code&0xfe
    return decode([t,t+2,t+1,t+3],code&1?0x5010:0x4010)
  }
  const sprites={}
  for(let code=0;code<256;code+=4)sprites[code]=sprite(code)
  for(let code=0xd1;code<=0xed;code+=4)sprites[code]=sprite(code)
  for(const code of [0x3b,0xb1,0xb3,0xb5,0xb7,0xb9,0xbd,0xc1,0xc5,0x79,0x7d,0x29,0x2d,0x81,0x85,0x89,0x8d,0x91,0x95,0xa1,0xa5,0xa9,0xad,0xf1,0xf5,0xf9,0xfd])
    sprites[code]=sprite(code)
  const bricks=Array.from({length:16},(_,i)=>decode([i,i,i,i]))
  const scenery={
    attributes:Array.from(rom.subarray(0x1acb,0x1ad9)),
    palettes:Array.from(rom.subarray(0x1575,0x15a5))
  }
  const rules={
    directions:Array.from(rom.subarray(0x2496,0x24a8)),
    columns:[1,2,0].map(i=>(rom[0x2484+i]-16)/16),
    points:Array.from(rom.subarray(0x28ca,0x28ce),b=>(b>>4)*100),
    carriers:[0x23a6,0x23aa,0x23ae].map(i=>21-rom[i]),
    drops:Array.from(rom.subarray(0x290a,0x2912)),
    colors:Array.from(rom.subarray(0x2013,0x201b)),
    palettes:Array.from(rom.subarray(0x1565,0x1575))
  }
  return {scenery,presentation:readPresentation(rom),ruins:decode([0xcc,0xce,0xcd,0xcf]),levels,tiles,eagle,eaglePalette,waves,sprites,rules,bricks,tracks:readTracks(rom)}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const data=extract(readFileSync(process.argv[2]))
  mkdirSync('public',{recursive:true})
  writeFileSync('public/local.json',JSON.stringify(data))
  console.log('35 mapas y oleadas, gráficos y tablas extraídos localmente.')
}
