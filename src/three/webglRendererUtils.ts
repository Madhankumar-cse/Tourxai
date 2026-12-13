import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface StudioRendererSetup {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  pmremTexture: THREE.Texture;
  dispose: () => void;
}

/**
 * Initializes a physically calibrated Three.js WebGLRenderer following TourX AI's
 * Tamil Nadu sandstone/ivory/teal palette and software-WebGL safety guard.
 */
export function createStudioRenderer(
  container: HTMLElement,
  opts?: { alpha?: boolean }
): StudioRendererSetup {
  const probe = (() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  })();

  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !probe,
    alpha: Boolean(opts?.alpha),
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(probe ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !probe;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const pmremTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  pmremGenerator.dispose();

  return {
    renderer,
    isSoftwareGl: probe,
    pmremTexture: pmremTarget.texture,
    dispose: () => {
      pmremTarget.dispose();
      renderer.dispose();
    },
  };
}

/**
 * Software-WebGL-safe GPU command completion fence scheduler (never setTimeout right after render).
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void
): number {
  try {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          return window.setTimeout(poll, 5);
        }
        if (sync) gl.deleteSync(sync);
        return window.setTimeout(cb, 80);
      };
      return window.setTimeout(poll, 5);
    }
  } catch {
    // Fallback if WebGL1 context lacks fenceSync
  }
  return window.setTimeout(cb, 80);
}

/**
 * Generates a subtle procedural sandstone / cartographic grid CanvasTexture (zero external 404s).
 */
export function createCartographicGridTexture(
  renderer: THREE.WebGLRenderer
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EAE2D3';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(13, 59, 56, 0.09)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

/**
 * Recursively disposes Three.js geometries, materials, and textures across Mesh, Points, and Line nodes.
 */
export function disposeObject3DTree(root: THREE.Object3D): void {
  const disposeMaterial = (m: THREE.Material | null | undefined) => {
    if (!m) return;
    const matAny = m as THREE.MeshStandardMaterial & {
      map?: THREE.Texture | null;
      normalMap?: THREE.Texture | null;
      roughnessMap?: THREE.Texture | null;
      metalnessMap?: THREE.Texture | null;
      emissiveMap?: THREE.Texture | null;
      alphaMap?: THREE.Texture | null;
      aoMap?: THREE.Texture | null;
    };
    matAny.map?.dispose();
    matAny.normalMap?.dispose();
    matAny.roughnessMap?.dispose();
    matAny.metalnessMap?.dispose();
    matAny.emissiveMap?.dispose();
    matAny.alphaMap?.dispose();
    matAny.aoMap?.dispose();
    m.dispose();
  };

  root.traverse((obj) => {
    const renderable = obj as THREE.Mesh | THREE.Points | THREE.Line;
    if (
      (obj as THREE.Mesh).isMesh ||
      (obj as THREE.Points).isPoints ||
      (obj as THREE.Line).isLine
    ) {
      renderable.geometry?.dispose();
      const mats = Array.isArray(renderable.material)
        ? renderable.material
        : [renderable.material];
      for (const m of mats) {
        disposeMaterial(m);
      }
    }
  });
}

