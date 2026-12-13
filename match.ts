import {CartridgeRandom} from './random.ts'
import type {Blast} from './effects.ts'
import {advance} from './ai.ts'
export type Point={x:number,z:number}
export type Rules={runs?:number[][],directions:number[],columns:number[],points:number[],carriers:number[],drops:number[],colors:number[],palettes:number[]}
export type Stage={rules:Rules,wave:number[],number:number,round?:number}
export type Bot=Point & {yaw:number,state:number,slot:number,tread:number,code:number,hp:number,carrier:boolean,birth:number}
type Shot=Point & {slot?:number,dx:number,dz:number,hostile:boolean,speed:number,owner:Point,fresh?:boolean,strong?:boolean}
export const index=(x:number,z:number)=>Math.floor(z*2)*26+Math.floor(x*2)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
// $E72C and $E7AA compare the absolute offsets independently in NES pixels.
export const tankHit=(a:Point,b:Point)=>Math.abs(a.x-b.x)<10/16&&Math.abs(a.z-b.z)<10/16
export const base={x:6.5,z:12.5}
export class Match {
 damage=new Map<number,number>()
 walls=new Map<number,number>()
 bots:Bot[]=[]
 shots:Shot[]=[]
 impacts=new Map<Point,number[]>()
 sparks:Blast[]=[]
 player={x:4.5,z:12.5,yaw:0}
 lives=3
 reserve=0
 shield=192/60
 // $DDEA: six 3-step explosion phases and six final steps, then
 // $DE55 / $DE64: two 14-step cycles of the appearance star.
 recovery=0
 get active(){return this.lives>0&&!this.recovery}
 get star(){return this.recovery>0&&this.recovery<=28?0xa1+4*Math.floor(Math.abs(7-(28-this.recovery)%14)/2):0}
 cooldown=0
 outcome=''
 spawn=0
 freeDrive=false
 combat:boolean
 stage:Stage
 terrain:number[]
 ice=new Set<number>()
 slide=0
 sound:(id:number)=>void=()=>{}
 rng=new CartridgeRandom()
 private directions=0
 private held=0
 private pressed=0
 private dispatch=0
 private scratch=new Uint8Array(256)
 private movement=this.scratch.subarray(0x56,0x5a)
 private playerMove=new Uint8Array(4)
 private pendingMove=false
 private playerState=0xa0
 private finishBirth(){
   // $E3CB consumes the next nonempty run when the star disappears.
   const r=this.scratch
   while(r[0x8f]<4&&!r[0x8b+r[0x8f]])r[0x8f]++
   if(r[0x8f]<4)r[0x8b+r[0x8f]]--
 }
 private drawShield(){
   const r=this.scratch
   r[0x47]=r[0x54]=Math.round(this.player.x*16)+16
   r[0x55]=Math.round(this.player.z*16)+16
   r[0x48]=r[0x55]-8
   r[0x53]=0x2b+((this.frame&2)<<1)
 }
 // $DA7B draws the shield in two halves. The second lookup leaves the
 // tile pointer under the right half in $11/$12 before enemy firing.
 private pointer(){
   if(this.dispatch)return this.dispatch
   const x=Math.round(this.player.x*16)+16,z=Math.round(this.player.z*16)+16
   return 0x400+(z>>3)*32+((x+3)>>3)
 }
 sample=(a:number)=>{
   if(a===10)return (this.frame>>6)&255
   if(a===11)return this.frame&255
   if(a>=0x15&&a<=0x1b)return Math.floor(this.score/10**(0x1b-a))%10
   if(a>=0x73&&a<0x77)return this.kills[a-0x73]
   if(a>=0x90&&a<0xb8){
     const slot=a&7
     const bot=this.bots.find(b=>b.slot===slot)
     const p=slot?bot:this.player
     if(!p)return 0
     switch(a&0xf8){
       case 0x90:return Math.round(p.x*16)+16
       case 0x98:return Math.round(p.z*16)+16
       case 0xa0:{
         const birth=bot?bot.birth:this.recovery
         if(birth>28){
           const age=52-birth
           return age>=18?0x10+24-age:0x73-16*Math.floor(age/3)-age%3
         }
         if(birth)return (birth>14?0xf0:0xe0)+(28-birth)%14
         return bot?bot.state:this.playerState|(Math.round(p.yaw*2/Math.PI)&3)
       }
       case 0xa8:
         if(!bot)return this.power*32
         return (bot.birth?0:bot.code)+(bot.carrier?4:bot.birth?0:bot.hp-1)
       case 0xb0:return bot?.tread??this.tread
     }
   }
   switch(a){
     case 1:return 0x3f // palette page
     case 4:return this.shield>0?2:0
     case 6:return this.held
     case 8:return this.pressed
     case 0x11:return this.pointer()&255
     case 0x12:return this.pointer()>>8
     // $D6B3 leaves the end of the base enclosure update in $13/$14.
     case 0x13:return 0x5d
     case 0x14:return 6
     case 0x3b:return Math.max(0,this.lives-1)%10 // $C801 displays reserves
     case 0x3c:return 255
     case 0x45:return Math.ceil(this.fort/64)
     case 0x46:return Number(this.round>35)
     case 0x4c:return 1
     case 0x4d:return this.frame&32?1:2
     case 0x51:return this.lives
     case 0x66:return Number(this.bonusLife)
     case 0x68:return 128
     case 0x6a:return this.spawn%3
     case 0x6c:return 5
     case 0x7f:return this.reserve
     case 0x80:return this.reserve+this.bots.length+this.sparks.filter(f=>f.slot!==undefined).length
     case 0x82:return this.cooldown
     case 0x84:return 190-4*this.stage.number
     case 0x85:return this.round
     case 0x86:return this.pickup?this.pickup.x*16+16:0
     case 0x87:return this.pickup?this.pickup.z*16+16:0
     case 0x88:return this.pickup?.kind??0
     case 0x89:return Math.ceil(this.shield*60/64)
     default:return this.scratch[a]
   }
 }
 random=()=>this.rng.next(this.frame>>6,this.sample)
 kills=[0,0,0,0]
 score=0
 bonusLife=false
 get round(){return this.stage.round??this.stage.number}
 popup?:Point & {ticks:number}
 beginStage(){
   this.cooldown++ // The first slot was reserved by the constructor.
   this.shield=0
   this.recovery=28
 }
 award(points:number){
   this.score+=points
   if(!this.bonusLife&&this.score>=20000){
     this.bonusLife=true
     this.lives++
     this.sound(4);this.sound(5)
   }
 }
 frame=0
 tread=0
 power=0
 freeze=0
 fort=0
 pickup?:Point & {kind:number}
 constructor(level:number[],stage:Stage,combat=true){
   this.terrain=level.slice()
   this.stage=stage
   this.scratch.set(stage.rules.runs?.[stage.number-1]??[],0x8b)
   this.combat=combat
   level.forEach((id,i)=>{
     if(id===12)this.ice.add(i)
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
     // $CAF5 rewrites six columns across four rows, including the empty
     // perimeter around the brick enclosure.
     for(const z of [11,12])for(const x of [5,6,7])this.clearCell(x,z)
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
   this.terrain[13*z+x]=13
   this.ice.delete(13*z+x)
   for(const offset of [0,1,26,27])this.walls.delete(z*52+x*2+offset)
 }
 protect(id:number){
   for(let z=23;z<26;z++)for(let x=11;x<=14;x++)
     if(x===11||x===14||z===23){this.damage.delete(z*26+x);this.walls.set(z*26+x,id)}
 }
 spawnNext(){
   const {rules,wave,number}=this.stage
   const x=rules.columns[this.spawn%3]
   // $DB48 tests the slot, not the distance to the spawn point.
   const slot=[5,4,3,2].find(i=>!this.bots.some(b=>b.slot===i)&&!this.sparks.some(s=>s.slot===i))
   if(slot===undefined)return
   const code=wave[this.spawn++]
   const carrier=rules.carriers.includes(this.spawn)
   if(carrier){this.pickup=undefined;this.popup=undefined}
   this.bots.push({x,z:.5,yaw:Math.PI,state:0xa2,slot,tread:0,code,carrier,hp:code===224?4:1,birth:28})
   this.reserve--
   this.cooldown=190-4*number
 }
 drop(){
   const {drops}=this.stage.rules
   this.sound(9)
   this.popup=undefined
   // $E8BE draws both coordinates again on overlap, then chooses the type.
   for(let tries=0;tries<256;tries++){
     const x=2+3*(this.random()&3),z=2+3*(this.random()&3)
     if(this.active&&Math.abs(x-this.player.x)<.75&&Math.abs(z-this.player.z)<.75)continue
     this.pickup={x,z,kind:drops[this.random()&7]}
     return
   }
 }
 collect(kind:number){
   const phase=this.frame&63
   if(this.pickup)this.popup={...this.pickup,ticks:50}
   this.pickup=undefined
   this.award(500)
   this.sound(6)
   switch(kind){
     case 0:this.shield=(640-phase)/60;break
     case 1:this.freeze=640-phase;break
     case 2:this.protect(9);this.fort=1280-phase;break
     case 3:this.power=Math.min(3,this.power+1);break
     case 4:
       this.sound(10)
       this.bots=this.bots.filter(b=>{
         if(b.birth>0)return true
         this.destroyBot(b,false)
         return false
       })
       break
     case 5:this.lives++;this.sound(4);this.sound(5);break
   }
 }
 free(x:number,z:number,r=this.combat?.499:.21){
   for(const a of [x-r,x+r])for(const b of [z-r,z+r]){
     if(a<0||b<0||a>=13||b>=13||this.walls.has(index(a,b)))return false
   }
   return !this.combat||distance({x,z},base)>.62
 }
 // $E181 marks occupied half-cells before any tank moves. All eight
 // slots read this same grid until $E1FA clears it after movement.
 occupied=new Set<number>()
 markTanks(){
   this.occupied.clear()
   const mark=({x,z}:Point,slot:number)=>{
     // $E181 stores the upper left cell address and alignment flags for $E1FA.
     const address=0x421+Math.floor(z*2)*32+Math.floor(x*2)
     this.scratch[0xe0+slot]=address
     this.scratch[0xe8+slot]=((address>>8)&3)|(Number.isInteger(2*x)?128:0)|(Number.isInteger(2*z)?64:0)
     const k=index(x,z)
     this.occupied.add(k)
     if(Number.isInteger(2*x))this.occupied.add(k-1)
     if(Number.isInteger(2*z))this.occupied.add(k-26)
   }
   if(this.active)mark(this.player,0)
   for(const b of this.bots)if(!b.birth)mark(b,b.slot)
 }
 classicMove(p:Point,dx:number,dz:number){
   const x=p.x+dx,z=p.z+dz
   // $DC97 probes the two leading corners, inclusive on the negative
   // side and one pixel short on the positive side ($DD6E/$DD76).
   const edge=(v:number)=>v>0?7/16:-8/16
   // $DBF1 walks slots in descending order. Input is processed early
   // here, so defer its scratch writes until the enemy slots have run.
   const r=p===this.player?this.playerMove:this.movement
   if(p===this.player)this.pendingMove=true
   r[0]=Math.round(x*16)+16
   r[1]=Math.round(z*16)+16
   r[2]=dx*128
   r[3]=dz*128
   const first=Math.sign(dx||dz)
   for(const side of [first,-first]){
     const a=x+edge(dx||side),b=z+edge(dz||side)
     if(this.dispatch)this.dispatch=0x442+32*Math.floor(b*2)+Math.floor(a*2)
     if(a<0||b<0||a>=13||b>=13)return false
     const k=index(a,b)
     if(this.walls.has(k)||this.occupied.has(k)||(a>=6&&a<7&&b>=12))return false
   }
   p.x=x;p.z=z
   return true
 }
 steer(x:number,z:number){
   this.directions=(x>.2?128:x<-.2?64:0)|(z>.2?32:z<-.2?16:0)
   this.markTanks()
   if(!this.active||((this.frame+1)&3)===2)return
   const p=this.player
   const onIce=this.ice.has(Math.floor(p.z)*13+Math.floor(p.x))
   const idle=Math.max(Math.abs(x),Math.abs(z))<.2
   if(onIce&&this.slide&&(idle||this.slide>=16)){
     this.slide--
     this.move(p,-Math.round(Math.sin(p.yaw))/16,-Math.round(Math.cos(p.yaw))/16)
     return
   }
   if(idle)return
   if(onIce&&!this.slide){this.slide=28;this.sound(16)}
   if(Math.abs(x)>=Math.abs(z)){x=Math.sign(x);z=0}
   else{z=Math.sign(z);x=0}
   const yaw=Math.atan2(-x,-z)
   const align=(v:number)=>Math.round(v*2)/2
   if(Math.abs(Math.sin(p.yaw-yaw))>.5){
     const a=x?p.x:align(p.x),b=z?p.z:align(p.z)
     if(this.free(a,b)){p.x=a;p.z=b}
   }
   p.yaw=yaw
   this.move(p,x/16,z/16)
   this.tread^=4
 }
 move(p:Point,dx:number,dz:number){
   if(p===this.player&&!this.active)return false
   if(this.combat&&!this.freeDrive)return this.classicMove(p,dx,dz)
   const radius=this.freeDrive&&p===this.player?.29:undefined
   const clear=(other:Point,x:number,z:number)=>{
     const next=distance({x,z},other)
     return next>.86||next>distance(p,other)
   }
   const valid=(x:number,z:number)=>this.free(x,z,radius)&&
     (p===this.player||!this.active||clear(this.player,x,z))&&
     this.bots.every(b=>b===p||b.birth||clear(b,x,z))
   const {x,z}=p
   if(valid(x+dx,z))p.x+=dx
   if(valid(p.x,z+dz))p.z+=dz
   return distance({x,z},p)>.00001
 }
 fire(p:Point & {yaw:number},hostile:boolean){
   const speed=(hostile?(p as Bot).code===192:this.power>0)?15:7.5
   if(!hostile)this.sound(15)
   const axis=(v:number)=>this.freeDrive&&!hostile?v:Math.round(v)
   const dx=axis(-Math.sin(p.yaw)),dz=axis(-Math.cos(p.yaw))
   // $E08C places the projectile eight pixels forward. Free camera angles
   // need continuous checks from the center to avoid skipping corners.
   const offset=this.freeDrive&&!hostile?0:.5
   const slot=hostile?(p as Bot).slot:this.shots.some(s=>s.slot===0)?8:0
   this.scratch[0xd6+slot]=!hostile&&this.power===3?3:Number(speed===15)
   this.shots.push({slot,x:p.x+dx*offset,z:p.z+dz*offset,dx,dz,hostile,speed,owner:p,fresh:!!offset,strong:!hostile&&this.power===3})
 }
 explode(p:Point,kind:Blast['kind']){
   this.sparks.push({x:p.x,z:p.z,kind,age:0})
 }
 destroyBot(b:Bot,scored:boolean){
   this.sparks.push({x:b.x,z:b.z,age:0,kind:'tank',slot:b.slot,
     pointsSprite:scored?0xb9+(b.code-128)/8:undefined})
 }
 ageEffects(){
   this.sparks=this.sparks.filter(f=>{
     if(f.slot===undefined)return ++f.age<(f.kind==='impact'?9:f.kind==='tank'?36:39)
     if(f.pointsSprite===0xbd||((this.frame^f.slot)&1))f.age++
     return f.age<24
   })
 }
 hit(s:Shot){
   return this.hitTerrain(s)||this.hitTank(s)
 }
 hitTerrain(s:Shot){
   const {x,z}=s
   // $E604 probes both sides. $D73C checks the sampled quarter
   // before $E6D8 considers the upgrade carried by this projectile.
   const vertical=Math.abs(s.dz)>Math.abs(s.dx)
   const r=this.scratch
   r[0x54]=Number(!vertical)
   r[0x55]=Number(vertical)
   r[0x64]=4*r[0x54]
   r[0x65]=4*r[0x55]
   const strong=!s.hostile&&(s.strong??this.power===3)
   let brick=false,steel=false,eagle=false
   for(const offset of [0,-1/16]){
     const a=vertical?x+offset:x,b=vertical?z:z+offset
     r[0x47]=Math.round(a*16)+16
     r[0x48]=Math.round(b*16)+16
     if(a<0||b<0||a>=13||b>=13){steel=true;continue}
     if(a>=6&&a<7&&b>=12){eagle=true;continue}
     const key=index(a,b),tile=this.walls.get(key)
     if(tile!==4&&tile!==9)continue
     if(tile===9&&!strong){steel=true;continue}
     const mask=this.damage.get(key)??15
     const bit=1<<((Math.floor(a*4)&1)+2*(Math.floor(b*4)&1))
     if(!(mask&bit))continue
     const strip=vertical?(bit<4?3:12):((bit&5)?5:10)
     const remaining=strong?0:mask&~strip
     if(remaining)this.damage.set(key,remaining)
     else{this.walls.delete(key);this.damage.delete(key)}
     brick=true
   }
   if(!s.hostile){
     if(brick)this.sound(12)
     if(steel)this.sound(13)
   }
   if(eagle){
     this.explode(base,'base')
     this.sound(7);this.sound(11)
     this.outcome='BASE DESTRUIDA'
   }
   return brick||steel||eagle
 }
 hitTank(s:Shot){
   if(s.hostile){
     if(!this.active||!tankHit(s,this.player))return false
     if(this.shield<=0){
       this.explode(this.player,'tank')
       this.sound(7);this.sound(8)
       // $E363 preserves the slide counter. Only $E413 resets it on stage entry.
       this.recovery=52
       this.power=0;this.shield=0
     }
   }else{
     // $E77E visits the higher slot first, even after a slot is reused.
     let victim:Bot|undefined
     for(const b of this.bots){
       if(!b.birth&&tankHit(s,b)&&(!victim||b.slot>victim.slot))victim=b
     }
     if(!victim)return false
     if(victim.carrier){this.drop();victim.carrier=false}
     if(--victim.hp>0){this.sound(14);return true}
     this.destroyBot(victim,true)
     this.sound(10)
     const type=(victim.code-128)/32
     this.kills[type]++
     this.award(this.stage.rules.points[type])
     this.bots.splice(this.bots.indexOf(victim),1)
   }
   return true
 }
 tick(dt:number,shoot:boolean,pad=this.directions|Number(shoot)){
   if(!this.combat||this.outcome)return
   if(!this.freeDrive&&!this.occupied.size)this.markTanks()
   this.pressed=pad&~this.held
   this.held=pad
   this.frame++
   this.shield=Math.max(0,Math.round(this.shield*60-1)/60)
   if(this.recovery&&(this.frame&3)!==2){
     this.recovery--
     if(this.recovery===28){
       // $DE0D charges the life after the explosion, before the next star.
       if(--this.lives===0){
         this.recovery=0
       }else{
         Object.assign(this.player,{x:4.5,z:12.5,yaw:0})
         this.tread=0
       }
     }
     if(this.active)this.shield=(192-((this.frame&63)||64))/60
   }
   if(this.fort){
     this.fort--
     if(!this.fort)this.protect(4)
     else if(this.fort<=192&&!(this.frame&15))this.protect(this.frame&16?9:4)
   }
   if(this.freeze)this.freeze--
   if(this.popup&&!--this.popup.ticks)this.popup=undefined
   const dying=this.sparks.some(s=>s.slot!==undefined)
   this.ageEffects()
   if(dying&&!this.reserve&&!this.bots.length&&!this.sparks.some(s=>s.slot!==undefined)){
     this.outcome='VICTORIA'
     return
   }
   // $E076 keeps a projectile slot occupied for three phases of three ticks.
   for(const [owner,times] of this.impacts){
     const active=times.filter(t=>t>this.frame)
     if(active.length)this.impacts.set(owner,active)
     else this.impacts.delete(owner)
   }
   if(shoot&&this.active&&(this.impacts.get(this.player)?.length??0)+this.shots.filter(s=>!s.hostile).length<(this.power>=2?2:1)){
     this.fire(this.player,false)
   }
   const updatePlayer=this.active&&(this.frame&3)!==2
   if(updatePlayer)this.playerState=this.directions&&!this.slide?0xa0:0x88
   const clock=(this.frame>>6)&255
   const slots=[...this.bots].sort((a,b)=>b.slot-a.slot)
   for(const b of slots){
     this.scratch[0x5a]=b.slot
     if(b.birth){
       if(((this.frame^b.slot)&1)&&!--b.birth)this.finishBirth()
       continue
     }
     if(this.freeze)continue
     // $DC25 gives fast tanks a turn every frame; others alternate by slot.
     if(b.code===0xa0||((this.frame^b.slot)&1)){
       let moved=false
       // $DC3D loads the movement routine before its random decisions.
       this.dispatch=[0xdc52,0xdd48,0xdc7c,0xdd94,0xdd89,0xdd7e][(b.state>>4)-8]
       b.state=advance(b.state,b,this.player,this.stage.number,clock,this.stage.rules.directions,
         this.random,(dx,dz)=>{
           moved=this.move(b,dx,dz)
           return moved
         })
       this.dispatch=0
       // $DD29 toggles on movement and the first pause tick. A direct
       // reversal returns through $DD47 without changing the tracks.
       if(moved||(b.state&0xfc)===0x88)b.tread^=4
       b.yaw=(b.state&3)*Math.PI/2
     }
   }
   if(updatePlayer&&this.playerState===0x88&&!this.slide)this.playerState=0x84
   if(this.pendingMove){
     this.movement.set(this.playerMove)
     this.pendingMove=false
   }
   this.scratch[0x5a]=this.scratch[0x5b]=255
   if(this.shield>0)this.drawShield()
   // $E162 checks every active slot after all movement, including a tank
   // that finished appearing on this tick.
   for(const b of slots){
     if(b.birth||this.freeze)continue
     if(!(this.random()&31)&&!this.impacts.has(b)&&!this.shots.some(s=>s.owner===b))this.fire(b,true)
   }
   if(this.cooldown>0)this.cooldown--
   else if(this.reserve&&this.bots.length<4)this.spawnNext()
   this.occupied.clear()
   const classic=!this.freeDrive
   const impact=(s:Shot,before:number)=>{
     if(s.owner)this.impacts.set(s.owner,[...this.impacts.get(s.owner)??[],this.frame+9])
     if(this.sparks.length===before)this.explode(s,'impact')
     return false
   }
   this.shots=this.shots.filter(s=>{
     // $C2F2 moves existing projectiles before $C2FB creates new ones.
     const speed=s.fresh?0:s.speed
     s.fresh=false
     // $E604 samples normal shots on alternate frames by slot parity.
     const slot=s.hostile?(s.owner as Bot)?.slot??0:0
     const check=s.speed===15||((slot^this.frame)&1)
     const steps=classic?1:Math.max(1,Math.ceil(speed*dt/.08))
     for(let i=0;i<steps&&!this.outcome;i++){
       s.x+=s.dx*speed*dt/steps;s.z+=s.dz*speed*dt/steps
       // Slot coordinates survive an impact even after its sprite disappears.
       if(s.slot!==undefined){
         this.scratch[0xb8+s.slot]=Math.round(s.x*16)+16
         this.scratch[0xc2+s.slot]=Math.round(s.z*16)+16
       }
       const before=this.sparks.length
       if(classic?check&&this.hitTerrain(s):this.hit(s))return impact(s,before)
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
   // $E910 cancels opposing shots before $E70C tests tank hits.
   if(classic)this.shots=this.shots.filter(s=>{
     const before=this.sparks.length
     if(!this.hitTank(s))return true
     // $E757 frees the shot immediately if the shield absorbed it.
     if(s.hostile&&this.shield>0)return false
     return impact(s,before)
   })
   // $E972 runs after projectile collisions.
   if(this.active&&this.pickup&&Math.abs(this.pickup.x-this.player.x)<.75&&Math.abs(this.pickup.z-this.player.z)<.75)this.collect(this.pickup.kind)
   if(!this.lives&&!this.outcome)this.outcome='FIN DE PARTIDA'
 }
}
