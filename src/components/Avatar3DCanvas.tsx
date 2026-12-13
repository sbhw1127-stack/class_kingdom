import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AvatarProfile } from '../types/kingdom';
import { buildAvatarRig, buildIslandPedestal, type BuiltAvatarRig } from '../three/avatarBuilder';

interface Avatar3DCanvasProps {
  avatar: AvatarProfile;
  cameraPreset: 'full' | 'face';
  bounceTrigger: number;
  className?: string;
}

// Reusable math helpers outside render loop (zero GC churn)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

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

export function Avatar3DCanvas({
  avatar,
  cameraPreset,
  bounceTrigger,
  className = '',
}: Avatar3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rigRef = useRef<BuiltAvatarRig | null>(null);
  const maxAnisoRef = useRef<number>(4);
  const presetRef = useRef<'full' | 'face'>(cameraPreset);
  const transitionActiveRef = useRef<boolean>(false);
  const bounceVelocityRef = useRef<number>(0);
  const bounceHeightRef = useRef<number>(0);

  // Sync camera preset without recreating WebGL renderer
  useEffect(() => {
    presetRef.current = cameraPreset;
    transitionActiveRef.current = true;
  }, [cameraPreset]);

  // Trigger playful jump bounce when user changes style or clicks greet
  useEffect(() => {
    if (bounceTrigger > 0) {
      bounceVelocityRef.current = 3.2;
    }
  }, [bounceTrigger]);

  // Initialize Three.js Scene + Renderer ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 360, container.clientHeight || 360);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    maxAnisoRef.current = maxAniso;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#D9F1F6');
    scene.fog = new THREE.Fog('#D9F1F6', 7.5, 16);
    sceneRef.current = scene;

    // Mandatory studio environment reflection via RoomEnvironment so metallic gold crowns shimmer
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 1.55, 4.15);

    // Warm/Cool 3-Point Cozy Daylight Studio Lighting
    const hemiLight = new THREE.HemisphereLight('#FFFDF5', '#87C46C', 1.15);
    hemiLight.position.set(0, 8, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF5DF', 1.65);
    keyLight.position.set(3.2, 5.2, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#BCEBFF', 0.72);
    rimLight.position.set(-3.2, 3.0, -3.0);
    scene.add(rimLight);

    // Island Meadow Pedestal
    const pedestal = buildIslandPedestal(maxAniso);
    scene.add(pedestal.group);

    // Initial Character Rig
    const initialRig = buildAvatarRig(avatar, maxAniso);
    scene.add(initialRig.root);
    rigRef.current = initialRig;

    // Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.92, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.1;
    controls.maxDistance = 5.8;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    const cancelTransition = () => {
      transitionActiveRef.current = false;
    };
    controls.addEventListener('start', cancelTransition);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Handle WebGL Context Loss gracefully
    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // ResizeObserver for crisp responsive sizing
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    // Animation loop (paced with afterDraw on software WebGL per Three.js skill)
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

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // Smooth camera preset damping
      if (transitionActiveRef.current) {
        if (presetRef.current === 'face') {
          _targetPos.set(0, 1.38, 2.38);
          _targetLook.set(0, 1.24, 0);
        } else {
          _targetPos.set(0, 1.52, 4.1);
          _targetLook.set(0, 0.92, 0);
        }
        const k = 1 - Math.exp(-7 * dt);
        camera.position.lerp(_targetPos, k);
        controls.target.lerp(_targetLook, k);
        if (camera.position.distanceTo(_targetPos) < 0.015) {
          transitionActiveRef.current = false;
        }
      }

      // Cozy idle breathing + wing/arm wave + bounce physics
      const rig = rigRef.current;
      if (rig) {
        if (bounceHeightRef.current > 0 || bounceVelocityRef.current !== 0) {
          bounceHeightRef.current += bounceVelocityRef.current * dt;
          bounceVelocityRef.current -= 14.5 * dt;
          if (bounceHeightRef.current <= 0) {
            bounceHeightRef.current = 0;
            bounceVelocityRef.current = 0;
          }
        }

        const breath = Math.sin(elapsed * 2.4) * 0.018;
        rig.bodyGroup.position.y = bounceHeightRef.current;
        rig.headGroup.rotation.z = Math.sin(elapsed * 1.45) * 0.045;
        rig.headGroup.rotation.x = Math.sin(elapsed * 2.1) * 0.025;
        rig.bodyGroup.scale.set(1 - breath * 0.5, 1 + breath, 1 - breath * 0.5);

        const waveBoost = bounceHeightRef.current > 0.02 ? 0.55 : 0;
        rig.leftArm.rotation.z = Math.sin(elapsed * 2.6) * 0.08 - waveBoost;
        rig.rightArm.rotation.z = -Math.sin(elapsed * 2.6) * 0.08 + waveBoost;
      }

      controls.update();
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
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      scene.remove(pedestal.group);
      pedestal.dispose();
      envTarget.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
    // Mount WebGL renderer once; avatar updates swap only the character group below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild ONLY the character mesh group when avatar properties change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
      rigRef.current = null;
    }
    const nextRig = buildAvatarRig(avatar, maxAnisoRef.current);
    scene.add(nextRig.root);
    rigRef.current = nextRig;
  }, [
    avatar.species,
    avatar.gender,
    avatar.baseColor,
    avatar.eyeSize,
    avatar.eyeShape,
    avatar.noseShape,
    avatar.mouthShape,
    avatar.hairStyle,
    avatar.hairColor,
    avatar.outfitStyle,
    avatar.outfitColor,
    avatar.crownStyle,
    avatar.accessory,
  ]);

  if (webglUnavailable) {
    return (
      <div
        className={`flex items-center justify-center bg-[#D9F1F6] text-[#4A3B2C] text-xs font-medium p-6 text-center ${className}`}
      >
        3D 미리보기를 표시할 수 없는 브라우저 환경이에요. 저장된 프로필 설정은 안전하게 유지됩니다.
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`w-full h-full select-none touch-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="3D 캐릭터 미리보기 (드래그해서 회전)"
    />
  );
}
