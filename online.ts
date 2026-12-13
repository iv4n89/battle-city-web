import {Peer,type DataConnection} from 'peerjs'

import {Pads} from './pads'

type Hooks={
 waiting:(code:string)=>void
 start:(level:number)=>void
 pause:(paused:boolean)=>void
 error:(reason:string)=>void
}
const prefix='bcweb-duo-v2-'
const randomId=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
export function connectRoom(level:number,code:string,hooks:Hooks){
 const host=!code,id=host?randomId():code
 const peer=new Peer(prefix+(host?id:'guest-'+randomId()),{
   secure:true,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}
 })
 let link:DataConnection|undefined,closed=false,started=false,timer=0
 function close(){
   closed=true
   clearTimeout(timer)
   peer.destroy()
 }
 function fail(reason='CONEXIÓN PERDIDA'){
   if(closed)return
   close()
   hooks.error(reason)
 }
 function timeout(){
   clearTimeout(timer)
   timer=window.setTimeout(()=>fail('NO SE PUDO CONECTAR'),25000)
 }
 function send(data:unknown){
   if(!closed&&link?.open&&link.dataChannel.readyState==='open')link.send(data)
 }
 const pads=new Pads(host,send)
 function start(stage:number){
   started=true
   clearTimeout(timer)
   peer.disconnect()
   hooks.start(stage)
 }
 function attach(channel:DataConnection){
   if(link||closed){channel.close();return}
   link=channel
   timeout()
   channel.on('error',()=>fail())
   channel.on('close',()=>fail())
   channel.on('open',()=>{if(!host)send('ready')})
   channel.on('data',data=>{
     if(closed)return
     if(!started){
       if(host&&data==='ready'){send(level);start(level)}
       else if(!host&&typeof data==='number'&&Number.isInteger(data)&&data>=0&&data<35)start(data)
     }else if(typeof data==='boolean'){
       if(!host)pads.resetInput()
       hooks.pause(data)
     }else if(typeof data==='number'){
       if(pads.backlog>1800){fail('PARTIDA DESINCRONIZADA');return}
       pads.receive(data)
     }
   })
 }
 timeout()
 peer.on('open',()=>{
   if(host){clearTimeout(timer);hooks.waiting(id)}
   else attach(peer.connect(prefix+code,{reliable:true,serialization:'json'}))
 })
 peer.on('connection',channel=>{
   if(host)attach(channel)
   else channel.close()
 })
 peer.on('disconnected',()=>{if(!started&&!closed)fail('SERVIDOR NO DISPONIBLE')})
 peer.on('error',e=>{if(!started)fail(e.type==='peer-unavailable'?'SALA NO DISPONIBLE':'NO SE PUDO CONECTAR')})
 return {pads,close,pause(value:boolean){if(host)pads.resetInput();send(value)}}
}
