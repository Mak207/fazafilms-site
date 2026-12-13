// Film timing follows the recorded meaning groups. Seconds are authoring time,
// while a/z retain the shared 24-tick timeline consumed by the interactive.
const clamp=v=>Math.max(0,Math.min(1,v));
export const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
export const phasePlans={
 site:[0,.32,.66,1],prep:[.06,.50,.94],column:[.29,.39,.69,.96],
 vacuum:[.06,.32,.68,.96],hydroclean:[.035,.28,.40,.96],
 slurry:[.035,.11,.34,.69,.96],separation:[.08,.56,.94],
 fixedhydro:[.03,.12,.23],fraction:[.07,.29,.66,.96],
 fcc:[.08,.44,.69,.96],mix:[.06,.94],gas:[.08,.94],
 wash:[.08,.47,.94],concentrate:[.08,.36,.71,.96],
 hydrogen:[.07,.48,.94],air:[.07,.48,.94],sulfur:[.08,.48,.96],
 products:[.06,.94],outro:[0,1],bitumen:[.06,.94],utility:[.06,.94],
 condensate:[.06,.94],visbreak:[.06,.94]
};
export function phaseAt(scene,seconds){
 const nodes=scene.rhythm?.phase_keys;
 if(!nodes?.length)return clamp((seconds-scene.a/24)/((scene.z-scene.a)/24));
 if(seconds<=nodes[0][0])return nodes[0][1];
 for(let i=1;i<nodes.length;i++)if(seconds<=nodes[i][0]){
  const [a,pa]=nodes[i-1],[b,pb]=nodes[i];
  return pa+(pb-pa)*ease((seconds-a)/Math.max(.0001,b-a));
 }
 return nodes.at(-1)[1];
}
export function meaningAt(scene,seconds){
 const cue=scene.rhythm?.meaning_keys;
 if(cue?.length){let n=0;for(const [t,k] of cue)if(seconds>=t)n=k;return n;}
 return Math.max(0,scene.lines.findLastIndex(l=>seconds>=l.start));
}
export function learningState(scene,seconds){
 const start=scene.a/24,elapsed=seconds-start;
 const bridge=scene.rhythm?.bridge;
 const bridgeDuration=bridge?.duration||0;
 const first=scene.lines?.[0]?.speech_start??scene.lines?.[0]?.start??start+1.4;
 const end=scene.rhythm?.result_start??scene.lines?.at(-1)?.end??scene.z/24-2.4;
 return {
  elapsed,phase:phaseAt(scene,seconds),meaning:meaningAt(scene,seconds),
  bridge,bridgeProgress:bridge?clamp(elapsed/bridgeDuration):null,
  inBridge:!!bridge&&elapsed<bridgeDuration,
  orienting:seconds<first,result:seconds>=end,
  quietMap:seconds>=first && seconds<scene.z/24,
  // Cameras settle while the viewer reads the result. The process phase can
  // still move during explanation; no playback-speed change is involved.
  cameraProgress:phaseAt(scene,Math.min(seconds,end))
 };
}
