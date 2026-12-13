export const fieldOfView=76
// $E08C indexes two four-entry tables, $E46C and $E470.
export const heading=(yaw:number)=>Math.round(yaw*2/Math.PI)&3
export const dx=[0,-1,0,1],dz=[-1,0,1,0]

// Encode movement in the fixed axes of the map. Horizontal wins a tie as in $E451.
export function drivePad(x:number,z:number){
 return x>0?128:x<0?64:z>0?32:z<0?16:0
}

export function touchLayout(w:number,h:number,portrait:boolean,duo:boolean,second=false){
 const step=portrait&&duo?32:!portrait&&w<480?32:36
 const side=(n:number)=>second?w-n:n
 const cx=side(step*1.5+5),cy=h-step*1.5-6
 const buttons=dx.map((x,i)=>({x,z:dz[i],cx:cx+x*step,cy:cy+dz[i]*step}))
 const fx=duo?(portrait?side(116):cx):w-49
 const fy=duo?(portrait?h-92:cy-step*1.5-35):h-54
 return {buttons,step,fx,fy}
}
