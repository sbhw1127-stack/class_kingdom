import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AvatarProfile } from '../types/kingdom';
import {
  buildAvatarRig,
  createContactShadowTexture,
  type BuiltAvatarRig,
} from '../three/avatarBuilder';
import { AvatarBadge } from './AvatarBadge';

export interface PlazaActor {
  key: string;
  senderType: 'king' | 'citizen';
  citizenId: string;
  name: string;
  subtitle: string;
  avatar: AvatarProfile;
  isMe: boolean;
}

interface WalkBoundsPct {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

// Wide walkable plaza courtyard for up to 26+ students across all 4 kingdom stages
const STAGE_WALK_BOUNDS_PCT: Record<number, WalkBoundsPct> = {
  1: { minX: 11, maxX: 89, minY: 57, maxY: 91 },
  2: { minX: 9, maxX: 91, minY: 57, maxY: 93 },
  3: { minX: 9, maxX: 84, minY: 58, maxY: 92 },
  4: { minX: 10, maxX: 86, minY: 56, maxY: 93 },
};

interface ActorSim3D {
  x: number;
  z: number;
  tx: number;
  tyPct: number;
  txPct: number;
  tz: number;
  yaw: number;
  idleYaw: number;
  walking: boolean;
  waitMs: number;
  phase: number;
  speed: number;
  bounceY: number;
  bounceV: number;
}

interface ActorEntry3D {
  key: string;
  signature: string;
  senderType: 'king' | 'citizen';
  scale: number;
  headHeight: number;
  holder: THREE.Group;
  rig: BuiltAvatarRig;
  shadowMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  sim: ActorSim3D;
}

interface PlazaLightingRig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
}

interface Plaza3DOverlayProps {
  actors: PlazaActor[];
  stageNum: number;
  isNightScene: boolean;
  activeBubbles: Record<string, string>;
  onSelectActor: (actor: PlazaActor) => void;
  onClearFocus: () => void;
}

// Module-scope reusable math helpers (zero GC inside animation loop)
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function avatarVisualSignature(a: AvatarProfile): string {
  return [
    a.species,
    a.gender,
    a.baseColor,
    a.eyeSize,
    a.eyeShape,
    a.noseShape,
    a.mouthShape,
    a.hairStyle,
    a.hairColor,
    a.outfitStyle,
    a.outfitColor,
    a.crownStyle,
    a.accessory,
  ].join('|');
}

function computeActorScale(isKing: boolean, totalActors: number): number {
  if (totalActors >= 21) {
    return isKing ? 0.50 : 0.44;
  }
  if (totalActors >= 13) {
    return isKing ? 0.55 : 0.49;
  }
  return isKing ? 0.60 : 0.54;
}

