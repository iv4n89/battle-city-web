export const fieldOfView=76
// $E08C indexes two four-entry tables, $E46C and $E470.
export const heading=(yaw:number)=>Math.round(yaw*2/Math.PI)&3
export const dx=[0,-1,0,1],dz=[-1,0,1,0]
export function sightOffset(yaw:number,height:number){
 const angle=yaw-heading(yaw)*Math.PI/2
 return Math.tan(angle)*height/(2*Math.tan(fieldOfView*Math.PI/360))
}
