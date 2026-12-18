import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCastLighting, createFloorLights } from '../src/cast-lighting.js';
import { showDistance } from '../src/framing.js';
import { createTheatreProps } from '../src/theatre-props.js';

test('theatre relights emission-only FBX artwork while preserving the original and PBR materials', () => {
  const art = new THREE.Texture();
  const fbx = new THREE.MeshPhongMaterial({ color: 0, emissive: 0xffffff, emissiveMap: art });
  const pbr = new THREE.MeshStandardMaterial({ map: art });
  const painted = new THREE.MeshPhongMaterial({ color: 0, map: art, emissiveMap: art });
  const model = new THREE.Mesh(new THREE.BoxGeometry(), [fbx, pbr, painted]);
  const second = new THREE.Mesh(model.geometry, fbx);
  const lighting = createCastLighting();
  lighting.dress(model);
  lighting.dress(second);
  const [lit, preserved, diffuse] = model.material;
  assert.equal(lit, second.material);
  assert.equal(lit.map, art);
  assert.ok(lit.isMeshStandardMaterial);
  assert.ok(lit.emissiveIntensity > 0 && lit.emissiveIntensity < 1);
  assert.equal(fbx.map, null);
  assert.equal(fbx.emissiveIntensity, 1);
  assert.equal(preserved, pbr);
  assert.equal(diffuse, painted);
  const shader = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  lit.onBeforeCompile(shader);
  lighting.setTint(0xffafcc);
  assert.equal(shader.uniforms.castRim.value.getHex(), 0xffafcc);
  assert.match(shader.fragmentShader, /outgoingLight \+= castRim/);
});

test('ground contacts follow the current feet, lift on a jump and reset when changing cast', () => {
  const group = new THREE.Group();
  const update = createFloorLights(group, 5);
  const [spots, shadows] = group.children;
  const dancer = new THREE.Group();
  const rig = new THREE.Group();
  const feet = ['LeftFoot', 'RightFoot'].map((name, i) => {
    const foot = new THREE.Bone();
    foot.name = 'mixamorig' + name;
    foot.position.set(i - .5, .1, 0);
    rig.add(foot);
    return foot;
  });
  dancer.add(rig);
  dancer.position.x = 2;
  update([dancer], 0xffeecc);
  assert.equal(spots.count, 1);
  assert.equal(shadows.count, 2);
  const matrix = new THREE.Matrix4();
  shadows.getMatrixAt(0, matrix);
  assert.equal(matrix.elements[12], 1.5);
  feet[0].position.y = 1;
  update([dancer], 0xffeecc);
  assert.equal(shadows.count, 1);
  dancer.position.y = 1;
  update([dancer], 0xffffff);
  assert.equal(shadows.count, 0);
  dancer.clear().add(new THREE.Group());
  dancer.position.y = 0;
  update([dancer], 0xffffff);
  assert.equal(shadows.count, 1);
  shadows.getMatrixAt(0, matrix);
  assert.equal(matrix.elements[12], 2);
  update([], 0xffffff);
  assert.equal(spots.count, 0);
  assert.equal(shadows.count, 0);
});

test('theatre props return to identical transforms when the song is scrubbed backwards', () => {
  const group = new THREE.Group();
  const draw = createTheatreProps(group);
  const [arches, hearts, confetti] = group.children;
  draw(48, 'proposal');
  assert.ok(!arches.visible && hearts.visible && !confetti.visible);
  draw(141.6, 'wedding');
  assert.ok(group.children.every(child => child.visible));
  const snapshots = [hearts, confetti].map(mesh => mesh.instanceMatrix.array.slice());
  draw(144, 'wedding');
  assert.notDeepEqual(hearts.instanceMatrix.array, snapshots[0]);
  draw(141.6, 'wedding');
  assert.deepEqual(hearts.instanceMatrix.array, snapshots[0]);
  assert.deepEqual(confetti.instanceMatrix.array, snapshots[1]);
  draw(0, 'intro');
  assert.ok(group.children.every(child => !child.visible));
});

test('opening shot is tighter on desktop but still respects a narrow frame', () => {
  const wide = { stageHeight: 730, fov: 36, aspect: 1.65, subtitleShare: .19 };
  const intro = showDistance({ ...wide, action: 'intro' });
  assert.ok(intro < showDistance({ ...wide, action: 'dance' }));
  assert.ok(showDistance({ ...wide, aspect: .55, action: 'intro' }) > intro);
});
