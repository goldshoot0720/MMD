import * as THREE from 'three';

// The panorama repeats twice around the audience. The open cylinder is only
// visible from inside, so the camera can pull back through it on narrow screens.
const radius = 8.8;
const tint = { violet: 0xf4eeff, blue: 0x91eaff, rose: 0xffb2d3 };

function paintedMap(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function glow(ctx, x, y, width, height, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function paintSky(ctx) {
  // Seed the artwork so returning to a cue gives exactly the same sky.
  let seed = 429;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sky = ctx.createLinearGradient(0, 340, 0, 1024);
  sky.addColorStop(0, '#0d1029');
  sky.addColorStop(.46, '#22204e');
  sky.addColorStop(.72, '#51418c');
  sky.addColorStop(.89, '#da80ad');
  sky.addColorStop(1, '#ffb295');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 2048, 1024);
  glow(ctx, 1030, 963, 630, 260, '#ffd69ea3');

  ctx.fillStyle = '#fff6ff';
  for (let i = 0; i < 1240; i++) {
    const x = random() * 2048, y = random() * 930;
    const size = .4 + random() ** 5 * 1.9;
    ctx.globalAlpha = .22 + random() * .68;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    if (i % 31 === 0) {
      glow(ctx, x, y, 20, 20, '#c8daff96');
      ctx.fillRect(x - 5, y - .6, 10, 1.2);
      ctx.fillRect(x - .6, y - 7, 1.2, 14);
    }
  }
  ctx.globalAlpha = 1;

  // Threads of starlight high above the proscenium.
  for (const [start, y, dx, dy] of [[562, 605, 203, 72], [776, 590, 86, 30],
      [1180, 677, 160, 76], [1323, 739, 95, 44], [524, 753, 109, 62]]) {
    const streak = ctx.createLinearGradient(start, y, start + dx, y - dy);
    streak.addColorStop(0, '#fff8dc');
    streak.addColorStop(.18, '#cfceff72');
    streak.addColorStop(1, '#dfcaff00');
    ctx.fillStyle = streak;
    ctx.beginPath();
    ctx.moveTo(start, y - 1.05);
    ctx.lineTo(start + dx, y - dy);
    ctx.lineTo(start, y + 1.05);
    ctx.fill();
    glow(ctx, start, y, 19, 19, '#ffc6ff80');
    ctx.fillStyle = '#fff5de';
    ctx.fillRect(start - 1.6, y - 1.6, 3.2, 3.2);
  }

  // A low moon and fine orbital arcs behind the ensemble.
  const moon = ctx.createLinearGradient(0, 733, 0, 893);
  moon.addColorStop(0, '#fffadf');
  moon.addColorStop(1, '#ffbba1');
  glow(ctx, 1024, 830, 258, 244, '#ffbc9ac9');
  ctx.fillStyle = moon;
  ctx.strokeStyle = '#fff3ce73';
  for (const r of [75, 91, 99]) {
    ctx.beginPath();
    ctx.arc(1024, 830, r, 0, Math.PI * 2);
    if (r === 75) ctx.fill();
    else ctx.stroke();
  }

  for (let i = 0; i < 48; i++) {
    const theta = Math.PI * i / 24;
    const scale = i % 6 === 0 ? 2.6 : 1.1;
    ctx.save();
    ctx.translate(1024 + 112 * Math.cos(theta), 830 + 112 * Math.sin(theta));
    ctx.rotate(theta + Math.PI / 4);
    ctx.fillStyle = '#fff5dbba';
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);
    ctx.restore();
  }

  // Successive ridges echo the album illustration, leaving the centre low.
  for (const [depth, color] of ['#695088','#413865','#211e40','#13142d'].entries()) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 1024);
    for (let i = 0; i <= 64; i++) {
      const ridge = Math.sin(i * Math.PI / 16) ** 2;
      const height = 97 - 21 * depth + ridge * (85 - 17 * depth);
      const peak = i % 32 === 0 ? 0 : random() * 38;
      ctx.lineTo(i * 32, 1024 - height - peak);
    }
    ctx.lineTo(2048, 1024);
    ctx.fill();
  }

  // A few lights in the distant valley.
  for (let i = 0; i < 470; i++) {
    const x = random() * 2048, y = 984 + 16 * random() + 10 * Math.cos(x * Math.PI / 130);
    glow(ctx, x, y, 5, 4, '#ffbb9288');
    ctx.fillStyle = i % 2 ? '#ffd594' : '#dbc1ff';
    ctx.fillRect(x, y, 1.6 + random() * 1.6, 1.3);
  }

  // Footlights along the horizon.
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    for (const offset of [344, 545, 765]) {
      const x = 1024 + side * offset;
      glow(ctx, x, 1012, 98, 195, '#999bff66');
      glow(ctx, x, 1013, 58, 21, '#bbddff');
    }
  }
  for (let x = 8; x < 2048; x += 16) {
    glow(ctx, x, 1013, 11, 11, '#d7acff8c');
    ctx.fillStyle = '#f5ebff';
    ctx.fillRect(x - 2, 1012, 4, 2);
  }
}

