import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  FacePatternType,
  NetFaceSpec,
  OrthoViewAxis,
  SolidKind,
  Vec3,
} from '../types/spatial';

let cachedSoftwareGl: boolean | null = null;

export function isSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      gpu,
    );
  } catch {
    cachedSoftwareGl = true;
  }
  return cachedSoftwareGl;
}

export function createDraftingLights(scene: THREE.Scene): void {
  const hemi = new THREE.HemisphereLight(0xf8fbff, 0xd8d1c5, 0.95);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfffbf2, 1.35);
  key.position.set(6, 9, 7);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xdbeafe, 0.55);
  fill.position.set(-7, 4, -5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffffff, 0.35);
  rim.position.set(0, -5, -6);
  scene.add(rim);
}

export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return envTex;
}

export function createContactShadowPlane(radius = 3.2): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 23, 26, 0.20)');
  grad.addColorStop(0.6, 'rgba(20, 23, 26, 0.07)');
  grad.addColorStop(1, 'rgba(20, 23, 26, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      }
    }
  });
}

/**
 * Builds a crisp Swiss architectural 3D polycube assembly with subtle edge wireframes
 * and a cobalt accent cap on the first voxel so orientation reads cleanly.
 */
export function buildPolycubeGroup(voxels: Vec3[]): THREE.Group {
  const group = new THREE.Group();
  const unitGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
  const edgeGeo = new THREE.EdgesGeometry(unitGeo, 15);

  const clayMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.52,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.34,
    metalness: 0.12,
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1e242b });
  const accentEdgeMat = new THREE.LineBasicMaterial({ color: 0x0f172a });

  // Fit scale so assembly sits nicely inside radius ~2.1
  let maxDist = 1;
  for (const [x, y, z] of voxels) {
    maxDist = Math.max(maxDist, Math.hypot(x, y, z) + 0.6);
  }
  const scale = Math.min(0.82, 2.0 / maxDist);

  voxels.forEach(([x, y, z], idx) => {
    const isAnchor = idx === 0;
    const cube = new THREE.Mesh(unitGeo, isAnchor ? accentMat : clayMat);
    cube.position.set(x, y, z);
    const edges = new THREE.LineSegments(
      edgeGeo,
      isAnchor ? accentEdgeMat : edgeMat,
    );
    cube.add(edges);
    group.add(cube);
  });

  group.scale.setScalar(scale);
  return group;
}

/**
 * Builds a stepped architectural voxel block on a recessed plinth with a 3D cobalt viewing arrow
 * pointing along the requested orthographic projection axis.
 */
export function buildOrthoVoxelGroup(
  voxels: Vec3[],
  gridSize: number,
  axis: OrthoViewAxis,
): THREE.Group {
  const root = new THREE.Group();
  const half = (gridSize - 1) / 2;

  const blockGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
  const edgeGeo = new THREE.EdgesGeometry(blockGeo, 15);
  const blockMat = new THREE.MeshStandardMaterial({
    color: 0xf3efe6,
    roughness: 0.56,
    metalness: 0.04,
  });
  const topHighlightMat = new THREE.MeshStandardMaterial({
    color: 0xe6e1d5,
    roughness: 0.48,
    metalness: 0.05,
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x181c20 });

  for (const [x, y, z] of voxels) {
    const isTop = y === gridSize - 1;
    const mesh = new THREE.Mesh(
      blockGeo,
      isTop ? topHighlightMat : blockMat,
    );
    mesh.position.set(x - half, y - half, z - half);
    mesh.add(new THREE.LineSegments(edgeGeo, edgeMat));
    root.add(mesh);
  }

  // Grounded drafting plinth plate below y = -half - 0.52
  const plinthGeo = new THREE.BoxGeometry(
    gridSize + 0.4,
    0.1,
    gridSize + 0.4,
  );
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0xe2ddd2,
    roughness: 0.85,
    metalness: 0.02,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.set(0, -half - 0.56, 0);
  plinth.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(plinthGeo, 15),
      new THREE.LineBasicMaterial({ color: 0x9ca3af }),
    ),
  );
  root.add(plinth);

  // Blueprint cobalt viewing arrow indicating the orthographic projection direction
  const arrowGroup = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.3,
    metalness: 0.15,
  });
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.9, 16),
    arrowMat,
  );
  shaft.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 16), arrowMat);
  head.position.y = -0.15;
  head.rotation.x = Math.PI;
  arrowGroup.add(shaft, head);

  const offset = gridSize * 0.5 + 1.05;
  if (axis === 'front') {
    // Arrow positioned on +Z pointing toward -Z
    arrowGroup.position.set(0, -half + 0.3, offset);
    arrowGroup.rotation.x = Math.PI / 2;
  } else if (axis === 'right') {
    // Arrow positioned on +X pointing toward -X
    arrowGroup.position.set(offset, -half + 0.3, 0);
    arrowGroup.rotation.z = -Math.PI / 2;
  } else {
    // Top view: positioned on +Y pointing down toward -Y
    arrowGroup.position.set(0, offset + 0.1, 0);
  }
  root.add(arrowGroup);

  const scale = gridSize === 3 ? 0.78 : 0.62;
  root.scale.setScalar(scale);
  return root;
}

