// The title scene is drawn once per viewport size, on a low-resolution pixel grid.
export function landscape(w:number,h:number,portrait:boolean){
 const layer=document.createElement('canvas')
 layer.width=w; layer.height=h
 const c=layer.getContext('2d')!
 let seed=384
 const rand=(n:number)=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*n)
 const r=(color:string,x:number,y:number,width:number,height:number)=>{
   c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),width,height)
 }
 const horizon=Math.round(h*(portrait?.48:.73))
 const cx=Math.round(w*(portrait?.55:.757))
 const dark='#100e21'
 const sky=c.createLinearGradient(0,0,0,horizon)
 ;['#231840','#532257','#a63256','#f85a41','#ffb04e'].forEach((v,i)=>sky.addColorStop(i/4,v))
 c.fillStyle=sky;c.fillRect(0,0,w,h)
 for(let i=0;i<w/3;i++)r('#ffd6bd88',rand(w),rand(horizon*.4),1,1)
 const radius=60,cy=horizon-95
 for(let y=-radius;y<=radius;y++){
   if(y>6 && y%9<1+Math.floor(y/18))continue
   const half=Math.round(Math.sqrt(radius**2-y**2))
   r(y<0?'#fff5b0':'#ffce72',cx-half,cy+y,half*2,1)
 }
 for(let i=0;i<32;i++){
   const x=rand(w),y=rand(horizon-45)
   for(let j=0;j<7;j++)r(y<cy?'#48205488':'#d7484b88',x+rand(58)-30,y+rand(8),10+rand(45),1+rand(3))
 }
 for(let pass=0;pass<2;pass++){
   const color=pass?'#341837':'#802747'
   for(let x=0;x<w;){
     const width=6+rand(19),y=horizon-12-rand(pass?39:65)
     r(color,x,y,width,horizon-y)
     r(color,x+2,y-4,width-5,4)
     if(rand(3)===0)r(color,x+4,y-15,1,14)
     for(let i=2;i<width-2;i+=4)for(let k=y+3;k<horizon;k+=5)
       if(!rand(5))r(pass?'#fd7745':'#e75b45',x+i,k,2,2)
     x+=width+rand(4)
   }
 }
 r(dark,0,horizon,w,h)
 for(let x=0;x<w;x+=3)r(dark,x,horizon-rand(9),5,12)
 // Side profile, lit along the upper edges by the setting sun.
 c.save();c.translate(cx,horizon-12)
 const steel='#38304a',mid='#65506a',light='#b9756a',rim='#ffc070'
 const poly=(color:string,...points:number[])=>{
   const ys=points.filter((_,i)=>i%2)
   for(let y=Math.min(...ys);y<Math.max(...ys);y++){
     const hits:number[]=[]
     for(let j=0;j<points.length;j+=2){
       const k=(j+2)%points.length
       const a=points[j+1],b=points[k+1]
       if((a<=y)!==(b<=y))hits.push(Math.round(points[j]+(y-a)*(points[k]-points[j])/(b-a)))
     }
     hits.sort((a,b)=>a-b)
     for(let i=0;i<hits.length;i+=2)r(color,hits[i],y,hits[i+1]-hits[i],1)
   }
 }
 // Antenna, turret and barrel
 for(let i=0;i<51;i++)r(dark,28+i/6,-58-i,1,2)
 r(dark,19,-64,15,12);r(light,19,-64,15,2)
 r(dark,-7,-67,22,10);r(rim,-7,-67,20,2)
 r(steel,-5,-63,12,4)
 poly(dark,-48,-38,-25,-60,32,-60,52,-43,52,-24,-48,-24)
 poly(rim,-46,-38,-25,-60,32,-60,36,-56,-24,-56)
 poly(mid,-40,-38,-24,-56,3,-56,-10,-37)
 poly(steel,-33,-35,-16,-53,28,-53,44,-37)
 r(dark,31,-48,26,17);r(light,34,-48,22,2)
 for(let i=0;i<5;i++)r(steel,35+i*4,-44,2,9)
 poly(dark,-116,-69,-34,-48,-34,-36,-116,-58)
 poly(rim,-116,-69,-34,-48,-34,-46,-116,-67)
 poly(mid,-116,-66,-34,-45,-34,-43,-116,-64)
 poly(dark,-125,-74,-107,-70,-107,-54,-125,-58)
 poly(light,-125,-74,-107,-70,-107,-68,-125,-72)
 r(steel,-121,-69,5,10)
 r(dark,-46,-49,14,18);r(mid,-46,-49,12,3)
 r(dark,-14,-47,12,6);r('#ffe08a',-12,-46,7,2)
 // Hull and running gear
 poly(dark,-87,-12,-56,-32,66,-32,85,-12,71,7,-69,7)
 poly(light,-87,-12,-56,-32,66,-32,68,-29,-54,-29)
 poly(steel,-79,-13,-52,-28,62,-28,78,-13)
 for(let i=0;i<6;i++){
   const x=-45+18*i
   r(dark,x,-26,16,12);r(mid,x,-26,16,2);r(steel,x+2,-23,13,7)
 }
 r(rim,-74,-18,8,3);r('#fffad0',-73,-18,6,2)
 r(mid,-82,-12,162,2)
 for(let i=0;i<8;i++){
   const x=-64+i*18
   r(steel,x-6,-6,12,13);r(steel,x-8,-4,16,9)
   r(dark,x-5,-4,10,9);r(mid,x-2,-2,4,4)
 }
 for(let i=0;i<180;i++){
   const x=rand(285)-143,y=rand(42)+5
   r(y>14&&rand(4)===0?steel:dark,x,y,rand(14)+2,rand(5)+2)
 }
 c.restore()
 const shade=c.createLinearGradient(0,0,portrait?0:w*.56,portrait?horizon+20:0)
 shade.addColorStop(0,portrait?'#100e2100':dark)
 shade.addColorStop(.59,portrait?'#100e2100':'#100e21cf')
 shade.addColorStop(1,portrait?dark:'#100e2100')
 c.fillStyle=shade;c.fillRect(0,0,w,h)
 return layer
}
