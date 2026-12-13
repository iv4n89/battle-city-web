import {TankDrive} from './drive.ts'
import {relative} from './pads.ts'
import {heading,dx as shotX,dz as shotZ} from './aim.ts'
import {CartridgeRandom} from './random.ts'
import type {Blast} from './effects.ts'
import {advance,spawnDelay} from './ai.ts'
export type Point={x:number,z:number}
export type Rules={runs?:number[][],directions:number[],columns:number[],points:number[],carriers:number[],drops:number[],colors:number[],palettes:number[]}
export type Stage={rules:Rules,wave:number[],number:number,round?:number,constructed?:boolean,coop?:boolean}
export type Bot=Point & {yaw:number,state:number,slot:number,tread:number,code:number,hp:number,carrier:boolean,birth:number}
type Shot=Point & {slot?:number,dx:number,dz:number,hostile:boolean,speed:number,owner:Point,fresh?:boolean,strong?:boolean}
export const index=(x:number,z:number)=>Math.floor(z*2)*26+Math.floor(x*2)
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
// $E72C and $E7AA compare the absolute offsets independently in NES pixels.
export const tankHit=(a:Point,b:Point)=>Math.abs(a.x-b.x)<10/16&&Math.abs(a.z-b.z)<10/16
export const base={x:6.5,z:12.5}
export class Pilot {
 readonly drive=new TankDrive()
 travelYaw=0
 player={x:4.5,z:12.5,yaw:0}
 lives=3
 shield=192/60
 // $DDEA: six 3-step explosion phases and six final steps, then
 // $DE55 / $DE64: two 14-step cycles of the appearance star.
 recovery=0
 get active(){return this.lives>0&&!this.recovery}
 get star(){return this.recovery>0&&this.recovery<=28?0xa1+4*Math.floor(Math.abs(7-(28-this.recovery)%14)/2):0}
 slide=0
 kills=[0,0,0,0]
 score=0
 bonusLife=false
 tread=0
 power=0
 held=0
 pressed=0
 sliding=false
 directions=0
 beforeMove={x:0,z:0,tread:0}
 previousRecovery=0
 playerState=0xa0
 stun=0
 readonly slot:number
 constructor(slot=0){
   this.slot=slot
   this.player.x=this.spawnX
 }
 get spawnX(){return this.slot?8.5:4.5}
 inheritPilot(previous:Pilot){
   this.score=previous.score
   this.lives=previous.lives
   this.power=previous.power
   this.bonusLife=previous.bonusLife
   if(!this.lives)this.recovery=0
 }
}