function createSolidGeometry(solidKind: SolidKind): THREE.BufferGeometry {
  switch (solidKind) {
    case 'cube':
      return new THREE.BoxGeometry(2.1, 2.1, 2.1);
    case 'pyramid': {
      const g = new THREE.ConeGeometry(1.55, 2.35, 4);
      g.rotateY(Math.PI / 4);
      return g;
    }
    case 'cylinder':
      return new THREE.CylinderGeometry(1.12, 1.12, 2.35, 40);
    case 'cone':
      return new THREE.ConeGeometry(1.25, 2.45, 40);
    case 'triangular_prism': {
      const g = new THREE.CylinderGeometry(1.35, 1.35, 2.45, 3);
      g.rotateY(Math.PI / 6);
      return g;
    }
    case 'l_prism': {
      const shape = new THREE.Shape();
      shape.moveTo(-1.05, -1.05);
      shape.lineTo(1.05, -1.05);
      shape.lineTo(1.05, -0.1);
      shape.lineTo(-0.1, -0.1);
      shape.lineTo(-0.1, 1.05);
      shape.lineTo(-1.05, 1.05);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: 1.8,
        bevelEnabled: false,
      });
      g.center();
      return g;
    }
  }
}

export interface CrossSectionRig {
  root: THREE.Group;
  upperHalf: THREE.Group;
  lowerHalf: THREE.Group;
  planeMesh: THREE.Group;
  normal: THREE.Vector3;
  setSplit: (amount: number) => void;
}

/**
 * Builds a 3D solid bisected by a translucent blueprint cutting plane.
 * Supports smooth split separation along the plane normal during post-trial proof!
 */
export function buildCrossSectionRig(
  solidKind: SolidKind,
  planeNormal: Vec3,
  planeConstant: number,
  planeVisualPos: Vec3,
  planeVisualEuler: Vec3,
): CrossSectionRig {
  const root = new THREE.Group();
  const n = new THREE.Vector3(...planeNormal).normalize();

  // Two opposing clipping planes to split the solid cleanly during verification
  const clipUpper = new THREE.Plane(n.clone(), -planeConstant);
  const clipLower = new THREE.Plane(n.clone().negate(), planeConstant);

  const geoUpper = createSolidGeometry(solidKind);
  const geoLower = createSolidGeometry(solidKind);

  const makeSolidMat = (clip: THREE.Plane, isUpper: boolean) =>
    new THREE.MeshStandardMaterial({
      color: isUpper ? 0xf2eee5 : 0xe9e4d9,
      roughness: 0.5,
      metalness: 0.05,
      side: THREE.DoubleSide,
      clippingPlanes: [clip],
      clipShadows: true,
    });

  const makeEdgeMat = (clip: THREE.Plane) =>
    new THREE.LineBasicMaterial({
      color: 0x181c20,
      clippingPlanes: [clip],
    });

  const upperHalf = new THREE.Group();
  const upperMesh = new THREE.Mesh(geoUpper, makeSolidMat(clipUpper, true));
  const upperEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geoUpper, 20),
    makeEdgeMat(clipUpper),
  );
  upperHalf.add(upperMesh, upperEdges);

  const lowerHalf = new THREE.Group();
  const lowerMesh = new THREE.Mesh(geoLower, makeSolidMat(clipLower, false));
  const lowerEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geoLower, 20),
    makeEdgeMat(clipLower),
  );
  lowerHalf.add(lowerMesh, lowerEdges);

  // Blueprint translucent cutting plane with crisp border frame
  const planeMesh = new THREE.Group();
  const sheetGeo = new THREE.PlaneGeometry(3.45, 3.45);
  const sheetMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    transparent: true,
    opacity: 0.24,
    roughness: 0.2,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  const border = new THREE.LineSegments(
    new THREE.EdgesGeometry(sheetGeo),
    new THREE.LineBasicMaterial({ color: 0x1d4ed8 }),
  );
  planeMesh.add(sheet, border);
  planeMesh.position.set(...planeVisualPos);
  planeMesh.rotation.set(...planeVisualEuler);

  // Align plane accurately to normal if needed
  const qAlign = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    n,
  );
  planeMesh.quaternion.copy(qAlign);
  planeMesh.position.copy(n.clone().multiplyScalar(planeConstant));

  root.add(lowerHalf, upperHalf, planeMesh);

  const setSplit = (amount: number) => {
    const offset = amount * 0.85;
    upperHalf.position.copy(n).multiplyScalar(offset);
    lowerHalf.position.copy(n).multiplyScalar(-offset * 0.45);
    // Keep clipping planes attached to each separated half's local geometry
    clipUpper.constant = -planeConstant - offset;
    clipLower.constant = planeConstant - offset * 0.45;
  };

  setSplit(0);

  return {
    root,
    upperHalf,
    lowerHalf,
    planeMesh,
    normal: n,
    setSplit,
  };
}

