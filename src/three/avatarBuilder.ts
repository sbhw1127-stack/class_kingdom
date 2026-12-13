import * as THREE from 'three';
import type {
  AvatarAccessory,
  AvatarCrownStyle,
  AvatarEyeShape,
  AvatarEyeSize,
  AvatarGender,
  AvatarHairStyle,
  AvatarMouthShape,
  AvatarNoseShape,
  AvatarOutfitStyle,
  AvatarProfile,
} from '../types/kingdom';

export interface BuiltAvatarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  dispose: () => void;
}

function darkenHex(hex: string, factor = 0.78): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function lightenHex(hex: string, amount = 0.25): string {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color('#ffffff'), amount);
  return `#${c.getHexString()}`;
}

/**
 * Generates a soft radial contact shadow CanvasTexture for grounding characters on the island turf.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  grad.addColorStop(0, 'rgba(54, 72, 38, 0.42)');
  grad.addColorStop(0.55, 'rgba(54, 72, 38, 0.16)');
  grad.addColorStop(1, 'rgba(54, 72, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a subtle Animal Crossing grass triangle-tuft procedural texture for the miniature island base.
 */
function createMeadowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8AD171';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Animal Crossing style grass triangles
  ctx.fillStyle = '#79C462';
  const step = 44;
  for (let row = 0; row < 14; row += 1) {
    for (let col = 0; col < 14; col += 1) {
      const x = col * step + (row % 2 === 0 ? 0 : step / 2);
      const y = row * step;
      ctx.beginPath();
      ctx.moveTo(x, y + 16);
      ctx.lineTo(x + 12, y);
      ctx.lineTo(x + 24, y + 16);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Soft sunlit center patch
  const glow = ctx.createRadialGradient(256, 256, 20, 256, 256, 240);
  glow.addColorStop(0, 'rgba(255, 252, 224, 0.18)');
  glow.addColorStop(1, 'rgba(70, 128, 56, 0.14)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds the cute miniature Animal Crossing island turf pedestal (top surface sits at y = 0).
 */
export function buildIslandPedestal(maxAnisotropy: number): { group: THREE.Group; dispose: () => void } {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const meadowTex = createMeadowTexture(maxAnisotropy);
  textures.push(meadowTex);

  // Lush top grass disk (top sits flush at y = 0)
  const grassTopGeo = new THREE.CylinderGeometry(1.22, 1.28, 0.18, 40);
  const grassTopMat = new THREE.MeshStandardMaterial({
    map: meadowTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const grassTop = new THREE.Mesh(grassTopGeo, grassTopMat);
  grassTop.position.y = -0.09;
  grassTop.receiveShadow = true;
  group.add(grassTop);
  geometries.push(grassTopGeo);
  materials.push(grassTopMat);

  // Soft bevel ring around grass lip
  const grassRimGeo = new THREE.TorusGeometry(1.21, 0.075, 12, 40);
  const grassRimMat = new THREE.MeshStandardMaterial({
    color: '#76BF5D',
    roughness: 0.86,
  });
  const grassRim = new THREE.Mesh(grassRimGeo, grassRimMat);
  grassRim.rotation.x = Math.PI / 2;
  grassRim.position.y = -0.06;
  grassRim.receiveShadow = true;
  group.add(grassRim);
  geometries.push(grassRimGeo);
  materials.push(grassRimMat);

  // Warm clay island earth underneath
  const dirtGeo = new THREE.CylinderGeometry(1.22, 0.96, 0.28, 36);
  const dirtMat = new THREE.MeshStandardMaterial({
    color: '#C79463',
    roughness: 0.92,
  });
  const dirt = new THREE.Mesh(dirtGeo, dirtMat);
  dirt.position.y = -0.3;
  group.add(dirt);
  geometries.push(dirtGeo);
  materials.push(dirtMat);

  // Soft contact shadow directly on the turf
  const shadowTex = createContactShadowTexture();
  textures.push(shadowTex);
  const shadowGeo = new THREE.PlaneGeometry(1.25, 1.25);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.006;
  group.add(shadowPlane);
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  // Cute island daisies around the perimeter
  const petalGeo = new THREE.SphereGeometry(0.045, 10, 8);
  const centerGeo = new THREE.SphereGeometry(0.036, 10, 8);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.015, 0.1, 8);
  const stemMat = new THREE.MeshStandardMaterial({ color: '#4E9C4A', roughness: 0.8 });
  const centerMat = new THREE.MeshStandardMaterial({ color: '#FFD24C', roughness: 0.55 });
  const flowerColors = ['#FFFFFF', '#FFB8C8', '#FFE47A', '#B8E5FF', '#FFFFFF', '#FFD1E0'];
  geometries.push(petalGeo, centerGeo, stemGeo);
  materials.push(stemMat, centerMat);

  const flowerCoords: Array<[number, number, number]> = [
    [-0.86, 0, 0.42],
    [-0.72, 0, -0.58],
    [0.84, 0, 0.36],
    [0.74, 0, -0.55],
    [0.24, 0, -0.92],
    [-0.3, 0, -0.88],
  ];

  flowerCoords.forEach(([fx, , fz], i) => {
    const flower = new THREE.Group();
    flower.position.set(fx, 0, fz);

    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.05;
    flower.add(stem);

    const pMat = new THREE.MeshStandardMaterial({
      color: flowerColors[i % flowerColors.length],
      roughness: 0.65,
    });
    materials.push(pMat);

    for (let p = 0; p < 5; p += 1) {
      const angle = (p / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, pMat);
      petal.scale.set(1, 0.45, 1);
      petal.position.set(Math.cos(angle) * 0.052, 0.105, Math.sin(angle) * 0.052);
      flower.add(petal);
    }
    const center = new THREE.Mesh(centerGeo, centerMat);
    center.scale.set(1, 0.6, 1);
    center.position.y = 0.115;
    flower.add(center);

    group.add(flower);
  });

  // Two cozy smooth stepping pebbles in front
  const pebbleGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.03, 14);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: '#DDD3BE', roughness: 0.85 });
  geometries.push(pebbleGeo);
  materials.push(pebbleMat);

  const p1 = new THREE.Mesh(pebbleGeo, pebbleMat);
  p1.position.set(-0.46, 0.012, 0.78);
  p1.scale.set(1.1, 1, 0.78);
  group.add(p1);

  const p2 = new THREE.Mesh(pebbleGeo, pebbleMat);
  p2.position.set(0.48, 0.012, 0.74);
  p2.scale.set(0.85, 1, 0.72);
  group.add(p2);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Draws crisp Animal Crossing-style eyes, blush, eyelashes/brows, and optional mouth onto a high-DPI canvas texture.
 */
function createFaceCanvasTexture(
  opts: {
    species: 'human' | 'duck';
    gender: AvatarGender;
    eyeSize: AvatarEyeSize;
    eyeShape: AvatarEyeShape;
    mouthShape: AvatarMouthShape;
  },
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const scale = opts.eyeSize === 'small' ? 0.76 : opts.eyeSize === 'large' ? 1.24 : 1.0;
  const eyeY = opts.species === 'human' ? 245 : 225;
  const eyeOffsetX = opts.species === 'human' ? 92 : 98;

  // Soft rosy Animal Crossing cheeks
  const blushY = opts.species === 'human' ? 305 : 275;
  const blushOffsetX = opts.species === 'human' ? 128 : 138;
  [-1, 1].forEach((side) => {
    const bx = 256 + side * blushOffsetX;
    const blushGrad = ctx.createRadialGradient(bx, blushY, 6, bx, blushY, 44);
    blushGrad.addColorStop(0, opts.mouthShape === 'shy' ? 'rgba(255, 118, 134, 0.65)' : 'rgba(255, 134, 146, 0.48)');
    blushGrad.addColorStop(1, 'rgba(255, 134, 146, 0)');
    ctx.fillStyle = blushGrad;
    ctx.beginPath();
    ctx.ellipse(bx, blushY, 44, 28, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Draw Left & Right Eyes
  [-1, 1].forEach((side) => {
    const cx = 256 + side * eyeOffsetX;
    const cy = eyeY;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Subtle eyebrows for male/neutral
    if (opts.gender === 'male') {
      ctx.strokeStyle = '#3B2A20';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-22, -46);
      ctx.quadraticCurveTo(0, -52, 22, -45);
      ctx.stroke();
    } else if (opts.gender === 'neutral') {
      ctx.strokeStyle = 'rgba(59, 42, 32, 0.55)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, -46);
      ctx.quadraticCurveTo(0, -50, 16, -46);
      ctx.stroke();
    }

    const isRightWink = opts.eyeShape === 'wink' && side === 1;

    if (opts.eyeShape === 'happy' || isRightWink) {
      // Joyful curved arch eye (^ ^)
      ctx.strokeStyle = '#2B211B';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 10, 26, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      if (opts.gender === 'female') {
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(side * 22, -4);
        ctx.lineTo(side * 33, -13);
        ctx.stroke();
      }
    } else if (opts.eyeShape === 'sleepy') {
      // Cozy droopy half-moon eye
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(0, 4, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B211B';
      ctx.beginPath();
      ctx.ellipse(0, 7, 17, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-6, 2, 5, 0, Math.PI * 2);
      ctx.fill();
      // Sleepy upper eyelid line
      ctx.strokeStyle = '#2B211B';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-29, -4);
      ctx.quadraticCurveTo(0, -10, 29, -4);
      ctx.stroke();
    } else {
      // Base white sclera for sparkle/starry/cat or classic glossy black oval for round
      if (opts.eyeShape === 'sparkle' || opts.eyeShape === 'starry' || opts.eyeShape === 'cat') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(0, 0, 27, 32, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#241B16';
        ctx.beginPath();
        ctx.ellipse(0, 2, 21, 26, 0, 0, Math.PI * 2);
        ctx.fill();

        // Warm iris gradient at bottom
        ctx.fillStyle = opts.eyeShape === 'starry' ? '#527EC9' : '#6A4632';
        ctx.beginPath();
        ctx.ellipse(0, 12, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Classic Animal Crossing glossy bean eye
        ctx.fillStyle = '#241B16';
        ctx.beginPath();
        ctx.ellipse(0, 2, 22, 27, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Highlights
      ctx.fillStyle = '#FFFFFF';
      if (opts.eyeShape === 'starry') {
        // 4-point star sparkle
        ctx.beginPath();
        const sx = -5;
        const sy = -7;
        for (let k = 0; k < 8; k += 1) {
          const r = k % 2 === 0 ? 11 : 4.5;
          const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
          const px = sx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(8, 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (opts.eyeShape === 'sparkle') {
        ctx.beginPath();
        ctx.arc(-7, -9, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(8, 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(-6, -8, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cat-eye outer wing
      if (opts.eyeShape === 'cat') {
        ctx.strokeStyle = '#241B16';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(side * 16, -18);
        ctx.lineTo(side * 33, -28);
        ctx.stroke();
      }

      // Cute eyelashes for female gender
      if (opts.gender === 'female') {
        ctx.strokeStyle = '#241B16';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(side * 18, -16);
        ctx.lineTo(side * 31, -24);
        ctx.moveTo(side * 22, -4);
        ctx.lineTo(side * 34, -8);
        ctx.stroke();
      }
    }

    ctx.restore();
  });

  // Draw Human Mouth directly on facial texture (Ducks use sculpted 3D beak + mouth!)
  if (opts.species === 'human') {
    const mx = 256;
    const my = 354;
    ctx.save();
    ctx.translate(mx, my);
    ctx.strokeStyle = '#5A3229';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (opts.mouthShape === 'smile' || opts.mouthShape === 'gentle') {
      ctx.beginPath();
      ctx.arc(0, -10, opts.mouthShape === 'gentle' ? 18 : 26, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    } else if (opts.mouthShape === 'cat_w') {
      ctx.beginPath();
      ctx.moveTo(-26, -2);
      ctx.quadraticCurveTo(-13, 14, 0, 0);
      ctx.quadraticCurveTo(13, 14, 26, -2);
      ctx.stroke();
    } else if (opts.mouthShape === 'open_happy' || opts.mouthShape === 'grin') {
      ctx.fillStyle = '#E86E78';
      ctx.beginPath();
      ctx.arc(0, -4, 25, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (opts.mouthShape === 'grin') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-18, -4, 36, 9);
      }
    } else if (opts.mouthShape === 'o_cute') {
      ctx.fillStyle = '#E86E78';
      ctx.beginPath();
      ctx.ellipse(0, 2, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, -10, 24, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Creates a cozy Animal Crossing knitted sweater/shirt pattern texture.
 */
function createOutfitTexture(
  outfitStyle: AvatarOutfitStyle,
  outfitColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = outfitColor;
  ctx.fillRect(0, 0, 256, 256);

  if (outfitStyle === 'nook_sweater') {
    // Cozy cream stripes + leaf icon motif
    ctx.fillStyle = '#FFF9EA';
    ctx.fillRect(0, 64, 256, 24);
    ctx.fillRect(0, 168, 256, 22);
    ctx.fillStyle = '#62B878';
    ctx.beginPath();
    ctx.ellipse(128, 126, 24, 15, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfitStyle === 'sailor_shirt') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = outfitColor;
    for (let y = 24; y < 256; y += 36) {
      ctx.fillRect(0, y, 256, 14);
    }
  } else if (outfitStyle === 'royal_robe' || outfitStyle === 'queen_gown' || outfitStyle === 'imperial_cape') {
    // Subtle golden royal border trim at hem
    ctx.fillStyle = '#F2C14E';
    ctx.fillRect(0, 214, 256, 18);
    ctx.fillStyle = '#FFF8E3';
    ctx.fillRect(0, 232, 256, 24);
  } else if (outfitStyle === 'prince_tunic' || outfitStyle === 'knight_cloak') {
    // Crisp gold center trim
    ctx.fillStyle = '#F2C14E';
    ctx.fillRect(118, 0, 20, 256);
  } else if (outfitStyle === 'overall_denim') {
    ctx.fillStyle = '#FFFDF6';
    ctx.fillRect(0, 0, 256, 110);
    ctx.fillStyle = outfitColor;
    ctx.fillRect(0, 110, 256, 146);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Adds a sculpted 3D crown onto the Teacher Human's head.
 */
function addCrownMeshes(
  parent: THREE.Group,
  crownStyle: AvatarCrownStyle,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
) {
  if (crownStyle === 'none') return;

  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.56, 0.02);

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F5C13D',
    metalness: 0.9,
    roughness: 0.2,
  });
  const rubyMat = new THREE.MeshPhysicalMaterial({
    color: '#E63956',
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  const sapphireMat = new THREE.MeshPhysicalMaterial({
    color: '#3CA4DF',
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    color: '#B82B3F',
    roughness: 0.88,
  });
  materials.push(goldMat, rubyMat, sapphireMat, velvetMat);

  if (crownStyle === 'classic_gold') {
    const bandGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.11, 24);
    const band = new THREE.Mesh(bandGeo, goldMat);
    band.position.y = 0.05;
    band.castShadow = true;
    crownGroup.add(band);
    geometries.push(bandGeo);

    const cushionGeo = new THREE.SphereGeometry(0.19, 16, 12);
    const cushion = new THREE.Mesh(cushionGeo, velvetMat);
    cushion.scale.set(1, 0.55, 1);
    cushion.position.y = 0.1;
    crownGroup.add(cushion);
    geometries.push(cushionGeo);

    const spikeGeo = new THREE.ConeGeometry(0.055, 0.14, 10);
    const pearlGeo = new THREE.SphereGeometry(0.028, 10, 8);
    const gemGeo = new THREE.OctahedronGeometry(0.036, 0);
    geometries.push(spikeGeo, pearlGeo, gemGeo);

    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, goldMat);
      spike.position.set(Math.cos(a) * 0.21, 0.15, Math.sin(a) * 0.21);
      spike.castShadow = true;
      crownGroup.add(spike);

      const pearl = new THREE.Mesh(pearlGeo, goldMat);
      pearl.position.set(Math.cos(a) * 0.21, 0.22, Math.sin(a) * 0.21);
      crownGroup.add(pearl);

      const gem = new THREE.Mesh(gemGeo, i % 2 === 0 ? rubyMat : sapphireMat);
      gem.position.set(Math.cos(a) * 0.235, 0.055, Math.sin(a) * 0.235);
      crownGroup.add(gem);
    }
  } else if (crownStyle === 'mini_tiara') {
    const arcGeo = new THREE.TorusGeometry(0.22, 0.025, 10, 28, Math.PI);
    const arc = new THREE.Mesh(arcGeo, goldMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = Math.PI;
    arc.position.set(0, 0.04, 0.05);
    crownGroup.add(arc);
    geometries.push(arcGeo);

    const peakGeo = new THREE.ConeGeometry(0.06, 0.16, 8);
    const peak = new THREE.Mesh(peakGeo, goldMat);
    peak.position.set(0, 0.11, 0.24);
    peak.rotation.x = 0.18;
    crownGroup.add(peak);
    geometries.push(peakGeo);

    const centerGemGeo = new THREE.OctahedronGeometry(0.05, 0);
    const centerGem = new THREE.Mesh(centerGemGeo, rubyMat);
    centerGem.position.set(0, 0.11, 0.27);
    crownGroup.add(centerGem);
    geometries.push(centerGemGeo);

    const sidePearlGeo = new THREE.SphereGeometry(0.03, 10, 8);
    geometries.push(sidePearlGeo);
    [-1, 1].forEach((side) => {
      const sp = new THREE.Mesh(sidePearlGeo, sapphireMat);
      sp.position.set(side * 0.11, 0.09, 0.21);
      crownGroup.add(sp);
    });
  } else if (crownStyle === 'imperial_orb') {
    const bandGeo = new THREE.CylinderGeometry(0.26, 0.23, 0.12, 24);
    const band = new THREE.Mesh(bandGeo, goldMat);
    band.position.y = 0.05;
    crownGroup.add(band);
    geometries.push(bandGeo);

    const domeGeo = new THREE.SphereGeometry(0.22, 20, 14);
    const dome = new THREE.Mesh(domeGeo, velvetMat);
    dome.scale.set(1, 0.85, 1);
    dome.position.y = 0.14;
    crownGroup.add(dome);
    geometries.push(domeGeo);

    const archGeo = new THREE.TorusGeometry(0.23, 0.022, 10, 28, Math.PI);
    geometries.push(archGeo);
    const arch1 = new THREE.Mesh(archGeo, goldMat);
    arch1.position.y = 0.12;
    crownGroup.add(arch1);

    const arch2 = new THREE.Mesh(archGeo, goldMat);
    arch2.position.y = 0.12;
    arch2.rotation.y = Math.PI / 2;
    crownGroup.add(arch2);

    const orbGeo = new THREE.SphereGeometry(0.06, 14, 12);
    const orb = new THREE.Mesh(orbGeo, goldMat);
    orb.position.y = 0.37;
    crownGroup.add(orb);
    geometries.push(orbGeo);
  } else if (crownStyle === 'flower_crown') {
    const vineGeo = new THREE.TorusGeometry(0.27, 0.032, 10, 28);
    const vineMat = new THREE.MeshStandardMaterial({ color: '#4EA65B', roughness: 0.8 });
    const vine = new THREE.Mesh(vineGeo, vineMat);
    vine.rotation.x = Math.PI / 2;
    vine.position.y = 0.02;
    crownGroup.add(vine);
    geometries.push(vineGeo);
    materials.push(vineMat);

    const blossomGeo = new THREE.SphereGeometry(0.052, 10, 8);
    const dotGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const dotMat = new THREE.MeshStandardMaterial({ color: '#FFD447', roughness: 0.5 });
    geometries.push(blossomGeo, dotGeo);
    materials.push(dotMat);

    const palette = ['#FFFFFF', '#FFB4C6', '#FFE588', '#BCE8FF'];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const bMat = new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.65 });
      materials.push(bMat);
      const b = new THREE.Mesh(blossomGeo, bMat);
      b.scale.set(1, 0.55, 1);
      b.position.set(Math.cos(a) * 0.27, 0.05, Math.sin(a) * 0.27);
      crownGroup.add(b);
      const d = new THREE.Mesh(dotGeo, dotMat);
      d.position.set(Math.cos(a) * 0.27, 0.075, Math.sin(a) * 0.27);
      crownGroup.add(d);
    }
  } else if (crownStyle === 'star_diadem') {
    const bandGeo = new THREE.TorusGeometry(0.24, 0.028, 10, 28);
    const band = new THREE.Mesh(bandGeo, goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.04;
    crownGroup.add(band);
    geometries.push(bandGeo);

    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 0.11 : 0.05;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    starGeo.center();
    const star = new THREE.Mesh(starGeo, goldMat);
    star.position.set(0, 0.16, 0.22);
    star.castShadow = true;
    crownGroup.add(star);
    geometries.push(starGeo);

    const miniGemGeo = new THREE.OctahedronGeometry(0.035, 0);
    geometries.push(miniGemGeo);
    [-1, 1].forEach((side) => {
      const g = new THREE.Mesh(miniGemGeo, sapphireMat);
      g.position.set(side * 0.15, 0.1, 0.19);
      crownGroup.add(g);
    });
  }

  parent.add(crownGroup);
}

/**
 * Adds adorable Animal Crossing accessories onto either Human or Duck characters.
 */
function addAccessoryMeshes(
  headGroup: THREE.Group,
  bodyGroup: THREE.Group,
  accessory: AvatarAccessory,
  species: 'human' | 'duck',
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
) {
  if (accessory === 'none') return;

  const headRadius = species === 'human' ? 0.52 : 0.5;
  const eyeY = species === 'human' ? 0.02 : 0.08;
  const eyeZ = headRadius + 0.02;

  if (accessory === 'round_glasses' || accessory === 'star_shades') {
    const glasses = new THREE.Group();
    glasses.position.set(0, eyeY, eyeZ);

    const frameMat = new THREE.MeshStandardMaterial({
      color: accessory === 'star_shades' ? '#FF7B89' : '#4C3629',
      metalness: 0.35,
      roughness: 0.35,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: accessory === 'star_shades' ? '#FFE066' : '#EBF7FF',
      transparent: true,
      opacity: accessory === 'star_shades' ? 0.72 : 0.34,
      roughness: 0.08,
      metalness: 0.1,
    });
    materials.push(frameMat, lensMat);

    const ringGeo = new THREE.TorusGeometry(0.115, 0.018, 10, 24);
    const lensGeo = new THREE.CircleGeometry(0.108, 20);
    const bridgeGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8);
    geometries.push(ringGeo, lensGeo, bridgeGeo);

    [-1, 1].forEach((side) => {
      const ring = new THREE.Mesh(ringGeo, frameMat);
      ring.position.set(side * 0.165, 0, 0);
      glasses.add(ring);
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(side * 0.165, 0, -0.002);
      glasses.add(lens);
    });

    const bridge = new THREE.Mesh(bridgeGeo, frameMat);
    bridge.rotation.z = Math.PI / 2;
    glasses.add(bridge);
    headGroup.add(glasses);
  } else if (accessory === 'monocle') {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F2C14E', metalness: 0.9, roughness: 0.2 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#DDF2FF',
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
    });
    const ringGeo = new THREE.TorusGeometry(0.11, 0.016, 10, 24);
    const lensGeo = new THREE.CircleGeometry(0.1, 20);
    geometries.push(ringGeo, lensGeo);
    materials.push(goldMat, lensMat);

    const monocle = new THREE.Group();
    monocle.position.set(0.165, eyeY, eyeZ);
    monocle.add(new THREE.Mesh(ringGeo, goldMat));
    monocle.add(new THREE.Mesh(lensGeo, lensMat));
    headGroup.add(monocle);
  } else if (accessory === 'leaf_hat') {
    // Iconic Animal Crossing fresh leaf perched on head!
    const leafGroup = new THREE.Group();
    leafGroup.position.set(0.04, headRadius - 0.01, 0.02);
    leafGroup.rotation.set(0.12, 0.2, -0.18);

    const leafMat = new THREE.MeshStandardMaterial({ color: '#56B864', roughness: 0.65 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#3E8A49', roughness: 0.75 });
    materials.push(leafMat, stemMat);

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -0.22);
    leafShape.bezierCurveTo(0.24, -0.15, 0.26, 0.14, 0, 0.28);
    leafShape.bezierCurveTo(-0.26, 0.14, -0.24, -0.15, 0, -0.22);

    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    leafGeo.center();
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.rotation.x = -Math.PI / 2;
    leaf.castShadow = true;
    leafGroup.add(leaf);

    const stemGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.14, 8);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(0, 0.04, -0.22);
    stem.rotation.x = -0.5;
    leafGroup.add(stem);

    geometries.push(leafGeo, stemGeo);
    headGroup.add(leafGroup);
  } else if (accessory === 'beret') {
    const beretGroup = new THREE.Group();
    beretGroup.position.set(-0.08, headRadius - 0.04, -0.02);
    beretGroup.rotation.z = 0.24;

    const beretMat = new THREE.MeshStandardMaterial({ color: '#DF6E79', roughness: 0.85 });
    const capGeo = new THREE.SphereGeometry(0.36, 24, 16);
    const cap = new THREE.Mesh(capGeo, beretMat);
    cap.scale.set(1.1, 0.42, 1.05);
    cap.castShadow = true;
    beretGroup.add(cap);

    const nibGeo = new THREE.CylinderGeometry(0.02, 0.024, 0.09, 8);
    const nib = new THREE.Mesh(nibGeo, beretMat);
    nib.position.y = 0.16;
    beretGroup.add(nib);

    geometries.push(capGeo, nibGeo);
    materials.push(beretMat);
    headGroup.add(beretGroup);
  } else if (accessory === 'ribbon_bow') {
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0.24, headRadius - 0.06, 0.12);
    bowGroup.rotation.set(0.1, 0.25, -0.35);

    const bowMat = new THREE.MeshStandardMaterial({ color: '#FF7C98', roughness: 0.55 });
    const wingGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const knotGeo = new THREE.SphereGeometry(0.055, 10, 8);
    geometries.push(wingGeo, knotGeo);
    materials.push(bowMat);

    [-1, 1].forEach((side) => {
      const w = new THREE.Mesh(wingGeo, bowMat);
      w.scale.set(1.25, 0.78, 0.55);
      w.position.x = side * 0.1;
      w.rotation.z = side * 0.22;
      bowGroup.add(w);
    });
    bowGroup.add(new THREE.Mesh(knotGeo, bowMat));
    headGroup.add(bowGroup);
  } else if (accessory === 'flower_pin') {
    const pin = new THREE.Group();
    pin.position.set(-0.34, headRadius - 0.14, 0.24);
    pin.rotation.set(0.2, -0.45, 0.35);

    const petalGeo = new THREE.SphereGeometry(0.065, 10, 8);
    const centerGeo = new THREE.SphereGeometry(0.045, 10, 8);
    const petalMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.6 });
    const centerMat = new THREE.MeshStandardMaterial({ color: '#FFD447', roughness: 0.5 });
    geometries.push(petalGeo, centerGeo);
    materials.push(petalMat, centerMat);

    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.scale.set(1, 1, 0.45);
      p.position.set(Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0);
      pin.add(p);
    }
    const c = new THREE.Mesh(centerGeo, centerMat);
    c.position.z = 0.025;
    pin.add(c);
    headGroup.add(pin);
  } else if (accessory === 'scarf') {
    const scarfMat = new THREE.MeshStandardMaterial({ color: '#E85D68', roughness: 0.88 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#FFF6DE', roughness: 0.88 });
    const collarGeo = new THREE.TorusGeometry(0.27, 0.075, 12, 24);
    const tailGeo = new THREE.BoxGeometry(0.13, 0.28, 0.06);
    geometries.push(collarGeo, tailGeo);
    materials.push(scarfMat, stripeMat);

    const collar = new THREE.Mesh(collarGeo, scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.84, 0.01);
    bodyGroup.add(collar);

    const tail = new THREE.Mesh(tailGeo, stripeMat);
    tail.position.set(0.14, 0.69, 0.25);
    tail.rotation.z = -0.18;
    bodyGroup.add(tail);
  } else if (accessory === 'backpack') {
    const packMat = new THREE.MeshStandardMaterial({ color: '#B87643', roughness: 0.8 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: '#F2C14E', metalness: 0.85, roughness: 0.25 });
    const bagGeo = new THREE.BoxGeometry(0.36, 0.34, 0.18);
    const flapGeo = new THREE.BoxGeometry(0.37, 0.12, 0.19);
    const buckleGeo = new THREE.BoxGeometry(0.07, 0.06, 0.04);
    geometries.push(bagGeo, flapGeo, buckleGeo);
    materials.push(packMat, buckleMat);

    const pack = new THREE.Group();
    pack.position.set(0, 0.56, -0.32);
    const bag = new THREE.Mesh(bagGeo, packMat);
    bag.castShadow = true;
    pack.add(bag);
    const flap = new THREE.Mesh(flapGeo, packMat);
    flap.position.y = 0.12;
    pack.add(flap);
    const buckle = new THREE.Mesh(buckleGeo, buckleMat);
    buckle.position.set(0, 0.05, -0.09);
    pack.add(buckle);
    bodyGroup.add(pack);
  }
}

/**
 * Builds the Teacher's cute Nintendo Animal Crossing-style Human Royal Villager.
 */
function buildHumanAvatar(config: AvatarProfile, maxAnisotropy: number): BuiltAvatarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.baseColor,
    roughness: 0.65,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.72,
    metalness: 0.04,
  });
  const outfitTex = createOutfitTexture(config.outfitStyle, config.outfitColor, maxAnisotropy);
  textures.push(outfitTex);
  const outfitMat = new THREE.MeshStandardMaterial({
    map: outfitTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  const trimGoldMat = new THREE.MeshStandardMaterial({
    color: '#F2C14E',
    metalness: 0.88,
    roughness: 0.22,
  });
  const ermineMat = new THREE.MeshStandardMaterial({
    color: '#FFFDF7',
    roughness: 0.92,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#5B3A29',
    roughness: 0.6,
  });
  materials.push(skinMat, hairMat, outfitMat, trimGoldMat, ermineMat, bootMat);

  // ---- Legs & Royal Boots (bottom sits cleanly at y = 0) ----
  const shoeGeo = new THREE.CapsuleGeometry(0.095, 0.08, 8, 12);
  const legGeo = new THREE.CylinderGeometry(0.075, 0.08, 0.26, 12);
  geometries.push(shoeGeo, legGeo);

  [-1, 1].forEach((side) => {
    const leg = new THREE.Mesh(legGeo, skinMat);
    leg.position.set(side * 0.14, 0.21, 0);
    leg.castShadow = true;
    bodyGroup.add(leg);

    const shoe = new THREE.Mesh(shoeGeo, bootMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(side * 0.14, 0.095, 0.035);
    shoe.castShadow = true;
    bodyGroup.add(shoe);
  });

  // ---- Torso & Royal Outfit ----
  const isGown = config.outfitStyle === 'queen_gown' || config.outfitStyle === 'royal_robe';
  const torsoGeo = isGown
    ? new THREE.CylinderGeometry(0.24, 0.42, 0.64, 24)
    : new THREE.CylinderGeometry(0.24, 0.32, 0.56, 22);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.position.y = isGown ? 0.54 : 0.58;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);
  geometries.push(torsoGeo);

  // White fur royal collar / golden sash details
  if (config.outfitStyle === 'royal_robe' || config.outfitStyle === 'imperial_cape') {
    const collarGeo = new THREE.TorusGeometry(0.24, 0.068, 12, 24);
    const collar = new THREE.Mesh(collarGeo, ermineMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.84;
    bodyGroup.add(collar);
    geometries.push(collarGeo);

    // Billowing Royal Cape behind
    const capeGeo = new THREE.CylinderGeometry(0.22, 0.45, 0.68, 20, 1, true, Math.PI * 0.62, Math.PI * 0.76);
    const capeMat = new THREE.MeshStandardMaterial({
      color: darkenHex(config.outfitColor, 0.82),
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    const cape = new THREE.Mesh(capeGeo, capeMat);
    cape.position.set(0, 0.52, -0.06);
    cape.castShadow = true;
    bodyGroup.add(cape);
    geometries.push(capeGeo);
    materials.push(capeMat);

    // Golden jewel clasp in front
    const claspGeo = new THREE.OctahedronGeometry(0.055, 0);
    const clasp = new THREE.Mesh(claspGeo, trimGoldMat);
    clasp.position.set(0, 0.79, 0.25);
    bodyGroup.add(clasp);
    geometries.push(claspGeo);
  } else if (config.outfitStyle === 'prince_tunic' || config.outfitStyle === 'knight_cloak') {
    // Golden shoulder epaulets + belt
    const epGeo = new THREE.SphereGeometry(0.095, 12, 10);
    const beltGeo = new THREE.TorusGeometry(0.285, 0.032, 10, 24);
    geometries.push(epGeo, beltGeo);

    [-1, 1].forEach((side) => {
      const ep = new THREE.Mesh(epGeo, trimGoldMat);
      ep.scale.set(1.2, 0.55, 1);
      ep.position.set(side * 0.27, 0.82, 0);
      bodyGroup.add(ep);
    });
    const belt = new THREE.Mesh(beltGeo, trimGoldMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.48;
    bodyGroup.add(belt);
  } else if (config.outfitStyle === 'queen_gown') {
    const bowGeo = new THREE.SphereGeometry(0.08, 10, 8);
    const pearlGeo = new THREE.SphereGeometry(0.03, 8, 8);
    geometries.push(bowGeo, pearlGeo);

    [-1, 1].forEach((side) => {
      const b = new THREE.Mesh(bowGeo, trimGoldMat);
      b.scale.set(1.2, 0.65, 0.5);
      b.position.set(side * 0.08, 0.58, 0.31);
      bodyGroup.add(b);
    });
    for (let i = 0; i < 7; i += 1) {
      const a = -0.7 + (i / 6) * 1.4;
      const p = new THREE.Mesh(pearlGeo, ermineMat);
      p.position.set(Math.sin(a) * 0.23, 0.83, Math.cos(a) * 0.23);
      bodyGroup.add(p);
    }
  }

  // ---- Cute Chibi Arms & Hands ----
  const armGeo = new THREE.CapsuleGeometry(0.082, 0.22, 8, 12);
  const handGeo = new THREE.SphereGeometry(0.088, 12, 10);
  geometries.push(armGeo, handGeo);

  [
    { group: leftArm, side: -1 },
    { group: rightArm, side: 1 },
  ].forEach(({ group, side }) => {
    group.position.set(side * 0.3, 0.78, 0);
    const sleeve = new THREE.Mesh(armGeo, outfitMat);
    sleeve.position.set(side * 0.06, -0.14, 0.02);
    sleeve.rotation.z = side * 0.32;
    sleeve.castShadow = true;
    group.add(sleeve);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(side * 0.13, -0.29, 0.04);
    hand.castShadow = true;
    group.add(hand);

    bodyGroup.add(group);
  });

  // ---- Cute Big Animal Crossing Head ----
  headGroup.position.set(0, 1.32, 0);

  const headGeo = new THREE.SphereGeometry(0.52, 32, 24);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(1.04, 0.96, 0.98);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);
  geometries.push(headGeo);

  // Cute round side ears
  const earGeo = new THREE.SphereGeometry(0.11, 14, 12);
  geometries.push(earGeo);
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.65, 1.0, 0.8);
    ear.position.set(side * 0.51, -0.02, -0.02);
    headGroup.add(ear);
  });

  // High-DPI Face Decal Patch (Eyes + Eyelashes + Cheeks + Mouth)
  const faceTex = createFaceCanvasTexture(
    {
      species: 'human',
      gender: config.gender,
      eyeSize: config.eyeSize,
      eyeShape: config.eyeShape,
      mouthShape: config.mouthShape,
    },
    maxAnisotropy
  );
  textures.push(faceTex);

  // Curved front sphere patch aligned to +Z (phi = PI/2 in Three.js SphereGeometry!)
  const facePatchGeo = new THREE.SphereGeometry(
    0.528,
    24,
    20,
    Math.PI * 0.22,
    Math.PI * 0.56,
    Math.PI * 0.24,
    Math.PI * 0.56
  );
  const facePatchMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    transparent: true,
    roughness: 0.25,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const facePatch = new THREE.Mesh(facePatchGeo, facePatchMat);
  facePatch.scale.set(1.04, 0.96, 0.98);
  headGroup.add(facePatch);
  geometries.push(facePatchGeo);
  materials.push(facePatchMat);

  // ---- Iconic 3D Animal Crossing Nose ----
  const noseMat = new THREE.MeshStandardMaterial({
    color: config.noseShape === 'triangle' ? '#EB7878' : config.noseShape === 'peach' ? '#F39A8B' : darkenHex(config.baseColor, 0.91),
    roughness: 0.55,
  });
  materials.push(noseMat);

  if (config.noseShape === 'triangle') {
    const noseGeo = new THREE.ConeGeometry(0.068, 0.11, 3);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, -0.055, 0.53);
    nose.rotation.x = 0.25;
    headGroup.add(nose);
    geometries.push(noseGeo);
  } else if (config.noseShape === 'button') {
    const noseGeo = new THREE.SphereGeometry(0.056, 14, 12);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.scale.set(1.15, 0.9, 0.95);
    nose.position.set(0, -0.055, 0.525);
    headGroup.add(nose);
    geometries.push(noseGeo);
  } else if (config.noseShape === 'peach') {
    const noseGeo = new THREE.SphereGeometry(0.072, 14, 12);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.scale.set(1.1, 0.95, 1.0);
    nose.position.set(0, -0.05, 0.525);
    headGroup.add(nose);
    geometries.push(noseGeo);
  } else {
    const noseGeo = new THREE.SphereGeometry(0.044, 12, 10);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, -0.055, 0.52);
    headGroup.add(nose);
    geometries.push(noseGeo);
  }

  // ---- Sculpted 3D Hair Styles ----
  addHumanHairMeshes(headGroup, config.hairStyle, hairMat, trimGoldMat, geometries);

  // ---- Sculpted 3D Royal Crown ----
  addCrownMeshes(headGroup, config.crownStyle, geometries, materials);

  // ---- Optional Accessories ----
  addAccessoryMeshes(headGroup, bodyGroup, config.accessory, 'human', geometries, materials);

  bodyGroup.add(headGroup);
  root.add(bodyGroup);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function addHumanHairMeshes(
  headGroup: THREE.Group,
  hairStyle: AvatarHairStyle,
  hairMat: THREE.Material,
  tieMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
) {
  // Base hair cap pitched cleanly back so the front hairline sits high on the forehead (never covering eyes!)
  const capGeo = new THREE.SphereGeometry(0.552, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.scale.set(1.04, 0.98, 1.02);
  cap.rotation.x = -0.68;
  cap.castShadow = true;
  headGroup.add(cap);
  geometries.push(capGeo);

  // Back hair shell
  const backGeo = new THREE.SphereGeometry(0.548, 24, 18, Math.PI * 0.95, Math.PI * 1.1, Math.PI * 0.2, Math.PI * 0.72);
  const back = new THREE.Mesh(backGeo, hairMat);
  back.scale.set(1.04, 0.98, 1.02);
  headGroup.add(back);
  geometries.push(backGeo);

  if (hairStyle === 'bob') {
    // Neat short bangs sitting high above eyebrows + rounded bob cheeks
    const bangGeo = new THREE.BoxGeometry(0.56, 0.1, 0.13);
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.position.set(0, 0.36, 0.39);
    bang.rotation.x = -0.3;
    headGroup.add(bang);
    geometries.push(bangGeo);

    const sideGeo = new THREE.CapsuleGeometry(0.135, 0.32, 8, 12);
    geometries.push(sideGeo);
    [-1, 1].forEach((side) => {
      const lock = new THREE.Mesh(sideGeo, hairMat);
      lock.position.set(side * 0.45, -0.06, 0.04);
      lock.rotation.z = side * -0.14;
      lock.castShadow = true;
      headGroup.add(lock);
    });
  } else if (hairStyle === 'short_fluffy') {
    // Short airy tufts high on the forehead so eyes stay bright and clear
    const tuftGeo = new THREE.SphereGeometry(0.125, 14, 12);
    geometries.push(tuftGeo);
    const tufts: Array<[number, number, number, number]> = [
      [-0.2, 0.4, 0.34, 0.95],
      [0.0, 0.42, 0.37, 1.05],
      [0.2, 0.4, 0.34, 0.95],
      [-0.14, 0.5, 0.14, 1.05],
      [0.14, 0.5, 0.14, 1.05],
    ];
    tufts.forEach(([x, y, z, s]) => {
      const t = new THREE.Mesh(tuftGeo, hairMat);
      t.scale.set(s, s * 0.65, s * 0.78);
      t.position.set(x, y, z);
      headGroup.add(t);
    });
  } else if (hairStyle === 'pigtails') {
    const bangGeo = new THREE.SphereGeometry(0.21, 14, 12);
    const tailGeo = new THREE.SphereGeometry(0.21, 16, 14);
    const tieGeo = new THREE.TorusGeometry(0.08, 0.028, 8, 16);
    geometries.push(bangGeo, tailGeo, tieGeo);

    [-1, 1].forEach((side) => {
      const bang = new THREE.Mesh(bangGeo, hairMat);
      bang.scale.set(1.0, 0.38, 0.52);
      bang.position.set(side * 0.17, 0.38, 0.38);
      headGroup.add(bang);

      const tie = new THREE.Mesh(tieGeo, tieMat);
      tie.position.set(side * 0.56, 0.14, -0.06);
      tie.rotation.y = Math.PI / 2;
      headGroup.add(tie);

      const tail = new THREE.Mesh(tailGeo, hairMat);
      tail.scale.set(0.85, 1.3, 0.85);
      tail.position.set(side * 0.67, 0.02, -0.09);
      tail.rotation.z = side * 0.25;
      tail.castShadow = true;
      headGroup.add(tail);
    });
  } else if (hairStyle === 'ponytail') {
    const bangGeo = new THREE.SphereGeometry(0.23, 14, 12);
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.scale.set(1.25, 0.38, 0.52);
    bang.position.set(0, 0.39, 0.38);
    headGroup.add(bang);

    const tieGeo = new THREE.TorusGeometry(0.1, 0.03, 8, 16);
    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.set(0, 0.24, -0.54);
    headGroup.add(tie);

    const ponyGeo = new THREE.CapsuleGeometry(0.17, 0.32, 10, 14);
    const pony = new THREE.Mesh(ponyGeo, hairMat);
    pony.position.set(0, 0.06, -0.66);
    pony.rotation.x = 0.32;
    pony.castShadow = true;
    headGroup.add(pony);
    geometries.push(bangGeo, tieGeo, ponyGeo);
  } else if (hairStyle === 'curly') {
    const puffGeo = new THREE.SphereGeometry(0.165, 14, 12);
    geometries.push(puffGeo);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      // Keep the front face completely clear of low perimeter curls
      if (Math.sin(a) > 0.32) continue;
      const puff = new THREE.Mesh(puffGeo, hairMat);
      puff.position.set(Math.cos(a) * 0.47, 0.16 + Math.sin(i * 1.7) * 0.08, Math.sin(a) * 0.42);
      puff.castShadow = true;
      headGroup.add(puff);
    }
    [-0.18, 0, 0.18].forEach((bx) => {
      const frontPuff = new THREE.Mesh(puffGeo, hairMat);
      frontPuff.scale.set(0.82, 0.58, 0.65);
      frontPuff.position.set(bx, 0.41, 0.34);
      headGroup.add(frontPuff);
    });
  } else if (hairStyle === 'prince_part') {
    const swooshGeo = new THREE.CapsuleGeometry(0.085, 0.22, 8, 12);
    geometries.push(swooshGeo);
    const leftSwoosh = new THREE.Mesh(swooshGeo, hairMat);
    leftSwoosh.position.set(-0.22, 0.37, 0.38);
    leftSwoosh.rotation.set(0.12, 0.2, 0.92);
    headGroup.add(leftSwoosh);

    const rightSwoosh = new THREE.Mesh(swooshGeo, hairMat);
    rightSwoosh.position.set(0.22, 0.37, 0.38);
    rightSwoosh.rotation.set(0.12, -0.2, -0.92);
    headGroup.add(rightSwoosh);
  }
}

/**
 * Builds a Student's adorable Nintendo Animal Crossing-style Duck Villager!
 */
function buildDuckAvatar(config: AvatarProfile, maxAnisotropy: number): BuiltAvatarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const featherMat = new THREE.MeshStandardMaterial({
    color: config.baseColor,
    roughness: 0.78,
    metalness: 0.0,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: lightenHex(config.baseColor, 0.38),
    roughness: 0.82,
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: '#FF9933',
    roughness: 0.42,
    metalness: 0.02,
  });
  const footMat = new THREE.MeshStandardMaterial({
    color: '#F58A28',
    roughness: 0.52,
  });
  const outfitTex = createOutfitTexture(config.outfitStyle, config.outfitColor, maxAnisotropy);
  textures.push(outfitTex);
  const outfitMat = new THREE.MeshStandardMaterial({
    map: outfitTex,
    roughness: 0.84,
  });
  const mouthInsideMat = new THREE.MeshStandardMaterial({
    color: '#DF5A6A',
    roughness: 0.7,
  });
  const darkLineMat = new THREE.MeshStandardMaterial({
    color: '#5B3219',
    roughness: 0.6,
  });
  materials.push(featherMat, bellyMat, beakMat, footMat, outfitMat, mouthInsideMat, darkLineMat);

  // ---- Cute Orange Webbed Duck Feet (sitting flush on y = 0!) ----
  const webShape = new THREE.Shape();
  webShape.moveTo(0, -0.08);
  webShape.lineTo(0.12, 0.14);
  webShape.quadraticCurveTo(0.05, 0.19, 0, 0.15);
  webShape.quadraticCurveTo(-0.05, 0.19, -0.12, 0.14);
  webShape.closePath();

  const footGeo = new THREE.ExtrudeGeometry(webShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  footGeo.rotateX(Math.PI / 2);
  const ankleGeo = new THREE.CylinderGeometry(0.048, 0.052, 0.16, 12);
  geometries.push(footGeo, ankleGeo);

  [-1, 1].forEach((side) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(side * 0.16, 0.055, 0.08);
    foot.rotation.y = side * -0.15;
    foot.castShadow = true;
    bodyGroup.add(foot);

    const ankle = new THREE.Mesh(ankleGeo, footMat);
    ankle.position.set(side * 0.16, 0.13, 0.01);
    bodyGroup.add(ankle);
  });

  // ---- Plump Pear-Shaped Duck Body & Outfit ----
  const isDress = config.outfitStyle === 'ribbon_dress';
  const lowerBodyGeo = new THREE.SphereGeometry(0.36, 24, 18);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, featherMat);
  lowerBody.scale.set(1.02, 0.85, 0.98);
  lowerBody.position.set(0, 0.4, 0);
  lowerBody.castShadow = true;
  bodyGroup.add(lowerBody);
  geometries.push(lowerBodyGeo);

  // Cute duck tail puff at back
  const tailGeo = new THREE.ConeGeometry(0.13, 0.24, 12);
  const tail = new THREE.Mesh(tailGeo, featherMat);
  tail.position.set(0, 0.42, -0.35);
  tail.rotation.x = -1.1;
  tail.castShadow = true;
  bodyGroup.add(tail);
  geometries.push(tailGeo);

  // Outfit Shell
  const shirtGeo = isDress
    ? new THREE.CylinderGeometry(0.24, 0.44, 0.56, 24)
    : new THREE.CylinderGeometry(0.25, 0.37, 0.46, 24);
  const shirt = new THREE.Mesh(shirtGeo, outfitMat);
  shirt.position.y = isDress ? 0.52 : 0.57;
  shirt.castShadow = true;
  shirt.receiveShadow = true;
  bodyGroup.add(shirt);
  geometries.push(shirtGeo);

  // Special outfit 3D accent parts
  if (config.outfitStyle === 'overall_denim') {
    const strapGeo = new THREE.BoxGeometry(0.06, 0.28, 0.06);
    const btnGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const btnMat = new THREE.MeshStandardMaterial({ color: '#F2C14E', metalness: 0.7, roughness: 0.25 });
    const strapMat = new THREE.MeshStandardMaterial({ color: config.outfitColor, roughness: 0.85 });
    geometries.push(strapGeo, btnGeo);
    materials.push(btnMat, strapMat);

    [-1, 1].forEach((side) => {
      const strap = new THREE.Mesh(strapGeo, strapMat);
      strap.position.set(side * 0.13, 0.69, 0.23);
      strap.rotation.x = -0.22;
      bodyGroup.add(strap);

      const btn = new THREE.Mesh(btnGeo, btnMat);
      btn.position.set(side * 0.13, 0.59, 0.29);
      bodyGroup.add(btn);
    });
  } else if (config.outfitStyle === 'ribbon_dress') {
    const collarGeo = new THREE.TorusGeometry(0.24, 0.04, 10, 20);
    const collarMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85 });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.8;
    bodyGroup.add(collar);
    geometries.push(collarGeo);
    materials.push(collarMat);
  } else if (config.outfitStyle === 'hoodie') {
    const hoodGeo = new THREE.TorusGeometry(0.24, 0.08, 12, 20);
    const hoodMat = new THREE.MeshStandardMaterial({ color: darkenHex(config.outfitColor, 0.9), roughness: 0.88 });
    const hood = new THREE.Mesh(hoodGeo, hoodMat);
    hood.rotation.x = Math.PI / 2 + 0.25;
    hood.position.set(0, 0.8, -0.06);
    bodyGroup.add(hood);
    geometries.push(hoodGeo);
    materials.push(hoodMat);
  } else if (config.outfitStyle === 'sailor_shirt') {
    const tieGeo = new THREE.ConeGeometry(0.07, 0.16, 8);
    const tieMat = new THREE.MeshStandardMaterial({ color: '#E85D68', roughness: 0.7 });
    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.set(0, 0.72, 0.29);
    tie.rotation.x = Math.PI;
    bodyGroup.add(tie);
    geometries.push(tieGeo);
    materials.push(tieMat);
  }

  // ---- Stubby Flapping Duck Wings ----
  const wingGeo = new THREE.SphereGeometry(0.14, 14, 12);
  geometries.push(wingGeo);

  [
    { group: leftArm, side: -1 },
    { group: rightArm, side: 1 },
  ].forEach(({ group, side }) => {
    group.position.set(side * 0.31, 0.68, 0.02);
    const wing = new THREE.Mesh(wingGeo, featherMat);
    wing.scale.set(0.68, 1.45, 0.95);
    wing.position.set(side * 0.08, -0.11, 0);
    wing.rotation.z = side * 0.42;
    wing.castShadow = true;
    group.add(wing);
    bodyGroup.add(group);
  });

  // ---- Adorable Round Duck Head ----
  headGroup.position.set(0, 1.24, 0.02);

  const headGeo = new THREE.SphereGeometry(0.5, 32, 24);
  const headMesh = new THREE.Mesh(headGeo, featherMat);
  headMesh.scale.set(1.06, 0.96, 1.0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);
  geometries.push(headGeo);

  // Cute signature duckling feather tuft on top of head!
  const tuftGeo = new THREE.ConeGeometry(0.065, 0.18, 10);
  geometries.push(tuftGeo);
  const tuft1 = new THREE.Mesh(tuftGeo, featherMat);
  tuft1.position.set(-0.02, 0.52, 0.02);
  tuft1.rotation.set(0.18, 0, 0.24);
  headGroup.add(tuft1);

  const tuft2 = new THREE.Mesh(tuftGeo, featherMat);
  tuft2.scale.set(0.75, 0.8, 0.75);
  tuft2.position.set(0.05, 0.5, -0.02);
  tuft2.rotation.set(-0.1, 0, -0.32);
  headGroup.add(tuft2);

  // Crisp High-DPI Duck Eyes & Cheeks Face Decal
  const faceTex = createFaceCanvasTexture(
    {
      species: 'duck',
      gender: config.gender,
      eyeSize: config.eyeSize,
      eyeShape: config.eyeShape,
      mouthShape: config.mouthShape,
    },
    maxAnisotropy
  );
  textures.push(faceTex);

  const facePatchGeo = new THREE.SphereGeometry(
    0.508,
    24,
    20,
    Math.PI * 0.22,
    Math.PI * 0.56,
    Math.PI * 0.2,
    Math.PI * 0.5
  );
  const facePatchMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    transparent: true,
    roughness: 0.22,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const facePatch = new THREE.Mesh(facePatchGeo, facePatchMat);
  facePatch.scale.set(1.06, 0.96, 1.0);
  headGroup.add(facePatch);
  geometries.push(facePatchGeo);
  materials.push(facePatchMat);

  // ---- Sculpted 3D Duck Beak (코 모양) + Mouth Expression (입 모양) ----
  addDuckBeakMeshes(
    headGroup,
    config.noseShape,
    config.mouthShape,
    beakMat,
    mouthInsideMat,
    darkLineMat,
    geometries
  );

  // ---- Student Accessories ----
  addAccessoryMeshes(headGroup, bodyGroup, config.accessory, 'duck', geometries, materials);

  bodyGroup.add(headGroup);
  root.add(bodyGroup);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function addDuckBeakMeshes(
  headGroup: THREE.Group,
  noseShape: AvatarNoseShape,
  mouthShape: AvatarMouthShape,
  beakMat: THREE.Material,
  mouthInsideMat: THREE.Material,
  darkLineMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
) {
  const beakGroup = new THREE.Group();
  beakGroup.position.set(0, -0.09, 0.49);

  // Scale factors per beak/nose shape
  let w = 1.45;
  let h = 0.56;
  let d = 1.25;
  if (noseShape === 'chubby_round') {
    w = 1.22;
    h = 0.82;
    d = 1.05;
  } else if (noseShape === 'cute_tiny') {
    w = 0.92;
    h = 0.55;
    d = 0.85;
  } else if (noseShape === 'wide_smile') {
    w = 1.72;
    h = 0.52;
    d = 1.18;
  }

  const upperGeo = new THREE.SphereGeometry(0.145, 20, 14);
  const upperBill = new THREE.Mesh(upperGeo, beakMat);
  upperBill.scale.set(w, h, d);
  upperBill.position.set(0, 0.02, 0.04);
  upperBill.castShadow = true;
  beakGroup.add(upperBill);
  geometries.push(upperGeo);

  // Cute tiny nostrils on upper bill
  const nostrilGeo = new THREE.SphereGeometry(0.015, 8, 8);
  geometries.push(nostrilGeo);
  [-1, 1].forEach((side) => {
    const n = new THREE.Mesh(nostrilGeo, darkLineMat);
    n.position.set(side * 0.055 * (w / 1.4), 0.062 * (h / 0.56), 0.13 * (d / 1.2));
    beakGroup.add(n);
  });

  // Lower bill + Mouth Shape expression
  const lowerGeo = new THREE.SphereGeometry(0.125, 18, 12);
  const lowerBill = new THREE.Mesh(lowerGeo, beakMat);
  geometries.push(lowerGeo);

  if (mouthShape === 'happy_open' || mouthShape === 'open_happy') {
    // Open cheerful duck beak with pink inner mouth!
    lowerBill.scale.set(w * 0.84, h * 0.65, d * 0.88);
    lowerBill.position.set(0, -0.085, 0.02);
    lowerBill.rotation.x = 0.35;
    beakGroup.add(lowerBill);

    const tongueGeo = new THREE.SphereGeometry(0.095, 12, 10);
    const tongue = new THREE.Mesh(tongueGeo, mouthInsideMat);
    tongue.scale.set(w * 0.65, 0.55, 0.72);
    tongue.position.set(0, -0.032, 0.055);
    beakGroup.add(tongue);
    geometries.push(tongueGeo);
  } else if (mouthShape === 'whistle' || mouthShape === 'o_cute') {
    lowerBill.scale.set(w * 0.7, h * 0.7, d * 0.8);
    lowerBill.position.set(0, -0.045, 0.03);
    beakGroup.add(lowerBill);

    const oGeo = new THREE.TorusGeometry(0.036, 0.012, 8, 16);
    const oMesh = new THREE.Mesh(oGeo, darkLineMat);
    oMesh.position.set(0, -0.025, 0.18 * (d / 1.2));
    beakGroup.add(oMesh);
    geometries.push(oGeo);
  } else {
    // Closed cute beak with sculpted smile/w-curve/grin line
    lowerBill.scale.set(w * 0.88, h * 0.55, d * 0.86);
    lowerBill.position.set(0, -0.035, 0.025);
    beakGroup.add(lowerBill);

    const smileCurve =
      mouthShape === 'w_beak' || mouthShape === 'cat_w'
        ? new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.11 * w, -0.005, 0.13 * d),
            new THREE.Vector3(-0.055 * w, -0.035, 0.155 * d),
            new THREE.Vector3(0, -0.008, 0.165 * d),
            new THREE.Vector3(0.055 * w, -0.035, 0.155 * d),
            new THREE.Vector3(0.11 * w, -0.005, 0.13 * d),
          ])
        : new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.115 * w, mouthShape === 'grin' ? 0.022 : 0.008, 0.125 * d),
            new THREE.Vector3(0, mouthShape === 'shy' ? -0.018 : -0.028, 0.162 * d),
            new THREE.Vector3(0.115 * w, mouthShape === 'grin' ? 0.022 : 0.008, 0.125 * d),
          ]);

    const smileGeo = new THREE.TubeGeometry(smileCurve, 18, 0.011, 8, false);
    const smileMesh = new THREE.Mesh(smileGeo, darkLineMat);
    beakGroup.add(smileMesh);
    geometries.push(smileGeo);
  }

  headGroup.add(beakGroup);
}

/**
 * Main entry point to build either the Teacher Human Royal or Student Duck 3D character rig.
 */
export function buildAvatarRig(config: AvatarProfile, maxAnisotropy: number): BuiltAvatarRig {
  if (config.species === 'human') {
    return buildHumanAvatar(config, maxAnisotropy);
  }
  return buildDuckAvatar(config, maxAnisotropy);
}
