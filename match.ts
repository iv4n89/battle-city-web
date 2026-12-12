export type Point={x:number,z:number}
export type Rules={columns:number[],points:number[],carriers:number[],drops:number[],colors:number[],palettes:number[]}
export type Stage={rules:Rules,wave:number[],number:number}
export type Bot=Point & {yaw:number,turn:number,code:number,hp:number,carrier:boolean,birth:number}
type Shot=Point & {dx:number,dz:number,hostile:boolean,speed:number,owner:Point}
export const index=(x:number,z:number)=>Math.floor(z*2)*26+Math.floor(x*2)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export const base={x:6.5,z:12.5}
export class Match {
 damage=new Map<number,number>()
 walls=new Map<number,number>()
 bots:Bot[]=[]
 shots:Shot[]=[]
 sparks:(Point & {time:number})[]=[]
 player={x:4.5,z:12.5,yaw:0}
 lives=3
 reserve=0
 shield=192/60
 reload=0
 cooldown=0
 outcome=''
 spawn=0
 freeDrive=false
 combat:boolean
 stage:Stage
 score=0
 frame=0
 tread=0
 power=0
 freeze=0
 fort=0
 pickup?:Point & {kind:number}
 constructor(level:number[],stage:Stage,combat=true){
   this.stage=stage
   this.combat=combat
   level.forEach((id,i)=>{
     if(id>10)return
     for(let j=0;j<4;j++){
       const a=j%2,b=j>>1
       if(id<10&&[a===0,b===0,a===1,b===1,false][id%5])continue
       this.walls.set((Math.floor(i/13)*2+b)*26+i%13*2+a,id<5?4:id<10?9:10)
     }
   })
   if(combat){
     for(const x of [0,6,12])this.clearCell(x,0)
     this.clearCell(4,12)
     this.clearCell(6,12)
     this.protect(4)
     this.reserve=stage.wave.length
     this.spawnNext()
   }else{
     this.reserve=0
     for(const i of [160,...Array.from({length:169},(_,i)=>168-i)]){
       const x=i%13+.5,z=Math.floor(i/13)+.5
       if(this.free(x,z)){Object.assign(this.player,{x,z});return}
     }
     throw Error('Deja una casilla libre para entrar.')
   }
 }
 clearCell(x:number,z:number){
   for(const offset of [0,1,26,27])this.walls.delete(z*52+x*2+offset)
 }
 protect(id:number){
   for(let z=23;z<26;z++)for(let x=11;x<=14;x++)
     if(x===11||x===14||z===23){this.damage.delete(z*26+x);this.walls.set(z*26+x,id)}
 }
 spawnNext(){
   const {rules,wave,number}=this.stage
   const x=rules.columns[this.spawn%3]
   if([this.player,...this.bots].some(b=>distance({x,z:.5},b)<.8))return
   const code=wave[this.spawn++]
   const carrier=rules.carriers.includes(this.spawn)
   if(carrier)this.pickup=undefined
   this.bots.push({x,z:.5,yaw:Math.PI,turn:2,code,carrier,hp:code===224?4:1,birth:56})
   this.reserve--
   this.cooldown=190-4*number
 }
 drop(){
   const {drops}=this.stage.rules
   const choices=[]
   for(const x of [2,5,8,11])for(const z of [2,5,8,11]){
     if(Math.abs(x-this.player.x)<.75&&Math.abs(z-this.player.z)<.75)continue
     choices.push({x,z})
   }
   this.pickup={...choices[Math.floor(Math.random()*choices.length)],kind:drops[Math.floor(Math.random()*8)]}
 }
 collect(kind:number){
   this.pickup=undefined
   this.score+=500
   switch(kind){
     case 0:this.shield=640/60;break
     case 1:this.freeze=640;break
     case 2:this.protect(9);this.fort=1280;break
     case 3:this.power=Math.min(3,this.power+1);break
     case 4:
       this.bots=this.bots.filter(b=>{
         if(b.birth>0)return true
         this.sparks.push({x:b.x,z:b.z,time:.23})
         return false
       })
       if(!this.bots.length&&!this.reserve)this.outcome='VICTORIA'
       break
     case 5:this.lives++;break
   }
 }
 free(x:number,z:number,r=this.combat?.499:.21){
   for(const a of [x-r,x+r])for(const b of [z-r,z+r]){
     if(a<0||b<0||a>=13||b>=13||this.walls.has(index(a,b)))return false
   }
   return !this.combat||distance({x,z},base)>.62
 }
 steer(x:number,z:number){
   if(Math.max(Math.abs(x),Math.abs(z))<.2)return
   const p=this.player
   if(Math.abs(x)>Math.abs(z)){x=Math.sign(x);z=0}
   else{z=Math.sign(z);x=0}
   const yaw=Math.atan2(-x,-z)
   const align=(v:number)=>Math.round(v*2)/2
   if(Math.abs(Math.sin(p.yaw-yaw))>.5){
     const a=x?p.x:align(p.x),b=z?p.z:align(p.z)
     if(this.free(a,b)){p.x=a;p.z=b}
   }
   p.yaw=yaw
   if((this.frame&3)!==2&&this.move(p,x/16,z/16))this.tread^=4
 }
 move(p:Point,dx:number,dz:number){
   const radius=this.freeDrive&&p===this.player?.29:undefined
   const valid=(x:number,z:number)=>this.free(x,z,radius)&&
     (p===this.player||distance({x,z},this.player)>.86)&&
     this.bots.every(b=>b===p||distance({x,z},b)>.86)
   const {x,z}=p
   if(valid(x+dx,z))p.x+=dx
   if(valid(p.x,z+dz))p.z+=dz
   return distance({x,z},p)>.00001
 }
 fire(p:Point & {yaw:number},hostile:boolean){
   const speed=(hostile?(p as Bot).code===192:this.power>0)?15:7.5
   this.shots.push({x:p.x,z:p.z,dx:-Math.sin(p.yaw),dz:-Math.cos(p.yaw),hostile,speed,owner:p})
 }
 hit(s:Shot){
   const {x,z}=s
   if(x<0||x>=13||z<0||z>=13)return true
   // $E604 probes both sides of the trajectory. Each tile has four bits.
   const vertical=Math.abs(s.dz)>Math.abs(s.dx)
   let blocked=false
   for(const offset of [0,-1/16]){
     const a=vertical?x+offset:x,b=vertical?z:z+offset
     if(a<0||b<0)continue
     const key=index(a,b),tile=this.walls.get(key)
     if(tile!==4&&tile!==9)continue
     if(!s.hostile&&this.power===3){
       this.damage.delete(key);this.walls.delete(key);blocked=true
     }else if(tile===9)blocked=true
     else{
       const mask=this.damage.get(key)??15
       const bit=1<<((Math.floor(a*4)&1)+2*(Math.floor(b*4)&1))
       if(!(mask&bit))continue
       const remaining=mask&~(vertical?(bit<4?3:12):(bit&5?5:10))
       if(remaining)this.damage.set(key,remaining)
       else{this.walls.delete(key);this.damage.delete(key)}
       blocked=true
     }
   }
   if(blocked)return true
   if(distance(s,base)<.43){this.outcome='BASE DESTRUIDA';return true}
   if(s.hostile){
     if(distance(s,this.player)>.29)return false
     if(this.shield<=0){
       if(--this.lives===0)this.outcome='FIN DE PARTIDA'
       Object.assign(this.player,{x:4.5,z:12.5,yaw:0})
       this.power=0;this.shield=192/60
     }
   }else{
     const victim=this.bots.find(b=>!b.birth&&distance(s,b)<.45)
     if(!victim)return false
     if(victim.carrier){this.drop();victim.carrier=false}
     if(--victim.hp>0)return true
     this.score+=this.stage.rules.points[(victim.code-128)/32]
     this.bots.splice(this.bots.indexOf(victim),1)
     if(!this.bots.length&&!this.reserve)this.outcome='VICTORIA'
   }
   return true
 }
 tick(dt:number,shoot:boolean){
   if(!this.combat||this.outcome)return
   this.frame++
   this.shield-=dt;this.reload-=dt
   if(this.fort&&!--this.fort)this.protect(4)
   if(this.freeze)this.freeze--
   if(this.pickup&&Math.abs(this.pickup.x-this.player.x)<.75&&Math.abs(this.pickup.z-this.player.z)<.75)this.collect(this.pickup.kind)
   this.sparks=this.sparks.filter(f=>(f.time-=dt)>0)
   if(shoot&&this.reload<=0&&this.shots.filter(s=>!s.hostile).length<(this.power>=2?2:1)){
     this.fire(this.player,false);this.reload=.12
   }
   if(this.cooldown>0)this.cooldown--
   else if(this.reserve&&this.bots.length<4)this.spawnNext()
   for(const b of this.bots){
     if(b.birth){b.birth--;continue}
     if(this.freeze)continue
     b.turn-=dt
     const near=distance(b,this.player)<4
     const goal=near?this.player:base
     const angle=Math.atan2(b.x-goal.x,b.z-goal.z)
     const aligned=Number.isInteger(b.x*2)&&Number.isInteger(b.z*2)
     if(aligned&&(b.turn<=0||Math.random()<1/16)){
       b.yaw=Math.round(angle/(Math.PI/2))*Math.PI/2
       b.turn=1.6
     }
     if(Math.random()<1/32&&!this.shots.some(s=>s.owner===b))this.fire(b,true)
     const step=(b.code===160?60:30)*dt/16
     if(!this.move(b,-Math.round(Math.sin(b.yaw))*step,-Math.round(Math.cos(b.yaw))*step)){
       b.yaw+=aligned?Math.PI/2:Math.PI;b.turn=.55
     }
   }
   this.shots=this.shots.filter(s=>{
     const speed=s.speed
     const steps=Math.ceil(speed*dt/.08)
     for(let i=0;i<steps&&!this.outcome;i++){
       s.x+=s.dx*speed*dt/steps;s.z+=s.dz*speed*dt/steps
       if(this.hit(s)){this.sparks.push({x:s.x,z:s.z,time:.23});return false}
     }
     return true
   })
   const cancelled=new Set<Shot>()
   for(const a of this.shots){
     if(a.hostile)continue
     const b=this.shots.find(b=>b.hostile&&!cancelled.has(b)&&Math.abs(b.x-a.x)<6/16&&Math.abs(b.z-a.z)<6/16)
     if(b){cancelled.add(a);cancelled.add(b)}
   }
   if(cancelled.size)this.shots=this.shots.filter(s=>!cancelled.has(s))
 }
}
