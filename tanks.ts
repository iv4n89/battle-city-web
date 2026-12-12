import * as T from 'three'

// The CHR pattern supplies the silhouette, top colors and tread animation.
// Heights and side details are artistic choices. Forward is local -Z.
export function tankGeometry(code:number,rgba:Uint8ClampedArray,phase=0){
 const armor=code===224,fast=code===160
 const xyz:number[]=[],rgb:number[]=[]
 const palette=new Map<number,T.Color>()
 const pattern=Array.from({length:256},(_,i)=>{
   if(!rgba[i*4+3])return
   const hex=rgba[4*i]*65536+rgba[4*i+1]*256+rgba[4*i+2]
   if(!palette.has(hex))palette.set(hex,new T.Color(hex))
   return palette.get(hex)
 })
 const tones=[...palette.values()].sort((a,b)=>a.r+a.g+a.b-b.r-b.g-b.b)
 const [dark,mid,bright]=tones
 const columns=pattern.map((pixel,i)=>{
   if(!pixel)return
   const x=i%16,z=i>>4
   const track=x<4||x>10
   const tip=z<(armor?4:fast?4:5)&&x>=6&&x<=8
   const turret=(x-7)**2+(z-7)**2<=(armor?12:9)
   const top=tip?9:track?(armor?6:5):turret?(armor?12:10):armor?7:fast?5:6
   const bottom=tip?7:track?0:2
   return {pixel,track,tip,top,bottom}
 })
 // Emit only exposed voxel faces, sharing one draw call per tank.
 const faces=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]]
 for(let i=0;i<256;i++){
   const col=columns[i]
   if(!col)continue
   const {pixel,track,tip,top,bottom}=col
   const x=i%16,z=i>>4
   for(let y=bottom;y<top;y++)for(const [dx,dy,dz] of faces){
     const neighbor=x+dx<0||x+dx>15?undefined:columns[i+dx+16*dz]
     if(neighbor&&y+dy>=neighbor.bottom&&y+dy<neighbor.top)continue
     let color=pixel
     if(!dy){
       if(track){
         const edge=x===1||x===13
         const tread=((dz?y:z)+(phase>>2))&1
         color=y===top-1?mid:tread?dark:edge?bright:mid
       }else if(tip)color=dz?dark:y===top-1?bright:mid
       else if(y===2||y===6)color=dark
       else if(y===top-1)color=x<7?bright:mid
       else if(y<6)color=y===4&&(x===5||x===9)?bright:mid
       else color=y===8&&x>=6&&x<=8?dark:pixel
     }
     const light=dy>0?1:dy<0?.25:dx?.53:.82
     const u=[dz,dx,dy],v=[Math.abs(dy),Math.abs(dz),Math.abs(dx)]
     for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
       xyz.push((2*x-15+dx+a*u[0]+b*v[0])/32,(2*y+1+dy+a*u[1]+b*v[1])/32,
         (2*z-15+dz+a*u[2]+b*v[2])/32)
       rgb.push(color.r*light,color.g*light,color.b*light)
     }
   }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 return geometry
}
