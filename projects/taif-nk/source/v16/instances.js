import * as THREE from 'three';

/** Use shared buffers exactly as exported. No shape simplification or LOD. */
export function instanceSharedComponents(model) {
  model.updateMatrixWorld(true);
  const components=[];
  model.traverse(o=>{if(o.userData?.component_id)components.push(o)});
  const candidates=new Map(), batches=[], originals=[];
  const logicalParents=new Map();
  for(const component of components){
    const assemblyId=String(component.userData.assembly_id||'');
    let assembly=component.parent;
    while(assembly&&assembly!==model&&String(assembly.userData?.landmark_id||assembly.userData?.source_id||'')!==assemblyId)assembly=assembly.parent;
    if(!assembly||!assemblyId)continue;
    logicalParents.set(component,assembly);
    component.traverse(mesh=>{
      if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.isInstancedMesh||Array.isArray(mesh.material)||mesh.morphTargetInfluences||mesh.geometry.morphAttributes?.position?.length)return;
      // Geometry and material identity is stronger than an approximate hash.
      const key=[assembly.uuid,mesh.geometry.uuid,mesh.material.uuid,mesh.castShadow,mesh.receiveShadow,mesh.renderOrder].join('|');
      if(!candidates.has(key))candidates.set(key,[]);
      candidates.get(key).push({mesh,component,assembly});
    });
  }
  let serial=0;
  for(const records of candidates.values()){
    if(records.length<2)continue;
    const {mesh:first,assembly}=records[0];
    const batch=new THREE.InstancedMesh(first.geometry,first.material,records.length);
    batch.name=`Shared_components_${++serial}`;
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;
    batch.userData.runtime_batch=true;
    batch.userData.batch_id=`component-batch-${serial}`;
    batch.userData.assembly_id=String(records[0].component.userData.assembly_id);
    const inverse=new THREE.Matrix4().copy(assembly.matrixWorld).invert();
    batch.userData.instance_to_component=records.map((record,i)=>{
      batch.setMatrixAt(i,new THREE.Matrix4().multiplyMatrices(inverse,record.mesh.matrixWorld));
      record.mesh.userData.runtime_original_visibility=record.mesh.visible;
      record.mesh.visible=false;
      record.mesh.userData.runtime_instanced_original=true;
      originals.push(record.mesh);
      return String(record.component.userData.component_id);
    });
    batch.instanceMatrix.needsUpdate=true;batch.computeBoundingBox();batch.computeBoundingSphere();
    assembly.add(batch);batches.push(batch);
  }
  const componentMap=new Map(components.map(o=>[String(o.userData.component_id),o]));
  return {
    components,componentMap,batches,originals,
    setEnabled(enabled){
      for(const batch of batches)batch.visible=!!enabled;
      for(const original of originals)original.visible=enabled?false:original.userData.runtime_original_visibility;
    },
    ownerForHit(hit){
      if(!hit.object?.isInstancedMesh||hit.instanceId===undefined)return null;
      return componentMap.get(hit.object.userData.instance_to_component?.[hit.instanceId])||null;
    },
    report(){return {componentCount:components.length,batchCount:batches.length,replacedPrimitiveObjects:originals.length,
      renderPrimitiveReduction:originals.length-batches.length,
      batches:batches.map(b=>({batchId:b.userData.batch_id,assemblyId:b.userData.assembly_id,instances:b.count,componentIds:b.userData.instance_to_component})),
      note:'Exact shared geometry/material only; compared to the split component scene, not to the formerly merged v2 assembly.'};}
  };
}