export class Match extends Pilot {
 second?:Pilot
 readonly pilots:Pilot[]
 bonusWinner?:Pilot
 private absorbed=false
 damage=new Map<number,number>()
 walls=new Map<number,number>()
 bots:Bot[]=[]
 shots:Shot[]=[]
 impacts=new Map<Point,number[]>()
 sparks:Blast[]=[]
 reserve=0
 cooldown=0
 outcome=''
 spawn=0
 // Motion faces along the grid, even when the camera turns on ice.
 combat:boolean
 stage:Stage
 terrain:number[]
 ice=new Set<number>()
 sound:(id:number)=>void=()=>{}
 rng=new CartridgeRandom()
 private dispatch=0
 private scratch=new Uint8Array(256)
 private movement=this.scratch.subarray(0x56,0x5a)
 private playerMove=new Uint8Array(4)
 private pendingMove=false
 private playerRow=0
 private finishBirth(){
   // $E3CB consumes the next nonempty run when the star disappears.
   const r=this.scratch
   while(r[0x8f]<4&&!r[0x8b+r[0x8f]])r[0x8f]++
   if(r[0x8f]<4)r[0x8b+r[0x8f]]--
 }
 // $DA7B draws two halves. These registers survive even when no canvas
 // is attached, and $D44D can sample them on the following simulation tick.
 private spriteRegisters(x:number,z:number,code:number,palette:number,behindTrees=true){
   const r=this.scratch
   r[4]=palette
   if(behindTrees){
     const row=13*Math.floor(z)
     for(const dx of [-5,3]){
       if(this.terrain[row+Math.floor(x+dx/16)]===11)r[4]|=32
     }
   }
   r[0x47]=r[0x54]=Math.round(x*16)+16
   r[0x55]=Math.round(z*16)+16
   r[0x48]=r[0x55]-8
   r[0]=(r[0x55]>>3)<<5
   r[0x53]=code+2
 }
 private finishSprites(){
   // $DEA6 processes slots 0..7 after shots. Only the last occupied
   // slot's writes to the shared sprite registers remain at frame end.
   for(let slot=this.lastSlot;slot>=0;slot--){
     const state=this.sample(0xa0+slot)
     if(!state)continue
     const x=(this.sample(0x90+slot)-16)/16,z=(this.sample(0x98+slot)-16)/16
     const type=this.sample(0xa8+slot)
     if(state>=0xe0){
       this.spriteRegisters(x,z,0xa1+4*Math.floor(Math.abs((state&15)-7)/2),3)
     }else if(state>=0x80){
       const palette=slot<2?slot:type&4?2+((this.frame>>3)&1):this.stage.rules.colors?.[(type&3)+4*(this.frame&1)]??2
       this.spriteRegisters(x,z,(type&0xf0)+this.sample(0xb0+slot)+8*(state&3),palette)
     }else{
       const phase=state>>4
       const large=phase===3||phase===4
       const code=phase===1&&type?0xb9+(type>>5)*4-16:
         large?(phase===4?0xdd:0xed):0xf1+4*(phase<3?phase-1:7-phase)
       this.spriteRegisters(x+(large?.5:0),z+(large?.5:0),code,3,false)
     }
     return
   }
 }
 // $DA7B draws the shield in two halves. The second lookup leaves the
 // tile pointer under the right half in $11/$12 before enemy firing.
 private pointer(){
   if(this.dispatch)return this.dispatch
   if(!this.drawingShield)return this.shotRoutine
   const x=Math.round(this.player.x*16)+16,z=Math.round(this.player.z*16)+16
   return 0x400+(z>>3)*32+((x+3)>>3)
 }
 sample=(a:number)=>{
   if(a===10)return (this.frame>>6)&255
   if(a===11)return this.frame&255
   if(a>=0x15&&a<=0x1b)return Math.floor(this.score/10**(0x1b-a))%10
   if(a>=0x73&&a<0x77)return this.kills[a-0x73]
   if(this.second){
     const q=this.second
     if(a===7)return q.held
     if(a===9)return q.pressed
     if(a>=0x1d&&a<=0x23)return Math.floor(q.score/10**(0x23-a))%10
     if(a===0x52)return q.lives
     if(a===0x67)return Number(q.bonusLife)
     if(a===0x6f)return this.stun
     if(a===0x70)return q.stun
     if(a>=0x77&&a<0x7b)return q.kills[a-0x77]
     if(a===0x83)return 1
     if(a===0x8a)return Math.ceil(q.shield*60/64)
   }
   if(a>=0x90&&a<0xb8){
     const slot=a&7
     const bot=this.bots.find(b=>b.slot===slot)
     // Player movement is committed after the enemy slots on NES.
     const pilot=slot===1&&this.second?this.second:this
     const p=slot!==pilot.slot?bot:this.dispatch?pilot.beforeMove:pilot.player
     if(!p){
       if((a&0xf8)===0xa0){
         // $DBF1 advances explosions in descending slot order.
         if(this.dispatch&&slot<this.scratch[0x5a])return this.scratch[a]
         const blast=this.sparks.find(f=>f.slot===slot)
         return blast?this.destructionState(blast.age):0
       }
       return this.scratch[a]
     }
     switch(a&0xf8){
       case 0x90:return Math.round(p.x*16)+16
       case 0x98:return Math.round(p.z*16)+16
       case 0xa0:{
         const birth=bot?bot.birth:this.dispatch?pilot.previousRecovery:pilot.recovery
         if(!bot&&!birth&&!pilot.lives)return 0
         if(birth>28){
           return this.destructionState(52-birth)
         }
         if(birth)return (birth>14?0xf0:0xe0)+(28-birth)%14
         return bot?bot.state:pilot.playerState|(Math.round(pilot.player.yaw*2/Math.PI)&3)
       }
       case 0xa8:
         if(!bot)return pilot.power*32
         return (bot.birth?0:bot.code)+(bot.carrier?4:bot.birth?0:bot.hp-1)
       case 0xb0:return bot?.birth?this.scratch[a]:bot?.tread??(this.dispatch?pilot.beforeMove.tread:pilot.tread)
     }
   }
   switch(a){
     case 1:return 0x3f // palette page
     case 6:return this.held
     case 8:return this.pressed
     // $DA93 reverses OAM order and resets the buffer offset to 4.
     case 0x0d:return !this.dispatch&&this.drawingShield?(this.frame&1?252:12):4
     case 0x0e:return this.frame&1?252:4
     case 0x6e:return 32
     case 0x11:return this.pointer()&255
     case 0x12:return this.pointer()>>8
     // $D6B3 leaves the end of the base enclosure update in $13/$14.
     case 0x13:return 0x5d
     case 0x14:return 6
     case 0x3c:return 255
     case 0x45:return Math.ceil(this.fort/64)
     case 0x46:return Number(this.round>35)
     case 0x4c:return 1
     case 0x4d:return 255 // $D529 consumes the pending palette
     case 0x51:return this.lives
     case 0x66:return Number(this.bonusLife)
     case 0x68:return 128
     case 0x6a:return this.spawn%3
     case 0x6c:return this.lastSlot
     case 0x7f:return this.reserve
     case 0x80:return this.reserve+this.bots.length+this.sparks.filter(f=>f.slot!==undefined).length
     case 0x82:return this.cooldown
     case 0x84:return spawnDelay(this.stage.number,this.stage.coop)
     case 0x85:return this.round
     case 0x86:return this.pickup?this.pickup.x*16+16:0
     case 0x87:return this.pickup?this.pickup.z*16+16:0
     case 0x88:return this.pickup?.kind??0
     case 0x89:return Math.ceil(this.shield*60/64)
     default:return this.scratch[a]
   }
 }
 random=()=>this.rng.next(this.frame>>6,this.sample)
 get round(){return this.stage.round??this.stage.number}
 popup?:Point & {ticks:number}
 beginStage(){
   this.cooldown++ // The first slot was reserved by the constructor.
   for(const p of this.pilots){p.shield=0;p.recovery=p.lives?28:0}
 }
 award(points:number,p:Pilot=this){
   p.score+=points
   if(!p.bonusLife&&p.score>=20000){
     p.bonusLife=true
     p.lives++
     this.sound(4);this.sound(5)
   }
 }
 frame=0
 freeze=0
 fort=0
 pickup?:Point & {kind:number}
 constructor(level:number[],stage:Stage,combat=true){
   super()
   if(stage.coop)this.second=new Pilot(1)
   this.pilots=this.second?[this.second,this]:[this]
   this.terrain=level.slice()
   this.stage=stage
   this.scratch.set(stage.rules.runs?.[stage.number-1]??[],0x8b)
   this.combat=combat
   level.forEach((id,i)=>{
     if(id===12)this.ice.add(i)
     if(id===14||id===15){
       this.walls.set((Math.floor(i/13)*2+1)*26+i%13*2+Number(id===14),4)
     }
     if(id>10)return
     for(let j=0;j<4;j++){
       const a=j%2,b=j>>1
       if(id<10&&[a===0,b===0,a===1,b===1,false][id%5])continue
       this.walls.set((Math.floor(i/13)*2+b)*26+i%13*2+a,id<5?4:id<10?9:10)
     }
   })
   if(combat){
     this.clearCell(4,12)
     if(this.second)this.clearCell(8,12)
     // $CAF5 rewrites six columns across four rows, including the empty
     // perimeter around the brick enclosure.
     if(stage.constructed)this.clearCell(6,12)
     else{
       for(const z of [11,12])for(const x of [5,6,7])this.clearCell(x,z)
       this.protect(4)
     }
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
 get lastSlot(){return this.second?7:5}
 spawnNext(){
   const {rules,wave,number}=this.stage
   const x=rules.columns[this.spawn%3]
   // $DB48 tests the slot, not the distance to the spawn point.
   const slot=(this.second?[7,6,5,4,3,2]:[5,4,3,2]).find(i=>!this.bots.some(b=>b.slot===i)&&!this.sparks.some(s=>s.slot===i))
   if(slot===undefined)return
   this.clearCell(Math.floor(x),0)
   const code=wave[this.spawn++]
   const carrier=rules.carriers.includes(this.spawn)
   if(carrier){this.pickup=undefined;this.popup=undefined}
   // $D80B clears the four spawn quarters. $D786 leaves the last
   // pattern index and $D813 retains the spawning row.
   this.scratch[4]=0
   this.scratch[0x47]=0x40
   this.scratch[0x48]=3
   this.bots.push({x,z:.5,yaw:Math.PI,state:0xa2,slot,tread:0,code,carrier,hp:code===224?4:1,birth:28})
   this.reserve--
   this.cooldown=spawnDelay(number,this.stage.coop)
 }
 drop(){
   const {drops}=this.stage.rules
   this.sound(9)
   this.popup=undefined
   // $E8BE draws both coordinates again on overlap, then chooses the type.
   for(let tries=0;tries<256;tries++){
     const x=2+3*(this.random()&3),z=2+3*(this.random()&3)
     if(this.pilots.some(p=>p.active&&Math.abs(x-p.player.x)<.75&&Math.abs(z-p.player.z)<.75))continue
     this.pickup={x,z,kind:drops[this.random()&7]}
     return
   }
 }
 collect(kind:number,p:Pilot=this){
   const phase=this.frame&63
   if(this.pickup)this.popup={...this.pickup,ticks:50}
   this.pickup=undefined
   this.award(500,p)
   this.sound(6)
   switch(kind){
     case 0:p.shield=(640-phase)/60;break
     case 1:this.freeze=640-phase;break
     case 2:this.protect(9);this.fort=1280-phase;break
     case 3:p.power=Math.min(3,p.power+1);break
     case 4:
       this.sound(10)
       this.bots=this.bots.filter(b=>{
         if(b.birth>0)return true
         this.destroyBot(b,false)
         return false
       })
       break
     case 5:p.lives++;this.sound(4);this.sound(5);break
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
     this.scratch[0]=address&0xe0
     this.scratch[0xe0+slot]=address
     this.scratch[0xe8+slot]=((address>>8)&3)|(Number.isInteger(2*x)?128:0)|(Number.isInteger(2*z)?64:0)
     const k=index(x,z)
     this.occupied.add(k)
     if(Number.isInteger(2*x))this.occupied.add(k-1)
     if(Number.isInteger(2*z))this.occupied.add(k-26)
   }
   for(const b of this.bots)if(!b.birth)mark(b,b.slot)
   for(const pilot of this.pilots){
     if(pilot.active)mark(pilot.player,pilot.slot)
     Object.assign(pilot.beforeMove,{x:pilot.player.x,z:pilot.player.z,tread:pilot.tread})
   }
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
     // $D5FB leaves the low three row bits shifted into $00.
     const address=0x442+32*Math.floor(b*2)+Math.floor(a*2)
     if(p===this.player)this.playerRow=address&0xe0
     else{
       this.scratch[0]=address&0xe0
       if(this.dispatch)this.dispatch=address
     }
     if(a<0||b<0||a>=13||b>=13)return false
     const k=index(a,b)
     if(this.walls.has(k)||this.occupied.has(k)||(a>=6&&a<7&&b>=12))return false
   }
   p.x=x;p.z=z
   return true
 }
 steer(x:number,z:number){
   this.markTanks()
   this.steerPilot(this,x,z)
 }
 // In 3D, reverse gear and sliding can move opposite the facing direction.
 // Retain the last travel axis for the NES corner alignment and ice rules.
 driveTick(throttle:number,fire:boolean){
   this.markTanks()
   const dir=heading(this.player.yaw)
   this.steerPilot(this,shotX[dir]*throttle,shotZ[dir]*throttle,true)
   this.tick(1/60,fire)
 }
 private steerPilot(pilot:Pilot,x:number,z:number,fixedFacing=false){
   pilot.sliding=false
   pilot.directions=(x>.2?128:x<-.2?64:0)|(z>.2?32:z<-.2?16:0)
   if(!pilot.active||((this.frame+1)&3)===2)return
   if(pilot.stun){pilot.stun--;pilot.directions=0;return}
   const p=pilot.player
   const previous=fixedFacing?pilot.travelYaw:p.yaw
   const onIce=this.ice.has(Math.floor(p.z)*13+Math.floor(p.x))
   const idle=Math.max(Math.abs(x),Math.abs(z))<.2
   if(onIce&&pilot.slide&&(idle||pilot.slide>=16)){
     pilot.sliding=true
     pilot.slide--
     this.move(p,-Math.round(Math.sin(previous))/16,-Math.round(Math.cos(previous))/16)
     return
   }
   if(idle)return
   if(onIce&&!pilot.slide){pilot.slide=28;this.sound(16)}
   if(Math.abs(x)>=Math.abs(z)){x=Math.sign(x);z=0}
   else{z=Math.sign(z);x=0}
   const yaw=Math.atan2(-x,-z)||0
   const align=(v:number)=>Math.round(v*2)/2
   if(Math.abs(Math.sin(previous-yaw))>.5){
     const a=x?p.x:align(p.x),b=z?p.z:align(p.z)
     if(this.free(a,b)){p.x=a;p.z=b;pilot.beforeMove.x=a;pilot.beforeMove.z=b}
   }
   if(fixedFacing)pilot.travelYaw=yaw
   else p.yaw=yaw
   this.move(p,x/16,z/16)
   pilot.tread^=4
 }
 move(p:Point,dx:number,dz:number){
   if(p===this.player&&!this.active)return false
   if(this.combat)return this.classicMove(p,dx,dz)
   const {x,z}=p
   if(this.free(x+dx,z,.29))p.x+=dx
   if(this.free(p.x,z+dz,.29))p.z+=dz
   return distance({x,z},p)>.00001
 }
 fire(p:Point & {yaw:number},hostile:boolean){
   const pilot=this.second&&p===this.second.player?this.second:this
   const speed=(hostile?(p as Bot).code===192:pilot.power>0)?15:7.5
   if(!hostile)this.sound(15)
   const direction=heading(p.yaw)
   const dx=shotX[direction],dz=shotZ[direction]
   const offset=.5 // $E08C places shots eight pixels ahead.
   const slot=hostile?(p as Bot).slot:pilot.slot
   // $E13E copies the older shot (including its impact) to slot 8.
   if(!hostile&&pilot.power>=2&&this.scratch[0xcc+slot]){
     for(const a of [0xb8,0xc2,0xcc,0xd6])this.scratch[a+slot+8]=this.scratch[a+slot]
     for(const s of this.shots)if(s.slot===slot)s.slot=slot+8
   }
   this.scratch[0xcc+slot]=0x40|direction
   this.scratch[0xb8+slot]=Math.round((p.x+dx*offset)*16)+16
   this.scratch[0xc2+slot]=Math.round((p.z+dz*offset)*16)+16
   this.scratch[0xd6+slot]=!hostile&&pilot.power===3?3:Number(speed===15)
   this.shots.push({slot,x:p.x+dx*offset,z:p.z+dz*offset,dx,dz,hostile,speed,owner:p,fresh:true,strong:!hostile&&pilot.power===3})
 }
 explode(p:Point,kind:Blast['kind']){
   this.sparks.push({x:p.x,z:p.z,kind,age:0})
 }
 private destructionState(age:number){
   return age>=18?0x10+24-age:0x73-16*Math.floor(age/3)-age%3
 }
 destroyBot(b:Bot,scored:boolean){
   // $DDEA replaces only the state byte while a slot is exploding.
   this.scratch[0xa8+b.slot]=b.code+(b.carrier?4:0)
   for(const a of [0x90,0x98,0xb0])this.scratch[a+b.slot]=this.sample(a+b.slot)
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
     if(a<0||b<0||a>=13||b>=13){
       steel=true;continue
     }
     if(a>=6&&a<7&&b>=12){eagle=true;continue}
     const key=index(a,b),tile=this.walls.get(key)
     if(tile!==4&&tile!==9)continue
     if(tile===9&&!strong){
       steel=true;continue
     }
     const mask=this.damage.get(key)??15
     const bit=1<<((Math.floor(a*4)&1)+2*(Math.floor(b*4)&1))
     if(!(mask&bit))continue
     const strip=vertical?(bit<4?3:12):((bit&5)?5:10)
     // $E670 probes four pixels further out after a brick hit.
     if(offset){
       r[0x47]-=r[0x65];r[0x48]-=r[0x64]
       if(strong||mask&(strip^bit))r[0x47]=s.slot??0
     }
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
   this.absorbed=false
   if(s.hostile){
     const p=this.pilots.find(p=>p.active&&tankHit(s,p.player))
     if(!p)return false
     if(p.shield>0)this.absorbed=true
     else{
       this.explode(p.player,'tank')
       this.sound(7);this.sound(8)
       p.recovery=52
       p.power=0;p.shield=0
     }
   }else{
     const owner=this.second&&s.owner===this.second.player?this.second:this
     // $E77E visits the higher slot first, even after a slot is reused.
     let victim:Bot|undefined
     for(const b of this.bots){
       if(!b.birth&&tankHit(s,b)&&(!victim||b.slot>victim.slot))victim=b
     }
     if(!victim){
       // $E83F checks the other player after all enemy slots.
       const ally=owner===this?this.second:this
       if(!ally?.active||!tankHit(s,ally.player))return false
       if(ally.shield>0)this.absorbed=true
       else if(!ally.stun)ally.stun=200
       return true
     }
     if(victim.carrier){this.drop();if(victim.hp>1)victim.carrier=false}
     if(--victim.hp>0){this.sound(14);return true}
     this.scratch[0x47]=0
     this.destroyBot(victim,true)
     this.sound(10)
     const type=(victim.code-128)/32
     owner.kills[type]++
     this.award(this.stage.rules.points[type],owner)
     this.bots.splice(this.bots.indexOf(victim),1)
   }
   return true
 }
 private drawingShield=false
 private shotRoutine=0xdbf0
 private advanceShots(dt:number){
   // $E02E walks slots 9..0. The final dispatch pointer is still live
   // when $E162 draws a random byte, unless $E27C drew the shield.
   const ram=this.scratch
   const state=ram[0xcc]
   this.shotRoutine=state>=0x40?0xe051:state?0xe076:0xdbf0
   for(let a=0xcc;a<0xd6;a++){
     const v=ram[a]
     if(v&&v<0x40)ram[a]=(v&15)>1?v-1:v===0x11?0:v-14
   }
   for(const s of this.shots){
     if(!s.fresh){
       s.x+=s.dx*s.speed*dt
       s.z+=s.dz*s.speed*dt
     }
     if(s.slot!==undefined){
       ram[0xb8+s.slot]=Math.round(s.x*16)+16
       ram[0xc2+s.slot]=Math.round(s.z*16)+16
     }
   }
 }
 // $C223 resets the clock. $C238 keeps the simulation running after
 // the last tank disappears. A shot in flight can still cost the stage.
 beginEnding(){
   if(this.outcome!=='VICTORIA')return 256
   for(const times of this.impacts.values())
     for(let i=0;i<times.length;i++)times[i]-=this.frame
   this.frame=0
   return 128
 }
 endingTick(){
   if(this.outcome==='VICTORIA'){
     this.outcome=''
     this.classicTick(0)
     if(!this.outcome)this.outcome='VICTORIA'
   }else{
     this.frame++
     this.ageEffects()
   }
 }
 inherit(previous:Match){
   this.rng=previous.rng
   this.inheritPilot(previous)
   if(this.second&&previous.second)this.second.inheritPilot(previous.second)
 }
 // $CE24 awards the surviving leader 1,000 points when the base stands.
 finishTally(){
   if(!this.second||this.bonusWinner||this.outcome!=='VICTORIA')return
   const count=(p:Pilot)=>p.kills.reduce((a,b)=>a+b,0)
   const delta=count(this)-count(this.second)
   const leader=delta>0?this:this.second
   if(delta&&leader.lives){
     this.bonusWinner=leader
     this.award(1000,leader)
   }
 }
 // $E451 prioritizes right, left, down, up. $E122 reads newly
 // pressed buttons while the generator can still sample the held mask.
 classicTick(pad:number,repeatFire=false,pad2=0){
   this.stepPads(pad,pad2,repeatFire,false)
 }
 onlineTick(pair:number){
   this.stepPads(pair&255,pair>>8,false,true)
 }
 private stepPads(pad:number,pad2:number,repeatFire:boolean,online:boolean){
   this.markTanks()
   let repeatSecond=false
   for(const p of this.pilots){
     let input=p.slot?pad2:pad
     if(online&&(input&relative)){
       if(input&192)p.drive.request(input&64?-1:1)
       const {throttle,fire}=p.drive.controls(p,input&16?-1:input&32?1:0,!!(input&3))
       const dir=heading(p.player.yaw)
       this.steerPilot(p,shotX[dir]*throttle,shotZ[dir]*throttle,true)
       input=p.directions|Number(fire)
       if(p.slot)repeatSecond=true
       else{pad=input;repeatFire=true}
     }else{
       const x=input&128?1:input&64?-1:0
       this.steerPilot(p,x,x?0:input&32?1:input&16?-1:0)
     }
     if(p.slot){p.pressed=input&~p.held;p.held=input}
   }
   this.tick(1/60,!!(pad&3&(repeatFire?3:~this.held)),pad,repeatSecond)
 }
 tick(dt:number,shoot:boolean,pad=this.directions|Number(shoot),repeatSecond=false){
   if(!this.combat||this.outcome)return
   if(!this.occupied.size)this.markTanks()
   this.pressed=pad&~this.held
   this.held=pad
   this.frame++
   this.drawingShield=this.shield>0
   const wasActive=this.active
   for(const p of this.pilots){
     p.previousRecovery=p.recovery
     p.shield=Math.max(0,Math.round(p.shield*60-1)/60)
     if(p.recovery&&(this.frame&3)!==2){
       p.recovery--
       if(p.recovery===28){
         // $DE0D charges the life after the explosion, before the next star.
         if(--p.lives===0){
           p.recovery=0
         }else{
           Object.assign(p.player,{x:p.spawnX,z:12.5,yaw:0})
           p.travelYaw=0
           p.stun=0
           p.playerState=0xa0
           this.scratch[4]=0
           this.scratch[0x47]=0x40
           this.scratch[0x48]=27
         }
       }
       if(p.active){
         p.tread=0
         p.shield=(192-((this.frame&63)||64))/60
       }
     }
   }
   if(this.fort){
     this.fort--
     if(!this.fort)this.protect(4)
     else if(this.fort<=192&&!(this.frame&15))this.protect(this.frame&16?9:4)
   }
   if(this.freeze)this.freeze--
   if(this.popup&&!--this.popup.ticks)this.popup=undefined
   const dying=this.sparks.some(s=>s.slot!==undefined)
   if(dying){
     this.scratch.fill(0,0xa2,0xa6)
     for(const effect of this.sparks)if(effect.slot!==undefined)
       this.scratch[0xa0+effect.slot]=this.destructionState(effect.age)
   }
   this.ageEffects()
   // $C728 checks for victory after the remaining collisions and pickups.
   const cleared=dying&&!this.reserve&&!this.bots.length&&!this.sparks.some(s=>s.slot!==undefined)
   // $E076 keeps a projectile slot occupied for three phases of three ticks.
   for(const [owner,times] of this.impacts){
     const active=times.filter(t=>t>this.frame)
     if(active.length)this.impacts.set(owner,active)
     else this.impacts.delete(owner)
   }
   const updatePlayer=wasActive&&(this.frame&3)!==2
   const q=this.second
   if(q?.active&&(this.frame&3)!==2)q.playerState=q.directions&&!q.sliding?0xa0:0x88|(q.playerState&4)
   if(updatePlayer)this.playerState=this.directions&&!this.sliding?0xa0:0x88|(this.playerState&4)
   if(updatePlayer)this.scratch[0]=this.playerState<0xa0?0x80:Math.round(this.player.yaw*2/Math.PI)&3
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
       const old=b.state
       // $DD9C writes the target and the direction table index before
       // requesting the random bit that breaks a diagonal tie.
       const player=(old&0xf0)===0xc0&&q?q.beforeMove:this.beforeMove
       if(old>=0xb0&&old<0xe0){
         const target=(old&0xf0)===0xb0?base:player
         this.scratch[0x71]=Math.round(target.x*16)+16
         this.scratch[0x72]=Math.round(target.z*16)+16
         this.scratch[0x65]=1+Math.sign(target.z-b.z)
         this.scratch[0x64]=3*this.scratch[0x65]+1+Math.sign(target.x-b.x)
       }
       b.state=advance(b.state,b,player,this.stage.number,clock,this.stage.rules.directions,
         this.random,(dx,dz)=>{
           moved=this.move(b,dx,dz)
           return moved
         },this.stage.coop)
       if((b.state&0xfc)===0x88)this.scratch[0]=0x80
       if((b.state&0xfc)===0x90)this.scratch[0]=0x90
       if((old&0xfc)===0x84)this.scratch[0]=0xa0
       // $DE72 selects the base or player through $E420.
       // $DE8E sends odd slots after player II while both are alive.
       if(q&&(b.state&0xf0)===0xd0&&(!this.lives||((b.slot&1)&&q.lives)))b.state-=16
       if(b.state>=0xb0&&b.state<0xe0)this.scratch[0]=b.state&0xf0
       this.dispatch=0
       // $DD29 toggles on movement and the first pause tick. A direct
       // reversal returns through $DD47 without changing the tracks.
       if(moved||(b.state&0xfc)===0x88)b.tread^=4
       b.yaw=(b.state&3)*Math.PI/2
     }
   }
   if(q?.active&&(this.frame&3)!==2&&q.playerState<0xa0&&!q.sliding)q.playerState-=4
   if(updatePlayer&&this.playerState<0xa0&&!this.sliding)this.playerState-=4
   if(this.pendingMove){
     this.scratch[0]=this.playerRow
     this.movement.set(this.playerMove)
     this.pendingMove=false
   }
   this.scratch[0x5a]=this.scratch[0x5b]=255
   this.advanceShots(dt)
   this.drawingShield=this.drawingShield||this.shield>0
   if(this.drawingShield)this.spriteRegisters(this.player.x,this.player.z,0x29+((this.frame&2)<<1),2)
   for(const p of this.pilots){
     if(!p.active||!(p.slot?(repeatSecond?p.held:p.pressed)&3:shoot))continue
     const busy=(this.impacts.get(p.player)?.length??0)+this.shots.filter(s=>s.owner===p.player).length
     if(busy<(p.power>=2?2:1))this.fire(p.player,false)
   }
   // $E162 checks every active slot after all movement, including a tank
   // that finished appearing on this tick.
   for(const b of slots){
     if(b.birth||this.freeze)continue
     if(!(this.random()&31)&&!this.impacts.has(b)&&!this.shots.some(s=>s.owner===b))this.fire(b,true)
   }
   if(this.cooldown>0)this.cooldown--
   else if(this.reserve&&this.bots.length<this.lastSlot-1)this.spawnNext()
   this.occupied.clear()
   const impact=(s:Shot,before:number)=>{
     if(s.slot!==undefined)this.scratch[0xcc+s.slot]=0x33
     if(s.owner)this.impacts.set(s.owner,[...this.impacts.get(s.owner)??[],this.frame+9])
     if(this.sparks.length===before)this.explode(s,'impact')
     return false
   }
   // $E604 resolves the highest numbered projectile first.
   this.shots.sort((a,b)=>(b.slot??0)-(a.slot??0))
   this.shots=this.shots.filter(s=>{
     s.fresh=false
     // $E604 samples normal shots on alternate frames by slot parity.
     const slot=s.slot??(s.hostile?(s.owner as Bot)?.slot??0:0)
     const check=s.speed===15||((slot^this.frame)&1)
     const before=this.sparks.length
     return this.outcome||!check||!this.hitTerrain(s)||impact(s,before)
   })
   const cancelled=new Set<Shot>()
   for(const a of this.shots){
     if(a.hostile||cancelled.has(a))continue
     const b=this.shots.find(b=>(b.hostile||(this.second&&b.owner!==a.owner))&&!cancelled.has(b)&&Math.abs(b.x-a.x)<6/16&&Math.abs(b.z-a.z)<6/16)
     if(b){cancelled.add(a);cancelled.add(b)}
   }
   for(const s of cancelled)if(s.slot!==undefined)this.scratch[0xcc+s.slot]=0
   if(cancelled.size)this.shots=this.shots.filter(s=>!cancelled.has(s))
   // $E910 cancels opposing shots before $E70C tests tank hits.
   this.shots=this.shots.filter(s=>{
     const before=this.sparks.length
     if(!this.hitTank(s))return true
     // $E757 frees the shot immediately if the shield absorbed it.
     if(this.absorbed){
       if(s.slot!==undefined)this.scratch[0xcc+s.slot]=0
       return false
     }
     return impact(s,before)
   })
   // $E972 runs after projectile collisions.
   for(const p of this.pilots){
     if(p.active&&this.pickup&&Math.abs(this.pickup.x-p.player.x)<.75&&Math.abs(this.pickup.z-p.player.z)<.75)
       this.collect(this.pickup.kind,p)
   }
   if(this.pickup)this.scratch[0x49]=255
   this.finishSprites()
   this.scratch[0x3b]=Math.max(0,this.lives-1)%10
   if(!this.lives&&!this.second?.lives&&!this.outcome)this.outcome='FIN DE PARTIDA'
   if(cleared&&!this.outcome)this.outcome='VICTORIA'
 }
}
