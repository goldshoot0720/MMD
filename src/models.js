import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export { models, modelById, performanceModelIds } from './catalog.js';
const gltfLoader=new GLTFLoader(),fbxLoader=new FBXLoader();
// onProgress receives a 0–1 fraction while the file downloads (when the server
// reports a length), so the UI can show a real progress bar for large FBX files.
export async function loadAsset(url, format = 'GLB', onProgress) {
 const progress = event => {
  if (onProgress && event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
 };
 if (format === 'FBX') {
  const scene = await fbxLoader.loadAsync(url, progress);
  onProgress?.(1);
  return { scene, animations: scene.animations };
 }
 const gltf = await gltfLoader.loadAsync(url, progress);
 onProgress?.(1);
 return gltf;
}
export function instantiateAsset(asset) {
 const model=clone(asset.scene);
 model.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 const wrapper=new THREE.Group(),offset=new THREE.Group();
 offset.position.set(-center.x,-box.min.y,-center.z);offset.add(model);wrapper.add(offset);
 wrapper.scale.setScalar(2.8/Math.max(size.y,.001));wrapper.position.y=.04;
 model.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
 return wrapper;
}