function paintFloor(ctx) {
  ctx.fillStyle = '#100f23';
  ctx.fillRect(0, 0, 1024, 1024);
  glow(ctx, 512, 500, 510, 310, '#6551bc99');
  for (const x of [175, 297, 727, 849]) {
    glow(ctx, x, x === 175 || x === 849 ? 265 : 239, 66, 24, '#caadffbc');
    glow(ctx, x, 352, 43, 180, '#b497ff88');
  }
  for (const x of [195, 320, 704, 829]) {
    glow(ctx, x, 165, 62, 400, '#aba7ff63');
  }
  // Halo just outside the elliptical deck.
  ctx.beginPath();
  ctx.ellipse(512, 512, 262, 154, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#a895ff';
  ctx.lineWidth = 5;
  ctx.shadowColor = '#9e88ff';
  ctx.shadowBlur = 28;
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(512, 512, 285, 176, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function paintDeck(ctx) {
  ctx.fillStyle = '#8581a5';
  ctx.fillRect(0, 0, 1024, 1024);
  glow(ctx, 512, 512, 570, 470, '#c9c9ff');
  // Fine inlaid rings and paired rays around the outer lip, with an open
  // central area so the dancers and their contact shadows stay readable.
  ctx.translate(512, 512);
  for (const [r, stroke, weight] of [[506, '#f3eeff', 6], [478, '#d4c1ff', 2],
      [459, '#d4c1ff', 1.2], [411, '#e6cdff70', 2], [266, '#efe2ff50', 2]]) {
    ctx.lineWidth = weight;
    ctx.strokeStyle = stroke;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 144; i++) {
    ctx.rotate(Math.PI / 72);
    ctx.fillStyle = i % 6 ? '#efe7ffb8' : '#ffebcd';
    ctx.fillRect(-1.35, 461, 2.7, i % 6 ? 9 : 15);
    if (i % 12 === 0) {
      ctx.beginPath();
      ctx.moveTo(0, 453);
      ctx.lineTo(13, 431);
      ctx.lineTo(0, 389);
      ctx.lineTo(-13, 431);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d4c1ff42';
      ctx.fillRect(-1, 270, 2, 114);
    }
  }
}

// Cylinder side UVs repeat once around the rim. All LEDs are shaded in one pass.
function createMarquee() {
  return new THREE.ShaderMaterial({
    uniforms: { beat: { value: 0 }, tint: { value: new THREE.Color() } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float beat;
      uniform vec3 tint;
      void main() {
        float x = vUv.x * 180.0;
        float band = abs(vUv.y - 0.5);
        float lamp = (1.0 - smoothstep(0.13, 0.4, abs(fract(x) - 0.5)))
                   * (1.0 - smoothstep(0.02, 0.29, band));
        float chase = pow(0.5 + 0.5 * cos(0.314159 * floor(x) - beat * 0.785398), 3.0);
        float strip = smoothstep(0.31, 0.5, band);
        vec3 base = vec3(0.015, 0.013, 0.052) + tint * (0.02 + 0.2 * strip);
        gl_FragColor = vec4(base + tint * lamp * (0.24 + 0.72 * chase), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// The tapered beams are built in 3D space behind the cast, so they move
// naturally relative to the distant scenery when the camera orbits.
function createBeams() {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { tint: { value: new THREE.Color() } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vec3 beam = position;
          beam.x *= 0.07 + uv.y;
          vUv = vec2(beam.x, uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(beam, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 tint;
        void main() {
          float x = 2.0 * abs(vUv.x) / (0.07 + vUv.y);
          float beam = exp(-3.0 * x*x) * (1.0 - smoothstep(0.85, 1.0, x));
          float shine = 0.47 * pow(max(1.0 - vUv.y, 0.0), 1.8) + 0.87 * exp(-vUv.y * 26.0);
          gl_FragColor = vec4(tint, beam * shine);
          #include <colorspace_fragment>
        }`,
    }), 8);
  mesh.material.forceSinglePass = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const lamp = new THREE.Object3D();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function aim(beat) {
    const sweep = reduced.matches ? 0 : Math.sin(beat * Math.PI / 16);
    let index = 0;
    for (const side of [-1, 1]) {
      for (const far of [0, 1]) {
        lamp.position.set(side * (3.7 + far * 2.1), 0, -4.7 + far * .45);
        for (const fan of [-1, 1]) {
          lamp.rotation.z = side * (.14 + fan * (.31 + sweep * .11) + far * .06);
          lamp.scale.set(2.5 + fan * .37, 6.8, 1);
          lamp.updateMatrix();
          mesh.setMatrixAt(index++, lamp.matrix);
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, aim, reduced };
}

// Reuse the editor's floor and riser. The artwork is painted once. A chapter
// change only tints the materials, and a screenshot includes the entire set.
export function createTheatreStage(scene, floor, stage, keyLight, rimLight) {
  const beams = createBeams();
  beams.mesh.visible = false;
  scene.add(beams.mesh);
  const marquee = createMarquee();
  const sky = paintedMap(2048, 1024, paintSky);
  sky.wrapS = THREE.RepeatWrapping;
  sky.repeat.x = 2;
  sky.offset.x = .5;
  const height = radius * Math.PI / 2;
  const backdrop = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 128, 1, true),
    new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, toneMapped: false }),
  );
  backdrop.position.y = height / 2 + floor.position.y;
  backdrop.visible = false;
  scene.add(backdrop);

  const map = paintedMap(1024, 1024, paintFloor);
  map.center.set(.5, .5);
  map.repeat.setScalar(floor.geometry.parameters.width / (2 * radius));
  map.anisotropy = 4;
  const surround = new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false });
  const deck = stage.material.clone();
  deck.map = paintedMap(1024, 1024, paintDeck);
  deck.metalness = .23;
  deck.roughness = .48;
  deck.map.anisotropy = 4;
  const litDeck = [marquee, deck, deck];
  const { radius: radiusBefore, normalBias, intensity } = keyLight.shadow;
  const editorRim = rimLight.color.clone();
  let lastBeat = -1;
  const editorFloor = floor.material;
  const editorDeck = stage.material;
  return {
    setActive(active) {
      beams.mesh.visible = backdrop.visible = active;
      // Keep the editor's original lights and shadow settings on return.
      keyLight.shadow.radius = active ? 4 : radiusBefore;
      keyLight.shadow.normalBias = active ? .012 : normalBias;
      keyLight.shadow.intensity = active ? .64 : intensity;
      if (!active) rimLight.color.copy(editorRim);
      floor.material = active ? surround : editorFloor;
      stage.material = active ? litDeck : editorDeck;
    },
    setTheme(theme) {
      backdrop.material.color.set(tint[theme] ?? tint.violet);
      surround.color.copy(backdrop.material.color);
      deck.color.set(0x635e8d).multiply(backdrop.material.color);
      const accent = theme === 'blue' ? 0x77daff : theme === 'rose' ? 0xff9dcc : 0xb69bff;
      rimLight.color.set(accent);
      beams.mesh.material.uniforms.tint.value.set(accent);
      marquee.uniforms.tint.value.set(accent);
    },
    update(time, bpm) {
      const beat = beams.reduced.matches ? 0 : time * bpm / 60;
      if (beat === lastBeat) return;
      lastBeat = beat;
      marquee.uniforms.beat.value = beat;
      beams.aim(beat);
    },
  };
}
