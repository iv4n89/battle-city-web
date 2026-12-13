export const fieldOfView=76
// $E08C indexes two four-entry tables, $E46C and $E470.
export const heading=(yaw:number)=>Math.round(yaw*2/Math.PI)&3
export const dx=[0,-1,0,1],dz=[-1,0,1,0]
export function sightOffset(yaw:number,height:number){
 const angle=yaw-heading(yaw)*Math.PI/2
 return Math.tan(angle)*height/(2*Math.tan(fieldOfView*Math.PI/360))
}

// Resolve the dominant input axis before rotating it by a quarter turn.
// Forward and fire always agree, even at the boundary between two headings.
export function drivePad(x:number,z:number,yaw:number){
 if(Math.max(Math.abs(x),Math.abs(z))<.2)return 0
 const local=Math.abs(x)>=Math.abs(z)?(x>0?3:1):(z>0?2:0)
 return [16,64,32,128][(heading(yaw)+local)&3]
}

// A horizontal input turns the camera. Only the longitudinal input drives.
export function tankDrive(yaw:number,turn:number,throttle:number,dt:number){
 const steering=Math.abs(turn)<.2?0:Math.max(-1,Math.min(1,turn))
 const angle=yaw-steering*dt*2
 return {angle,pad:drivePad(0,throttle,angle)}
}
