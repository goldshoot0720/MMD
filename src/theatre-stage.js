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

  // Footlights and paired, feathered fans of light on the wings.
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    for (const offset of [344, 545, 765]) {
      const x = 1024 + side * offset;
      for (const angle of [-.48, .14]) {
        ctx.save();
        ctx.translate(x, 1014);
        ctx.rotate(side * angle);
        const beam = ctx.createLinearGradient(0, 0, 0, -490);
        beam.addColorStop(0, '#b9bfff22');
        beam.addColorStop(.48, '#bebeff0a');
        beam.addColorStop(1, '#bebeff00');
        ctx.fillStyle = beam;
        for (const spread of [42, 61, 82, 110]) {
          ctx.beginPath();
          ctx.moveTo(-5, 0);
          ctx.lineTo(-spread, -490);
          ctx.lineTo(spread, -490);
          ctx.lineTo(5, 0);
          ctx.fill();
        }
        ctx.restore();
      }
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
  ctx.fillStyle = '#9581ad';
  ctx.fillRect(0, 0, 512, 512);
  glow(ctx, 256, 256, 267, 260, '#9e9bca');
  ctx.strokeStyle = '#ffe6ff60';
  ctx.beginPath();
  ctx.arc(256, 256, 241, 0, Math.PI * 2);
  ctx.stroke();
}

// Reuse the editor's floor and riser. The artwork is painted once. A chapter
// change only tints the materials, and a screenshot includes the entire set.
export function createTheatreStage(scene, floor, stage) {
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
  deck.map = paintedMap(512, 512, paintDeck);
  deck.map.anisotropy = 4;
  const editorFloor = floor.material;
  const editorDeck = stage.material;
  return {
    setActive(active) {
      backdrop.visible = active;
      floor.material = active ? surround : editorFloor;
      stage.material = active ? deck : editorDeck;
    },
    setTheme(theme) {
      backdrop.material.color.set(tint[theme] ?? tint.violet);
      surround.color.copy(backdrop.material.color);
      deck.color.set(0x434165).multiply(backdrop.material.color);
    },
  };
}
