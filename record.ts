export type RecordArt={heading:number[],digits:number[][],palettes:number[][]}

// $D951 skips leading zeroes but still advances 32 pixels per place.
export function recordMap(art:RecordArt,score:number){
 const cells=art.heading.slice()
 const value=String(score).slice(-7)
 for(let i=0;i<value.length;i++){
   const shift=4*(7-value.length+i)
   const digit=art.digits[Number(value[i])]
   for(let j=0;j<digit.length;j+=2)cells[digit[j]+shift]|=digit[j+1]
 }
 return cells
}
