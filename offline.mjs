import {readFileSync,writeFileSync} from 'node:fs'
const read=path=>readFileSync('dist/'+path,'utf8')
const data=Buffer.from(read('local.json')).toString('base64')
const page=read('index.html')
 .replace('<title>', '<meta id="data" content="data:application/json;base64,'+data+'"><title>')
 .replace(/<link [^>]*href="\/([^"]+.css)"[^>]*>/,(_,path)=>'<style>'+read(path)+'</style>')
 .replace(/<script [^>]*src="\/([^"]+.js)"[^>]*><\/script>/,(_,path)=>'<script type="module">'+read(path)+'</script>')
writeFileSync('dist/BattleCity.html',page)
