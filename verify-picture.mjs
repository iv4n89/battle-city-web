import {terrainPixels} from './scenery.ts'
import {readFileSync} from 'node:fs'
import {Match} from './match.ts'
import {classic} from './classic.ts'
import assert from 'node:assert/strict'
const data=JSON.parse(readFileSync('public/local.json'))
const rom=readFileSync(process.argv[2])
const maps=JSON.parse(readFileSync(0,'utf8'))
const {rules}=data
const images=terrainPixels(data)
const eagle=data.eagle.map(v=>data.eaglePalette[v])
let differences=0
for(const [index,map] of maps.entries()){
 const m=new Match(data.levels[index],{rules,wave:data.waves[index],number:index+1})
 const screen=new Uint8Array(208*208)
 const ctx={
   fillRect(){screen.fill(15)},
   drawImage(image,...args){
     if(!image)return
     const [x,y,w=16,h=16]=args.length===2?args:args.slice(4)
     for(let j=0;j<h;j++)for(let i=0;i<w;i++)
       if(image[j*16+i]!==null)screen[(y+j)*208+x+i]=image[j*16+i]
   }
 }
 for(const [bank,frame] of [0,32,64].entries()){
   m.frame=frame
   classic(ctx,m,m.terrain,images,eagle,()=>null)
   const errors=new Set()
   for(let y=0;y<208;y++)for(let x=0;x<208;x++){
     const a=2+(x>>3),b=2+(y>>3)
     const attr=map[960+8*(b>>2)+(a>>2)]
     const pal=(attr>>((a&2)+2*(b&2)))&3
     const p=0x5010+16*map[b*32+a]+(y&7),bit=7-(x&7)
     const v=((rom[p]>>bit)&1)+2*((rom[p+8]>>bit)&1)
     const expected=rom[0x1575+16*bank+4*pal+v]
     if(screen[y*208+x]!==expected){
       errors.add([a,b,map[b*32+a],expected,screen[y*208+x]].join(','))
       differences++
     }
   }
   if(errors.size&&bank===0)console.log(index+1,errors.size,[...errors].slice(0,4))
 }
}
assert.equal(differences,0)
console.log(maps.length*3*208*208,'background pixels verified')
