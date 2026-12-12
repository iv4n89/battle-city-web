// $C259, $F009 and $E42B use separate counters for the map and wave.
export function campaign(stage:number){
 return {map:(stage-1)%35,difficulty:Math.min(stage,35),next:stage===70?1:stage+1}
}
