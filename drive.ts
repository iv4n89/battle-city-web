import {dx,dz,heading} from './aim.ts'
import type {Match,Pilot} from './match.ts'

const quarter=Math.PI/2
const duration=13 // 217 ms at 60 Hz

// The camera alone passes through intermediate angles. Turn requests come
// from press events, so even a short tap works and a held key never spins.
export class TankDrive {
 private pending=0
 private turn=0
 private elapsed=0
 private bufferedFire=false

 request(side:number){
   this.pending=Math.sign(side)
 }
 release(){
   this.pending=0
   this.bufferedFire=false
 }
 get turning(){return this.turn!==0||this.pending!==0}
 angle(yaw:number){
   const t=this.elapsed/duration
   return yaw-this.turn*quarter*t*t*(3-2*t)
 }
 controls(pilot:Pilot,vertical:number,fire:boolean){
   const p=pilot.player
   if(!pilot.active||pilot.stun){
     this.turn=this.elapsed=0
     this.release()
   }
   if(!this.turn&&this.pending){
     this.turn=this.pending
     this.pending=0
   }
   let throttle=-Math.sign(vertical)
   if(this.turn){
     throttle=0
     this.bufferedFire||=fire
     fire=false
     if(++this.elapsed===duration){
       p.yaw=((heading(p.yaw)-this.turn)&3)*quarter
       this.turn=this.elapsed=0
       fire=this.bufferedFire
       this.bufferedFire=false
     }
   }
   return {throttle,fire}
 }
 tick(game:Match,vertical:number,trigger:boolean){
   const {throttle,fire}=this.controls(game,vertical,trigger)
   const p=game.player
   if(game.combat)game.driveTick(throttle,fire)
   else if(throttle&&game.active){
     const dir=heading(p.yaw)
     return game.move(p,dx[dir]*throttle*2.7/60,dz[dir]*throttle*2.7/60)
   }
   return !!throttle&&game.active||game.sliding
 }
}