function applyPlazaLighting(rig: PlazaLightingRig, isNight: boolean): void {
  if (isNight) {
    rig.renderer.toneMappingExposure = 0.78;
    rig.scene.environmentIntensity = 0.2;
    rig.hemiLight.color.set('#7C98DC');
    rig.hemiLight.groundColor.set('#252E4D');
    rig.hemiLight.intensity = 0.52;
    rig.keyLight.color.set('#B6CEFF');
    rig.keyLight.intensity = 0.72;
    rig.rimLight.color.set('#FFD088');
    rig.rimLight.intensity = 0.44;
  } else {
    rig.renderer.toneMappingExposure = 0.86;
    rig.scene.environmentIntensity = 0.3;
    rig.hemiLight.color.set('#FFF8EB');
    rig.hemiLight.groundColor.set('#5C7A4A');
    rig.hemiLight.intensity = 0.48;
    rig.keyLight.color.set('#FFF1D4');
    rig.keyLight.intensity = 0.92;
    rig.rimLight.color.set('#96D2FF');
    rig.rimLight.intensity = 0.2;
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Projects a screen-percentage point (xPct, yPct) onto the horizontal 3D courtyard plane y = 0.
 */
function screenPctToGroundXZ(
  xPct: number,
  yPct: number,
  camera: THREE.PerspectiveCamera,
  out: THREE.Vector3
): boolean {
  _ndc.set((xPct / 100) * 2 - 1, 1 - (yPct / 100) * 2);
  _raycaster.setFromCamera(_ndc, camera);
  const hit = _raycaster.ray.intersectPlane(_groundPlane, out);
  if (!hit) return false;
  out.x = clamp(out.x, -10.5, 10.5);
  out.z = clamp(out.z, -6.5, 6.5);
  return true;
}

export function Plaza3DOverlay({
  actors,
  stageNum,
  isNightScene,
  activeBubbles,
  onSelectActor,
  onClearFocus,
}: Plaza3DOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Refs synced from React props without recreating the WebGL renderer
  const actorsRef = useRef<PlazaActor[]>(actors);
  actorsRef.current = actors;

  const isNightRef = useRef<boolean>(isNightScene);
  isNightRef.current = isNightScene;

  const boundsRef = useRef<WalkBoundsPct>(
    STAGE_WALK_BOUNDS_PCT[stageNum] ?? STAGE_WALK_BOUNDS_PCT[2]
  );
  boundsRef.current = STAGE_WALK_BOUNDS_PCT[stageNum] ?? STAGE_WALK_BOUNDS_PCT[2];

  const onSelectRef = useRef(onSelectActor);
  onSelectRef.current = onSelectActor;

  const onClearFocusRef = useRef(onClearFocus);
  onClearFocusRef.current = onClearFocus;

  // Direct DOM refs for 60fps zero-re-render nameplate & speech bubble tracking
  const nameTagElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const bubbleElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  // Three.js runtime refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const lightingRigRef = useRef<PlazaLightingRig | null>(null);
  const maxAnisoRef = useRef<number>(4);
  const sharedShadowGeoRef = useRef<THREE.CircleGeometry | null>(null);
  const sharedShadowMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const sharedHitGeoRef = useRef<THREE.CylinderGeometry | null>(null);
  const sharedHitMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const entriesRef = useRef<Map<string, ActorEntry3D>>(new Map());
  const ringMeshRef = useRef<THREE.Mesh | null>(null);
  const ringAnimRef = useRef<{ active: boolean; t: number }>({ active: false, t: 0 });
  const prevBubblesRef = useRef<Record<string, string>>({});

  // Trigger a cheerful bounce & face-camera turn whenever a character speaks a new bubble
  useEffect(() => {
    const prev = prevBubblesRef.current;
    for (const [key, text] of Object.entries(activeBubbles)) {
      if (text && prev[key] !== text) {
        const entry = entriesRef.current.get(key);
        if (entry) {
          entry.sim.bounceV = 3.5;
          entry.sim.idleYaw = randomInRange(-0.22, 0.22);
        }
      }
    }
    prevBubblesRef.current = { ...activeBubbles };
  }, [activeBubbles]);

  // Smoothly switch 3D lighting between crisp vivid daylight & cozy moonlit lantern night
  useEffect(() => {
    const rig = lightingRigRef.current;
    if (!rig) return;
    applyPlazaLighting(rig, isNightScene);
  }, [isNightScene]);

  // Mount Three.js Transparent 3D Plaza Overlay ONCE
  useEffect(() => {
    const container = containerRef.current;
    const mountEl = canvasMountRef.current;
    if (!container || !mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const initW = Math.max(200, container.clientWidth || 640);
    const initH = Math.max(160, container.clientHeight || 400);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Khronos PBR Neutral preserves vivid, true Animal Crossing colors without bleaching bright tones to white
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.86;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    maxAnisoRef.current = maxAniso;

    const scene = new THREE.Scene();
    scene.background = null;
    sceneRef.current = scene;

    // Subtle studio environment reflections so crowns shimmer while keeping matte colors deeply saturated
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    pmremGenerator.dispose();

    // Wider, slightly elevated camera so 26+ students have roomy plaza floor space
    const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 70);
    camera.position.set(0, 5.0, 12.2);
    camera.lookAt(0, 1.0, 0);
    camera.updateMatrixWorld();
    cameraRef.current = camera;

    // Balanced 3-point rig (dynamically updated for Korean Day / Night)
    const hemiLight = new THREE.HemisphereLight('#FFF8EB', '#5C7A4A', 0.48);
    hemiLight.position.set(0, 14, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF1D4', 0.92);
    keyLight.position.set(5.5, 12.0, 8.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -11.5;
    keyLight.shadow.camera.right = 11.5;
    keyLight.shadow.camera.top = 9.5;
    keyLight.shadow.camera.bottom = -9.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#96D2FF', 0.2);
    rimLight.position.set(-5.8, 5.0, -5.2);
    scene.add(rimLight);

    const lightingRig: PlazaLightingRig = {
      renderer,
      scene,
      hemiLight,
      keyLight,
      rimLight,
    };
    lightingRigRef.current = lightingRig;
    applyPlazaLighting(lightingRig, isNightRef.current);

    // Transparent shadow-catching courtyard floor (GPU only)
    let shadowFloorGeo: THREE.PlaneGeometry | null = null;
    let shadowFloorMat: THREE.ShadowMaterial | null = null;
    if (!isSoftwareGl) {
      shadowFloorGeo = new THREE.PlaneGeometry(42, 30);
      shadowFloorGeo.rotateX(-Math.PI / 2);
      shadowFloorMat = new THREE.ShadowMaterial({ opacity: 0.24 });
      const shadowFloor = new THREE.Mesh(shadowFloorGeo, shadowFloorMat);
      shadowFloor.position.y = 0;
      shadowFloor.receiveShadow = true;
      scene.add(shadowFloor);
    }

    // Shared soft radial contact shadow disc for grounding every character on the plaza tiles
    const contactShadowTex = createContactShadowTexture();
    const sharedShadowGeo = new THREE.CircleGeometry(0.56, 22);
    sharedShadowGeo.rotateX(-Math.PI / 2);
    const sharedShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    });
    sharedShadowGeoRef.current = sharedShadowGeo;
    sharedShadowMatRef.current = sharedShadowMat;

    // Shared invisible raycast hit proxy cylinder on layer 1
    const sharedHitGeo = new THREE.CylinderGeometry(0.62, 0.62, 2.05, 10);
    const sharedHitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    sharedHitGeoRef.current = sharedHitGeo;
    sharedHitMatRef.current = sharedHitMat;

    // Golden 3D floor marker ring for click-to-walk feedback
    const ringGeo = new THREE.RingGeometry(0.22, 0.36, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FFE684',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.025;
    ringMesh.visible = false;
    scene.add(ringMesh);
    ringMeshRef.current = ringMesh;

    // ResizeObserver for crisp aspect synchronization
    let viewportW = initW;
    let viewportH = initH;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(160, Math.floor(entry.contentRect.width));
        const h = Math.max(140, Math.floor(entry.contentRect.height));
        viewportW = w;
        viewportH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation loop (paced with afterDraw on software WebGL per Three.js guidelines)
    const clock = new THREE.Clock();
    let disposed = false;
    let frameId = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function pickNewDestination(sim: ActorSim3D) {
      const b = boundsRef.current;
      const nextXPct = randomInRange(b.minX, b.maxX);
      const nextYPct = randomInRange(b.minY, b.maxY);
      if (screenPctToGroundXZ(nextXPct, nextYPct, camera, _hitPoint)) {
        sim.txPct = nextXPct;
        sim.tyPct = nextYPct;
        sim.tx = _hitPoint.x;
        sim.tz = _hitPoint.z;
        sim.walking = true;
      }
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.06);
      const entries = entriesRef.current;

      // Animate click-to-walk destination ring
      const ring = ringMeshRef.current;
      if (ring && ringAnimRef.current.active) {
        ringAnimRef.current.t += dt * 1.9;
        const p = ringAnimRef.current.t;
        if (p >= 1) {
          ringAnimRef.current.active = false;
          ring.visible = false;
        } else {
          ring.visible = true;
          const s = 0.65 + p * 0.95;
          ring.scale.set(s, 1, s);
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
        }
      }

      // Advance every 3D actor's locomotion, orientation, limb cycle & HUD projection
      entries.forEach((entry) => {
        const { sim, rig, holder } = entry;
        sim.phase += dt;

        // 1. Autonomous wandering + smooth walking
        if (sim.walking) {
          const dx = sim.tx - sim.x;
          const dz = sim.tz - sim.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.09) {
            sim.x = sim.tx;
            sim.z = sim.tz;
            sim.walking = false;
            sim.waitMs = randomInRange(1500, 4400);
            sim.idleYaw = randomInRange(-0.48, 0.48);
          } else {
            const step = sim.speed * dt;
            const ratio = Math.min(1, step / dist);
            sim.x += dx * ratio;
            sim.z += dz * ratio;

            const desiredYaw = Math.atan2(dx, dz);
            const diff = shortestAngleDiff(sim.yaw, desiredYaw);
            sim.yaw += diff * (1 - Math.exp(-10 * dt));
          }
        } else {
          sim.waitMs -= dt * 1000;
          const diff = shortestAngleDiff(sim.yaw, sim.idleYaw);
          sim.yaw += diff * (1 - Math.exp(-4.5 * dt));

          if (sim.waitMs <= 0) {
            pickNewDestination(sim);
          }
        }

        // 2. Cheerful jump bounce physics (chat / click greeting)
        if (sim.bounceY > 0 || sim.bounceV !== 0) {
          sim.bounceY += sim.bounceV * dt;
          sim.bounceV -= 15.5 * dt;
          if (sim.bounceY <= 0) {
            sim.bounceY = 0;
            sim.bounceV = 0;
          }
        }

        // 3. Apply world transform & cozy Animal Crossing walk/idle animation
        holder.position.set(sim.x, 0, sim.z);
        rig.root.rotation.y = sim.yaw;

        if (sim.walking) {
          const walkCycle = sim.phase * 9.0;
          const hop = Math.abs(Math.sin(walkCycle)) * 0.11;
          const waddle = Math.sin(walkCycle) * 0.085;
          const armSwing = Math.sin(walkCycle) * 0.52;

          rig.bodyGroup.position.y = hop + sim.bounceY;
          rig.bodyGroup.rotation.z = waddle;
          rig.bodyGroup.scale.set(1, 1, 1);
          rig.headGroup.rotation.z = -waddle * 0.45;
          rig.headGroup.rotation.x = 0.04 + Math.abs(Math.sin(walkCycle)) * 0.04;

          const waveBoost = sim.bounceY > 0.02 ? 0.55 : 0;
          rig.leftArm.rotation.x = armSwing;
          rig.rightArm.rotation.x = -armSwing;
          rig.leftArm.rotation.z = -0.08 - waveBoost;
          rig.rightArm.rotation.z = 0.08 + waveBoost;
        } else {
          const breath = Math.sin(sim.phase * 2.4) * 0.018;
          const waveBoost = sim.bounceY > 0.02 ? 0.6 : 0;

          rig.bodyGroup.position.y = sim.bounceY;
          rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, 0, 8, dt);
          rig.bodyGroup.scale.set(1 - breath * 0.45, 1 + breath, 1 - breath * 0.45);
          rig.headGroup.rotation.z = Math.sin(sim.phase * 1.45) * 0.045;
          rig.headGroup.rotation.x = Math.sin(sim.phase * 2.0) * 0.025;

          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 8, dt);
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 8, dt);
          rig.leftArm.rotation.z = Math.sin(sim.phase * 2.5) * 0.07 - waveBoost;
          rig.rightArm.rotation.z = -Math.sin(sim.phase * 2.5) * 0.07 + waveBoost;
        }

        // Softly shrink contact shadow slightly when hopping (circle lies in XZ plane)
        const shadowScale = Math.max(0.72, 1 - rig.bodyGroup.position.y * 0.45) * entry.scale;
        entry.shadowMesh.scale.set(shadowScale, 1, shadowScale);

        // 4. Project 3D feet & head-top into exact DOM overlay pixel coordinates
        const depthZ = Math.round((sim.z + 10) * 20);

        const nameEl = nameTagElsRef.current[entry.key];
        if (nameEl) {
          _projVec.set(sim.x, 0, sim.z).project(camera);
          const px = (_projVec.x * 0.5 + 0.5) * viewportW;
          const py = (-_projVec.y * 0.5 + 0.5) * viewportH;
          nameEl.style.transform = `translate3d(${px}px, ${py + 3}px, 0) translate(-50%, 0)`;
          nameEl.style.zIndex = String(100 + depthZ);
        }

        const bubbleEl = bubbleElsRef.current[entry.key];
        if (bubbleEl) {
          const headTopY = (entry.headHeight + rig.bodyGroup.position.y) * entry.scale;
          _projVec.set(sim.x, headTopY, sim.z).project(camera);
          const px = clamp((_projVec.x * 0.5 + 0.5) * viewportW, 74, Math.max(74, viewportW - 74));
          const py = clamp((-_projVec.y * 0.5 + 0.5) * viewportH, 42, Math.max(42, viewportH - 20));
          bubbleEl.style.transform = `translate3d(${px}px, ${py - 6}px, 0) translate(-50%, -100%)`;
          bubbleEl.style.zIndex = String(650 + depthZ);
        }
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      entriesRef.current.forEach((entry) => {
        scene.remove(entry.holder);
        entry.rig.dispose();
      });
      entriesRef.current.clear();

      sharedShadowGeo.dispose();
      sharedShadowMat.dispose();
      contactShadowTex.dispose();
      sharedHitGeo.dispose();
      sharedHitMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowFloorGeo?.dispose();
      shadowFloorMat?.dispose();
      envTarget.dispose();
      renderer.dispose();

      sceneRef.current = null;
      cameraRef.current = null;
      lightingRigRef.current = null;
      sharedShadowGeoRef.current = null;
      sharedShadowMatRef.current = null;
      sharedHitGeoRef.current = null;
      sharedHitMatRef.current = null;
      ringMeshRef.current = null;
    };
  }, []);

  // Synchronize 3D actor rigs cleanly whenever roster, headcount scale, or avatar appearance changes
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const shadowGeo = sharedShadowGeoRef.current;
    const shadowMat = sharedShadowMatRef.current;
    const hitGeo = sharedHitGeoRef.current;
    const hitMat = sharedHitMatRef.current;
    if (!scene || !camera || !shadowGeo || !shadowMat || !hitGeo || !hitMat) return;

    const entries = entriesRef.current;
    const nextKeys = new Set(actors.map((a) => a.key));
    const b = boundsRef.current;

    // 1. Remove departed actors
    entries.forEach((entry, key) => {
      if (!nextKeys.has(key)) {
        scene.remove(entry.holder);
        entry.rig.dispose();
        entries.delete(key);
      }
    });

    // 2. Add new actors, update scale for crowd density, or swap rigs if avatar changed
    const cols = Math.max(4, Math.ceil(Math.sqrt(actors.length * 1.45)));
    const totalRows = Math.max(1, Math.ceil(actors.length / cols));

    actors.forEach((actor, idx) => {
      const sig = avatarVisualSignature(actor.avatar);
      const existing = entries.get(actor.key);
      const isKing = actor.senderType === 'king';
      const scale = computeActorScale(isKing, actors.length);
      const headHeight = isKing ? 2.1 : 1.9;

      if (existing) {
        if (existing.signature !== sig) {
          existing.holder.remove(existing.rig.root);
          existing.rig.dispose();
          const rebuilt = buildAvatarRig(actor.avatar, maxAnisoRef.current);
          rebuilt.root.scale.setScalar(scale);
          existing.holder.add(rebuilt.root);
          existing.rig = rebuilt;
          existing.signature = sig;
        }
        if (existing.scale !== scale) {
          existing.scale = scale;
          existing.rig.root.scale.setScalar(scale);
          existing.hitProxy.position.y = 0.95 * scale;
          existing.hitProxy.scale.setScalar(scale);
        }
        return;
      }

      // Spread characters evenly across the roomy courtyard grid on entry
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const startXPct = clamp(
        b.minX + ((col + 0.5) / cols) * (b.maxX - b.minX) + randomInRange(-3.0, 3.0),
        b.minX,
        b.maxX
      );
      const startYPct = clamp(
        b.minY + ((row + 0.5) / totalRows) * (b.maxY - b.minY) + randomInRange(-2.2, 2.2),
        b.minY,
        b.maxY
      );

      const startPos = new THREE.Vector3(0, 0, 0);
      screenPctToGroundXZ(startXPct, startYPct, camera, startPos);

      const targetXPct = randomInRange(b.minX, b.maxX);
      const targetYPct = randomInRange(b.minY, b.maxY);
      const targetPos = new THREE.Vector3(startPos.x, 0, startPos.z);
      screenPctToGroundXZ(targetXPct, targetYPct, camera, targetPos);

      const holder = new THREE.Group();
      holder.position.set(startPos.x, 0, startPos.z);

      const rig = buildAvatarRig(actor.avatar, maxAnisoRef.current);
      rig.root.scale.setScalar(scale);
      holder.add(rig.root);

      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.y = 0.015;
      shadowMesh.scale.set(scale, 1, scale);
      holder.add(shadowMesh);

      const hitProxy = new THREE.Mesh(hitGeo, hitMat);
      hitProxy.position.y = 0.95 * scale;
      hitProxy.scale.setScalar(scale);
      hitProxy.layers.set(1);
      hitProxy.userData.actorKey = actor.key;
      holder.add(hitProxy);

      scene.add(holder);

      const initialYaw = randomInRange(-0.45, 0.45);
      entries.set(actor.key, {
        key: actor.key,
        signature: sig,
        senderType: actor.senderType,
        scale,
        headHeight,
        holder,
        rig,
        shadowMesh,
        hitProxy,
        sim: {
          x: startPos.x,
          z: startPos.z,
          tx: targetPos.x,
          tz: targetPos.z,
          txPct: targetXPct,
          tyPct: targetYPct,
          yaw: initialYaw,
          idleYaw: initialYaw,
          walking: Math.random() > 0.35,
          waitMs: randomInRange(500, 2800),
          phase: Math.random() * Math.PI * 2,
          speed: isKing ? 1.15 : randomInRange(0.9, 1.32),
          bounceY: 0,
          bounceV: 0,
        },
      });
    });
  }, [actors]);

  // Gently re-clamp walkers into the new stage courtyard when previewing different stages
  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera) return;
    const b = boundsRef.current;
    entriesRef.current.forEach((entry) => {
      const nextXPct = randomInRange(b.minX, b.maxX);
      const nextYPct = randomInRange(b.minY, b.maxY);
      if (screenPctToGroundXZ(nextXPct, nextYPct, camera, _hitPoint)) {
        entry.sim.tx = _hitPoint.x;
        entry.sim.tz = _hitPoint.z;
        entry.sim.txPct = nextXPct;
        entry.sim.tyPct = nextYPct;
        entry.sim.walking = true;
      }
    });
  }, [stageNum]);

  // Handle click on either a 3D character (raycast layer 1) or the plaza floor (click-to-walk)
  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const camera = cameraRef.current;
    if (!container || !camera) return;

    const rect = container.getBoundingClientRect();
    const rawXPct = ((e.clientX - rect.left) / rect.width) * 100;
    const rawYPct = ((e.clientY - rect.top) / rect.height) * 100;

    // 1. Raycast against character hit proxies on layer 1
    _ndc.set((rawXPct / 100) * 2 - 1, 1 - (rawYPct / 100) * 2);
    _raycaster.setFromCamera(_ndc, camera);
    _raycaster.layers.set(1);

    const proxies: THREE.Object3D[] = [];
    entriesRef.current.forEach((entry) => proxies.push(entry.hitProxy));
    const hits = _raycaster.intersectObjects(proxies, false);
    _raycaster.layers.set(0);

    if (hits.length > 0) {
      const hitKey = String(hits[0].object.userData.actorKey || '');
      const matchedActor = actorsRef.current.find((a) => a.key === hitKey);
      const matchedEntry = entriesRef.current.get(hitKey);
      if (matchedActor && matchedEntry) {
        matchedEntry.sim.bounceV = 3.4;
        matchedEntry.sim.idleYaw = 0;
        onSelectRef.current(matchedActor);
        return;
      }
    }

    // 2. Clicked open plaza ground -> walk my character to that exact 3D point
    onClearFocusRef.current();

    const b = boundsRef.current;
    const clampedX = clamp(rawXPct, b.minX, b.maxX);
    const clampedY = clamp(rawYPct, b.minY, b.maxY);

    if (!screenPctToGroundXZ(clampedX, clampedY, camera, _hitPoint)) return;

    const myActor = actorsRef.current.find((a) => a.isMe);
    if (myActor) {
      const myEntry = entriesRef.current.get(myActor.key);
      if (myEntry) {
        myEntry.sim.tx = _hitPoint.x;
        myEntry.sim.tz = _hitPoint.z;
        myEntry.sim.txPct = clampedX;
        myEntry.sim.tyPct = clampedY;
        myEntry.sim.walking = true;
        myEntry.sim.waitMs = 0;
      }
    }

    const ring = ringMeshRef.current;
    if (ring) {
      ring.position.set(_hitPoint.x, 0.025, _hitPoint.z);
      ring.scale.set(0.65, 1, 0.65);
      ring.visible = true;
      ringAnimRef.current = { active: true, t: 0 };
    }
  };

  const handleSelectFromTag = (actor: PlazaActor) => {
    const entry = entriesRef.current.get(actor.key);
    if (entry) {
      entry.sim.bounceV = 3.4;
      entry.sim.idleYaw = 0;
    }
    onSelectActor(actor);
  };

  // Graceful 2D fallback if WebGL is disabled in the browser
  if (webglUnavailable) {
    return (
      <div className="absolute inset-0 z-10 flex items-end justify-center pb-8 px-4 pointer-events-none">
        <div className="flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
          {actors.map((actor) => (
            <button
              key={actor.key}
              type="button"
              onClick={() => onSelectActor(actor)}
              className="flex flex-col items-center gap-1 bg-[#FFFDF6]/95 border-2 border-[#E5D9B8] rounded-2xl px-2 py-1.5 shadow-sm"
            >
              <AvatarBadge avatar={actor.avatar} size={30} />
              <span className="text-[9.5px] font-bold text-[#4A3B2C] whitespace-nowrap">
                {actor.senderType === 'king' ? `👑 ${actor.name}` : actor.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onClick={handleStageClick}
      className="absolute inset-0 z-10 cursor-pointer select-none overflow-hidden"
    >
      {/* Isolated Three.js Transparent WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        aria-label="3D 광장 캐릭터 무대"
        className="absolute inset-0 pointer-events-none"
      />

      {/* Compact Pixel-Locked 3D Nameplates (scales neatly for 26+ students) */}
      {actors.map((actor) => {
        const isKing = actor.senderType === 'king';
        return (
          <div
            key={`tag_${actor.key}`}
            ref={(el) => {
              nameTagElsRef.current[actor.key] = el;
            }}
            style={{ left: 0, top: 0, transform: 'translate3d(-9999px, -9999px, 0)', willChange: 'transform' }}
            className="absolute pointer-events-auto"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectFromTag(actor);
              }}
              title={`${actor.name} (${actor.subtitle})`}
              className={`px-1.5 py-[1px] rounded-full text-[9.5px] font-bold leading-tight whitespace-nowrap shadow-xs border transition-transform hover:scale-105 ${
                isKing
                  ? 'bg-[#FFF5CC] border-[#E8B63E] text-[#6E4906]'
                  : actor.isMe
                  ? 'bg-[#46A87C] border-[#2E7D58] text-white'
                  : isNightScene
                  ? 'bg-[#1D2548]/95 border-[#5B6FA8] text-[#EEF3FF]'
                  : 'bg-[#FFFDF6]/95 border-[#E5D9B8] text-[#4A3B2C]'
              }`}
            >
              {isKing ? `👑 ${actor.name}` : actor.name}
            </button>
          </div>
        );
      })}

      {/* Pixel-Locked 3D Speech Bubbles */}
      {actors.map((actor) => {
        const bubbleText = activeBubbles[actor.key];
        if (!bubbleText) return null;
        return (
          <div
            key={`bubble_${actor.key}`}
            ref={(el) => {
              bubbleElsRef.current[actor.key] = el;
            }}
            style={{ left: 0, top: 0, transform: 'translate3d(-9999px, -9999px, 0)', willChange: 'transform' }}
            className="absolute pointer-events-none max-w-[165px] sm:max-w-[200px]"
          >
            <div className="relative rounded-2xl bg-[#FFFDF6] border-2 border-[#E5D9B8] px-2.5 py-1.5 shadow-md text-[11px] font-bold text-[#4A3B2C] leading-snug break-words text-center">
              {bubbleText}
              <span
                aria-hidden="true"
                className="absolute left-1/2 -bottom-[6px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#FFFDF6] border-r-2 border-b-2 border-[#E5D9B8]"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
