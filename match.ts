export type Point={x:number,z:number}
export type Bot=Point & {yaw:number,turn:number,reload:number}
type Shot=Point & {dx:number,dz:number,hostile:boolean}
export const index=(x:number,z:number)=>Math.floor(z*2)*26+Math.floor(x*2)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export const base={x:6.5,z:12.5}
export class Match {
 walls=new Map<number,number>()
 bots:Bot[]=[]
 shots:Shot[]=[]
 sparks:(Point & {time:number})[]=[]
 player={x:4.5,z:12.5,yaw:0}
 lives=3
 reserve=17
 shield=2
 reload=0
 cooldown=2.5
 outcome=''
 spawn=0
 combat:boolean
 constructor(level:number[],combat=true){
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
     for(let z=23;z<26;z++)for(let x=11;x<=14;x++)
       if(x===11||x===14||z===23)this.walls.set(z*26+x,4)
     for(const x of [.5,6.5,12.5])this.addBot(x)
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
 addBot(x:number){
   this.bots.push({x,z:.5,yaw:Math.PI,turn:2,reload:1.5})
 }
 free(x:number,z:number){
   for(const a of [x-.21,x+.21])for(const b of [z-.21,z+.21]){
     if(a<0||b<0||a>=13||b>=13||this.walls.has(index(a,b)))return false
   }
   return !this.combat||distance({x,z},base)>.62
 }
 move(p:Point,dx:number,dz:number){
   const valid=(x:number,z:number)=>this.free(x,z)&&
     (p===this.player||distance({x,z},this.player)>.52)&&
     this.bots.every(b=>b===p||distance({x,z},b)>.55)
   const {x,z}=p
   if(valid(x+dx,z))p.x+=dx
   if(valid(p.x,z+dz))p.z+=dz
   return distance({x,z},p)>.00001
 }
 fire(p:Point & {yaw:number},hostile:boolean){
   this.shots.push({x:p.x,z:p.z,dx:-Math.sin(p.yaw),dz:-Math.cos(p.yaw),hostile})
 }
 hit(s:Shot){
   const {x,z}=s
   if(x<0||x>=13||z<0||z>=13)return true
   const key=index(x,z),tile=this.walls.get(key)
   if(tile===4)this.walls.delete(key)
   if(tile===4||tile===9)return true
   if(distance(s,base)<.43){this.outcome='BASE DESTRUIDA';return true}
   if(s.hostile){
     if(distance(s,this.player)>.29)return false
     if(this.shield<=0){
       if(--this.lives===0)this.outcome='FIN DE PARTIDA'
       Object.assign(this.player,{x:4.5,z:12.5,yaw:0})
       this.shield=3
     }
   }else{
     const victim=this.bots.find(b=>distance(s,b)<.34)
     if(!victim)return false
     this.bots.splice(this.bots.indexOf(victim),1)
     if(!this.bots.length&&!this.reserve)this.outcome='VICTORIA'
   }
   return true
 }
 tick(dt:number,shoot:boolean){
   if(!this.combat||this.outcome)return
   this.shield-=dt;this.reload-=dt;this.cooldown-=dt
   this.sparks=this.sparks.filter(f=>(f.time-=dt)>0)
   if(shoot&&this.reload<=0){this.fire(this.player,false);this.reload=.32}
   if(this.reserve&&this.bots.length<4&&this.cooldown<=0){
     const x=[6.5,.5,12.5][this.spawn++%3]
     if([this.player,...this.bots].every(b=>distance({x,z:.5},b)>1)){
       this.reserve--;this.addBot(x);this.cooldown=2.5
     }else this.cooldown=.4
   }
   for(const b of this.bots){
     b.turn-=dt;b.reload-=dt
     const near=distance(b,this.player)<4
     const goal=near?this.player:base
     const angle=Math.atan2(b.x-goal.x,b.z-goal.z)
     if(b.turn<=0){
       b.yaw=Math.round(angle/(Math.PI/2))*Math.PI/2
       b.turn=1.6
     }
     if(b.reload<=0){
       this.fire({...b,yaw:near||distance(b,base)<3?angle:b.yaw},true)
       b.reload=1.8
     }
     if(!this.move(b,-Math.sin(b.yaw)*dt*.74,-Math.cos(b.yaw)*dt*.74)){
       b.yaw+=Math.PI/2;b.turn=.55
     }
   }
   this.shots=this.shots.filter(s=>{
     const speed=s.hostile?4.3:9
     const steps=Math.ceil(speed*dt/.08)
     for(let i=0;i<steps&&!this.outcome;i++){
       s.x+=s.dx*speed*dt/steps;s.z+=s.dz*speed*dt/steps
       if(this.hit(s)){this.sparks.push({x:s.x,z:s.z,time:.23});return false}
     }
     return true
   })
 }
}
