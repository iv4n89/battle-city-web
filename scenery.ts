type TerrainData={
 tiles:number[][],bricks:number[][],
 scenery:{attributes:number[],palettes:number[]}
}

// Keep NES palette indices until the last step. A zero in foliage lets
// lower-priority sprites show through, even when the backdrop is black.
export function terrainPixels({tiles,bricks,scenery}:TerrainData){
 return tiles.concat(bricks,[tiles[10],tiles[10]]).map((pixels,id)=>{
   const terrain=id>=30?10:id>=14?4:id
   const bank=id>=30?id-29:0
   const offset=16*bank+scenery.attributes[terrain]*4
   return pixels.map(v=>id===11&&!v?null:scenery.palettes[offset+v])
 })
}
