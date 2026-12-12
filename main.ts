import {explore} from './world'
const el=(s:string)=>document.querySelector<HTMLElement>(s)!
const map=document.querySelector('canvas')!
const ctx=map.getContext('2d')!
const select=document.querySelector('select')!
const status=el('#status')
const names=['Ladrillo derecho','Ladrillo inferior','Ladrillo izquierdo','Ladrillo superior','Ladrillo','Acero derecho','Acero inferior','Acero izquierdo','Acero superior','Acero','Agua','Bosque','Hielo','Vacío']
const palettes=[['#000','#a65425','#762710','#929292'],['#000','#c1efff','#888','#2858cb'],['#000','#80d329','#287300','#154500'],['#000','#777','#bbb','#fff']]
async function start(){
 const response=await fetch(document.querySelector<HTMLMetaElement>('#data')?.content ?? './local.json')
 if(!response.ok || !response.headers.get('content-type')?.includes('json'))throw Error('Ejecuta npm run extract con tu ROM y recarga la página.')
 const {levels,tiles}:{levels:number[][],tiles:number[][]}=await response.json()
 const original=structuredClone(levels)
 let n=0, brush=4, stop:(()=>void)|undefined
 const images=tiles.map((pixels,id)=>{
   const tile=document.createElement('canvas')
   tile.width=tile.height=16
   const c=tile.getContext('2d')!
   pixels.forEach((v,i)=>{
     c.fillStyle=palettes[id<5?0:id<10?3:id===10?1:id===11?2:3][v]
     c.fillRect(i%16,i>>4,1,1)
   })
   return tile
 })
 function choose(id:number){
   brush=id
   el('#label').textContent=names[id]
   for(const btn of document.querySelectorAll('#palette button'))btn.classList.toggle('active',btn.firstChild===images[id])
 }
 for(const id of [4,9,10,11,12,13,0,1,2,3,5,6,7,8]){
   const btn=document.createElement('button')
   btn.title=names[id]
   btn.setAttribute('aria-label',names[id])
   btn.append(images[id])
   btn.onclick=()=>choose(id)
   el('#palette').append(btn)
 }
 choose(4)
 levels.forEach((_,i)=>select.add(new Option('Nivel '+String(i+1).padStart(2,'0'))))
 function draw(){
   levels[n].forEach((id,i)=>ctx.drawImage(images[id],i%13*16,Math.floor(i/13)*16))
 }
 function toggle(){
   if(stop){
     stop()
     stop=undefined
   }else{
     try{stop=explore(el('#screen'),levels[n],images)}
     catch(e){status.textContent=String(e);return}
   }
   map.hidden=el('#tools').hidden=!!stop
   for(const b of document.querySelectorAll<HTMLButtonElement>('.bar button,.bar select'))b.disabled=!!stop
   el('#mode').textContent=stop?'← Volver al editor':'Explorar en 3D →'
   el('#info').textContent=stop?'WASD para moverte. Arrastra el ratón o usa ← → para girar. Esc para volver.':'Elige una pieza y pinta sobre el mapa. Usa el botón derecho para borrar.'
 }
 el('#mode').onclick=toggle
 window.onkeydown=e=>{if(stop && e.key==='Escape')toggle()}
 function change(index:number){
   n=select.selectedIndex=(index+levels.length)%levels.length
   draw()
 }
 select.onchange=()=>change(select.selectedIndex)
 el('#prev').onclick=()=>change(n-1)
 el('#next').onclick=()=>change(n+1)
 el('#reset').onclick=()=>{levels[n]=original[n].slice();draw()}
 map.oncontextmenu=e=>e.preventDefault()
 map.onpointerdown=map.onpointermove=e=>{
   if(!e.buttons)return
   const r=map.getBoundingClientRect()
   const x=Math.floor(13*(e.clientX-r.left)/r.width),y=Math.floor(13*(e.clientY-r.top)/r.height)
   if(x<0||x>=13||y<0||y>=13)return
   levels[n][13*y+x]=e.buttons&2?13:brush
   draw()
 }
 draw()
 status.textContent='Los cambios se conservan hasta que recargues la página.'
}
start().catch(e=>status.textContent=e.message)