/**
 * Generates a crisp 2D CanvasTexture for a single cube face pattern for 3D folding proof.
 */
function createFacePatternTexture(
  pattern: FacePatternType,
  rotationQuarter: number,
  accent: boolean,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Background drafting paper
  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(0, 0, size, size);

  // Crisp inner border
  ctx.strokeStyle = '#14171A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const ink = accent ? '#1D4ED8' : '#14171A';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate((rotationQuarter * Math.PI) / 2);
  ctx.translate(-size / 2, -size / 2);

  if (pattern === 'diagonal') {
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(36, 220);
    ctx.lineTo(220, 36);
    ctx.stroke();
  } else if (pattern === 'circle') {
    ctx.beginPath();
    ctx.arc(128, 128, 58, 0, Math.PI * 2);
    ctx.fill();
  } else if (pattern === 'half') {
    ctx.fillRect(14, 14, size - 28, size / 2 - 14);
  } else if (pattern === 'corner') {
    ctx.beginPath();
    ctx.moveTo(16, 16);
    ctx.lineTo(156, 16);
    ctx.lineTo(16, 156);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'cross') {
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(128, 42);
    ctx.lineTo(128, 214);
    ctx.moveTo(42, 128);
    ctx.lineTo(214, 128);
    ctx.stroke();
  } else if (pattern === 'bars') {
    ctx.fillRect(54, 34, 34, 188);
    ctx.fillRect(168, 34, 34, 188);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface FoldingNetRig {
  root: THREE.Group;
  setFold: (progress: number) => void; // 0 = flat 2D net, 1 = closed 3D cube
}

/**
 * Builds an articulated 3D cube net whose 6 faces fold smoothly around their real crease hinges!
 */
export function buildAnimatedFoldingNetRig(faces: NetFaceSpec[]): FoldingNetRig {
  const root = new THREE.Group();
  const byCoord = new Map<string, NetFaceSpec>();
  for (const f of faces) byCoord.set(`${f.gx},${f.gy}`, f);

  const visited = new Set<number>();
  const hinges: { pivot: THREE.Group; axis: 'x' | 'y'; sign: number }[] = [];

  const faceGeo = new THREE.BoxGeometry(0.99, 0.99, 0.04);
  const backMat = new THREE.MeshStandardMaterial({
    color: 0xe5e0d5,
    roughness: 0.7,
    metalness: 0.02,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.6,
  });

  function createFaceMesh(spec: NetFaceSpec): THREE.Mesh {
    const tex = createFacePatternTexture(
      spec.pattern,
      spec.rotationQuarter,
      spec.accent,
    );
    const frontMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.45,
      metalness: 0.02,
    });
    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
    return new THREE.Mesh(faceGeo, [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      backMat,
    ]);
  }

  function buildNode(spec: NetFaceSpec): THREE.Group {
    visited.add(spec.id);
    const holder = new THREE.Group();
    holder.add(createFaceMesh(spec));

    const dirs: {
      dx: number;
      dy: number;
      pivotOffset: Vec3;
      childOffset: Vec3;
      axis: 'x' | 'y';
      sign: number;
    }[] = [
      // Right (+gx): hinge at x=+0.5, rotates around Y by -90° so it folds backward (-Z)
      {
        dx: 1,
        dy: 0,
        pivotOffset: [0.5, 0, 0],
        childOffset: [0.5, 0, 0],
        axis: 'y',
        sign: -1,
      },
      // Left (-gx): hinge at x=-0.5, rotates around Y by +90°
      {
        dx: -1,
        dy: 0,
        pivotOffset: [-0.5, 0, 0],
        childOffset: [-0.5, 0, 0],
        axis: 'y',
        sign: 1,
      },
      // Down (+gy in 2D SVG = -Y in 3D): hinge at y=-0.5, rotates around X by -90°
      {
        dx: 0,
        dy: 1,
        pivotOffset: [0, -0.5, 0],
        childOffset: [0, -0.5, 0],
        axis: 'x',
        sign: -1,
      },
      // Up (-gy in 2D SVG = +Y in 3D): hinge at y=+0.5, rotates around X by +90°
      {
        dx: 0,
        dy: -1,
        pivotOffset: [0, 0.5, 0],
        childOffset: [0, 0.5, 0],
        axis: 'x',
        sign: 1,
      },
    ];

    for (const d of dirs) {
      const nb = byCoord.get(`${spec.gx + d.dx},${spec.gy + d.dy}`);
      if (!nb || visited.has(nb.id)) continue;

      const pivot = new THREE.Group();
      pivot.position.set(...d.pivotOffset);
      const childHolder = buildNode(nb);
      childHolder.position.set(...d.childOffset);
      pivot.add(childHolder);
      holder.add(pivot);
      hinges.push({ pivot, axis: d.axis, sign: d.sign });
    }

    return holder;
  }

  const netRoot = buildNode(faces[0]);
  // Center the folded cube around origin (root face lies at z = +0.5 when folded)
  const container = new THREE.Group();
  container.add(netRoot);
  root.add(container);

  const setFold = (progress: number) => {
    const t = Math.max(0, Math.min(1, progress));
    const angle = t * (Math.PI / 2);
    for (const h of hinges) {
      if (h.axis === 'x') h.pivot.rotation.x = h.sign * angle;
      else h.pivot.rotation.y = h.sign * angle;
    }
    // Smoothly keep cube centered as it closes around z = -0.5
    container.position.set(0, 0, 0.5 * t);
  };

  setFold(0.35);

  return { root, setFold };
}

