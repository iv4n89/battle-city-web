import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'

const payload=readFileSync('public/local.json','base64')
const engine='https://iv4n89.github.io/battle-city-web/'
mkdirSync('dist',{recursive:true})
writeFileSync('dist/Grupo.html',`<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<title>Battle City</title>
<style>body{margin:0;background:#000}iframe{display:block;width:100%;height:100%;position:fixed;inset:0;border:0}</style>
<iframe title="Battle City" allow="fullscreen; autoplay" allowfullscreen></iframe>
<script>
const engine=new URL('${engine}')
const game=document.querySelector('iframe')
window.addEventListener('message',event=>{
 if(event.source!==game.contentWindow||event.origin!==engine.origin||event.data!=='battle-city:ready:v1')return
 const bytes=Uint8Array.from(atob('${payload}'),c=>c.charCodeAt(0))
 game.contentWindow.postMessage({type:'battle-city:data:v1',payload:JSON.parse(new TextDecoder().decode(bytes))},engine.origin)
 game.focus()
})
game.src=engine.href
</script>
</html>`)
