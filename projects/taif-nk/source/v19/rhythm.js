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
// Keep the process moving throughout narration gaps. Repeated phase keys
// represented intentional freeze intervals in v16. Their midpoint preserves
// the timing of the corresponding event while removing stationary spans.
const motionKeys=new WeakMap();
function continuousKeys(scene){
 if(motionKeys.has(scene))return motionKeys.get(scene);
 const raw=scene.rhythm?.phase_keys||[[scene.a/24,0],[scene.z/24,1]],groups=[];
 for(const [time,phase] of raw){
  const last=groups.at(-1);
  if(last&&Math.abs(last.phase-phase)<1e-10)last.end=time;
  else groups.push({start:time,end:time,phase});
 }
 const keys=groups.map((g,i)=>[i===0?scene.a/24:i===groups.length-1?scene.z/24:(g.start+g.end)/2,g.phase]);
 motionKeys.set(scene,keys);return keys;
}
export function phaseAt(scene,seconds){
 const keys=continuousKeys(scene);
 if(seconds<=keys[0][0])return keys[0][1];
 for(let i=1;i<keys.length;i++)if(seconds<=keys[i][0]){
  const [a,pa]=keys[i-1],[b,pb]=keys[i];
  const u=clamp((seconds-a)/(b-a));
  // Positive velocity even at key boundaries, eased gently between events.
  const blend=.55*u+.45*ease(u);
  return pa+(pb-pa)*blend;
 }
 return keys.at(-1)[1];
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
  // Camera movement continues while result labels remain readable.
  cameraProgress:clamp(elapsed/((scene.z-scene.a)/24))
 };
}