// =========================================================================
// Singleton Offscreen Thumbnail Renderer for Mental Rotation 3D Candidates
// Prevents creating >2 WebGL contexts across the entire application lifecycle
// =========================================================================
interface SnapshotContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  envTex: THREE.Texture;
}

let snapshotCtx: SnapshotContext | null = null;

function getSnapshotContext(): SnapshotContext {
  if (snapshotCtx) return snapshotCtx;
  const sw = isSoftwareWebGL();
  const renderer = new THREE.WebGLRenderer({
    antialias: !sw,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(320, 220);
  renderer.setPixelRatio(sw ? 1 : 2);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;
  createDraftingLights(scene);

  const camera = new THREE.PerspectiveCamera(34, 320 / 220, 0.1, 50);
  camera.position.set(0, 0.4, 7.6);
  camera.lookAt(0, 0, 0);

  snapshotCtx = { renderer, scene, camera, envTex };
  return snapshotCtx;
}

const thumbCache = new Map<string, string>();

export function renderPolycubeThumbnail(
  cacheKey: string,
  voxels: Vec3[],
  eulerRad: Vec3,
): string {
  const hit = thumbCache.get(cacheKey);
  if (hit) return hit;

  const ctx = getSnapshotContext();
  const group = buildPolycubeGroup(voxels);
  group.rotation.set(eulerRad[0], eulerRad[1], eulerRad[2]);
  ctx.scene.add(group);
  ctx.renderer.render(ctx.scene, ctx.camera);
  const dataUrl = ctx.renderer.domElement.toDataURL('image/png');
  ctx.scene.remove(group);
  disposeObject3D(group);

  if (thumbCache.size > 80) {
    const firstKey = thumbCache.keys().next().value;
    if (firstKey) thumbCache.delete(firstKey);
  }
  thumbCache.set(cacheKey, dataUrl);
  return dataUrl;
}
