import * as THREE from 'three';

// The built-in FBXs carry the *entire* painted colour in the emission channel.
// Retain the artwork as a diffuse map, with a small amount of unlit fill for
// shadowed faces. GLBs and materials with authored colour/metalness stay intact.
export function createCastLighting() {
  const materials = new WeakMap();
  const rim = { value: new THREE.Color(0xbfafff) };

  function lightMaterial(source) {
    if (!source.isMeshPhongMaterial || source.map || !source.emissiveMap ||
        source.color.getHex() !== 0) return source;
    if (materials.has(source)) return materials.get(source);
    const material = new THREE.MeshStandardMaterial({
      name: source.name,
      map: source.emissiveMap,
      color: new THREE.Color(.66, .66, .66),
      emissive: 0xffffff,
      emissiveMap: source.emissiveMap,
      emissiveIntensity: .32,
      metalness: 0,
      roughness: .79,
      side: source.side,
      opacity: source.opacity,
      transparent: source.transparent,
      alphaTest: source.alphaTest,
    });
    // A broad coloured edge separates hair and dark clothing from the night set.
    // Use the skinned view-space normal so the highlight follows the pose.
    material.onBeforeCompile = shader => {
      shader.uniforms.castRim = rim;
      shader.fragmentShader = 'uniform vec3 castRim;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
         float sideLight = smoothstep(-0.6, 0.7, dot(normal, vec3(-0.78, 0.62, 0.0)));
         outgoingLight += castRim * edge * (0.045 + 0.18 * sideLight);
         #include <opaque_fragment>`,
      );
    };
    materials.set(source, material);
    return material;
  }

  return {
    setTint(color) { rim.value.set(color); },
    dress(root) {
      root.traverse(node => {
        if (!node.isMesh) return;
        node.material = Array.isArray(node.material)
          ? node.material.map(lightMaterial) : lightMaterial(node.material);
      });
    },
  };
}

// One batch for the soft follow-spots and one for the dark contact patches.
// The helpers live outside the skeleton so they never inherit a dancer's tilt.
export function createFloorLights(group, capacity) {
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const transform = new THREE.Object3D();
  const point = new THREE.Vector3();
  const tint = new THREE.Color();
  const shade = new THREE.Color(0x080618);
  const feet = new WeakMap();

  function batch(count, additive) {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { colour: { value: additive ? tint : shade } },
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `
        varying vec2 local;
        void main() {
          local = 2.0 * uv - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 local;
        uniform vec3 colour;
        void main() {
          float r2 = dot(local, local);
          float falloff = max(0.0, 1.0 - r2);
          gl_FragColor = vec4(colour, falloff * falloff * ${additive ? '0.24' : '0.8'});
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.InstancedMesh(plane, material, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = additive ? 1 : 2;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  }

  const spots = batch(capacity, true);
  const contacts = batch(capacity * 2, false);
  function patch(mesh, x, z, width, depth) {
    transform.position.set(x, .039, z);
    transform.scale.set(width, 1, depth);
    transform.updateMatrix();
    mesh.setMatrixAt(mesh.count++, transform.matrix);
  }
  function findFeet(model) {
    const anchors = [];
    model.traverse(bone => {
      if (bone.isBone && anchors.length < 2 && /(Left|Right)Foot$/.test(bone.name)) anchors.push(bone);
    });
    feet.set(model, anchors);
    return anchors;
  }
  return (performers, color) => {
    spots.count = contacts.count = 0;
    tint.set(color);
    for (const actor of performers) {
      const model = actor.children[0];
      if (!model) continue;
      const { x, z } = actor.position;
      patch(spots, x, z, 2.35, 2.1);
      const anchors = feet.get(model) ?? findFeet(model);
      if (!anchors.length) patch(contacts, x, z, .97, .53);
      for (const foot of anchors) {
        foot.getWorldPosition(point);
        const weight = 1 - THREE.MathUtils.smoothstep(point.y, .16, .62);
        if (weight > 0) patch(contacts, point.x, point.z, .48 * weight, .66 * weight);
      }
    }
    spots.instanceMatrix.needsUpdate = true;
    contacts.instanceMatrix.needsUpdate = true;
  };
}
