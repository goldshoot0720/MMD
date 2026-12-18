import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function makeArch() {
  // Two champagne-gold frames. Merge the rails, lamp sockets and bases once.
  const frame = [];
  const lamps = [];
  const post = new THREE.CylinderGeometry(.032, .04, 1.55, 12);
  const foot = new THREE.CylinderGeometry(.085, .135, .15, 16);
  const bulb = new THREE.SphereGeometry(.028, 8, 6);
  for (const centre of [-1.63, 1.63]) {
    for (const radius of [1.35, 1.45]) {
      frame.push(new THREE.TorusGeometry(radius, .021, 8, 72, Math.PI).translate(centre, 1.55, 0));
      for (const side of [-1, 1]) {
        const x = centre + side * radius;
        frame.push(post.clone().translate(x, .775, 0));
        frame.push(foot.clone().translate(x, .075, 0));
      }
    }
    for (let i = 0; i <= 32; i++) {
      const angle = i * Math.PI / 32;
      lamps.push(bulb.clone().translate(centre + 1.4 * Math.cos(angle), 1.55 + 1.4 * Math.sin(angle), 0));
    }
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 10; i++) {
        lamps.push(bulb.clone().translate(centre + side * 1.4, 1.55 - i * .135, 0));
      }
    }
  }
  const arch = new THREE.Group();
  arch.position.set(0, .035, -.9);
  arch.add(
    new THREE.Mesh(mergeGeometries(frame), new THREE.MeshStandardMaterial({
      color: 0xffca8d, emissive: 0x763626, roughness: .28, metalness: .44,
    })),
    new THREE.Mesh(mergeGeometries(lamps), new THREE.MeshBasicMaterial({ color: 0xffefd8, toneMapped: false })),
  );
  return arch;
}

function makeHearts() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-.18, .16, -.54, .35, -.49, .62);
  shape.bezierCurveTo(-.45, .86, -.16, .91, 0, .68);
  shape.bezierCurveTo(.16, .91, .45, .86, .49, .62);
  shape.bezierCurveTo(.54, .35, .18, .16, 0, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    curveSegments: 9, depth: .08, bevelSegments: 5, bevelThickness: .115, bevelSize: .078,
  }).center();
  const material = new THREE.MeshStandardMaterial({
    color: 0xff78a1, emissive: 0xa61743, emissiveIntensity: .45, roughness: .25, metalness: .18,
  });
  return new THREE.InstancedMesh(geometry, material, 10);
}

function makeConfetti() {
  const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(.052, .021),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), 144);
  const palette = [0xffda93, 0xff93ba, 0xc6abff, 0xfff1d6, 0x89dcff].map(c => new THREE.Color(c));
  for (let i = 0; i < paper.count; i++) paper.setColorAt(i, palette[i % palette.length]);
  return paper;
}

export function createTheatreProps(group) {
  const arch = makeArch();
  const hearts = makeHearts();
  const confetti = makeConfetti();
  const transform = new THREE.Object3D();
  for (const mesh of [hearts, confetti]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
  }
  group.add(arch, hearts, confetti);

  // All positions are a function of the song clock, including reverse seeks.
  let lastTime, lastAction;
  return (time, action) => {
    if (time === lastTime && action === lastAction) return;
    lastTime = time;
    lastAction = action;
    arch.visible = action === 'wedding';
    hearts.visible = arch.visible || action === 'proposal' || action === 'dance';
    confetti.visible = arch.visible || action === 'jackpot' || action === 'dance' || action === 'rally';
    if (hearts.visible) {
      for (let i = 0; i < hearts.count; i++) {
        const phase = (time * .095 + i * .38197) % 1;
        const side = i % 2 ? 1 : -1;
        const x = 1.05 + (i * 1.57 % 3.2) + .25 * Math.sin(time * .86 + i);
        transform.position.set(side * x, .85 + phase * 3.8, -1.45 - (i % 3) * .66);
        transform.rotation.set(.14, Math.sin(time + i) * .69, side * (.23 + .18 * Math.sin(time + i)));
        transform.scale.setScalar((.18 + .05 * (i % 3)) * Math.sin(phase * Math.PI) ** .5);
        transform.updateMatrix();
        hearts.setMatrixAt(i, transform.matrix);
      }
      hearts.instanceMatrix.needsUpdate = true;
    }
    if (confetti.visible) {
      for (let i = 0; i < confetti.count; i++) {
        const angle = i * 2.4 + time * (1.1 + i % 4 * .37);
        const fall = (time * (.6 + i % 7 * .087) + i * 1.37) % 5.2;
        transform.position.set(5.8 * Math.sin(i * 23.17) + .21 * Math.sin(angle),
          5.3 - fall, 1.7 * Math.cos(i * 11.3) - 1.4);
        transform.rotation.set(angle * 1.23, angle * .8, angle);
        transform.scale.setScalar(Math.min(1, (5.2 - fall) * 2));
        transform.updateMatrix();
        confetti.setMatrixAt(i, transform.matrix);
      }
      confetti.instanceMatrix.needsUpdate = true;
    }
  };
}
