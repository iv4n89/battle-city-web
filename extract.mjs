import {digest,decodeCartridge} from './cartridge.mjs'
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

export function extract(rom) {
  // Offsets verified only for this exact NES 2.0 dump.
  if(createHash('sha256').update(rom).digest('hex') !== digest)
    throw Error('Se requiere la copia japonesa verificada. Consulta el README.')
  return decodeCartridge(rom)
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const data=extract(readFileSync(process.argv[2]))
  mkdirSync('public',{recursive:true})
  writeFileSync('public/local.json',JSON.stringify(data))
  console.log('35 mapas y oleadas, gráficos y tablas extraídos localmente.')
}
