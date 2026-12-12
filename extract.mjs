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
  const tiles = Array.from({length:14}, (_,id) => Array.from({length:256}, (_,i) => {
    const x=i%16, y=i>>4
    const pattern=rom[0x1adb + id*4 + (y>>3)*2 + (x>>3)]
    const p=0x5010 + pattern*16 + y%8, shift=7-x%8
    return ((rom[p]>>shift)&1) | (((rom[p+8]>>shift)&1)<<1)
  }))
  return {levels,tiles}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const data=extract(readFileSync(process.argv[2]))
  mkdirSync('public',{recursive:true})
  writeFileSync('public/local.json',JSON.stringify(data))
  console.log('35 niveles y 14 piezas extraídos localmente.')
}
