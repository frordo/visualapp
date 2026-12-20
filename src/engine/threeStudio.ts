import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  FacePatternType,
  NetFaceSpec,
  OctagonMoveSpec,
  OrthoViewAxis,
  PerspectiveLandmark,
  RollDir,
  RollingCubeFaceState,
  SolidKind,
  Vec3,
} from '../types/spatial';
import { OCTAGON_MOVE_META } from './generators/octagonFlip';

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
  grad.addColorStop(0, 'rgba(20, 23, 26, 0.18)');
  grad.addColorStop(0.6, 'rgba(20, 23, 26, 0.06)');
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
 * Builds a crisp Swiss architectural 3D polycube assembly.
 * In Tier 1-2, showAnchorCube highlights the origin voxel in blueprint cobalt;
 * in Tier 3-4, all voxels are uniform ceramic to enforce pure structural chirality.
 */
export function buildPolycubeGroup(
  voxels: Vec3[],
  showAnchorCube = true,
): THREE.Group {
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

  let maxDist = 1;
  for (const [x, y, z] of voxels) {
    maxDist = Math.max(maxDist, Math.hypot(x, y, z) + 0.65);
  }
  const scale = Math.min(0.8, 2.05 / maxDist);

  voxels.forEach(([x, y, z], idx) => {
    const isAnchor = showAnchorCube && idx === 0;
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
    arrowGroup.position.set(0, -half + 0.3, offset);
    arrowGroup.rotation.x = Math.PI / 2;
  } else if (axis === 'right') {
    arrowGroup.position.set(offset, -half + 0.3, 0);
    arrowGroup.rotation.z = -Math.PI / 2;
  } else {
    arrowGroup.position.set(0, offset + 0.1, 0);
  }
  root.add(arrowGroup);

  const scale = gridSize <= 3 ? 0.78 : gridSize === 4 ? 0.62 : 0.5;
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
      return new THREE.CylinderGeometry(1.12, 1.12, 2.35, 44);
    case 'cone':
      return new THREE.ConeGeometry(1.25, 2.45, 44);
    case 'triangular_prism': {
      const g = new THREE.CylinderGeometry(1.35, 1.35, 2.45, 3);
      g.rotateY(Math.PI / 6);
      return g;
    }
    case 'octahedron': {
      const g = new THREE.OctahedronGeometry(1.55, 0);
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
        depth: 1.85,
        bevelEnabled: false,
      });
      g.center();
      return g;
    }
    case 'hollow_cube': {
      const outer = new THREE.Shape();
      outer.moveTo(-1.05, -1.05);
      outer.lineTo(1.05, -1.05);
      outer.lineTo(1.05, 1.05);
      outer.lineTo(-1.05, 1.05);
      outer.closePath();

      const hole = new THREE.Path();
      hole.moveTo(-0.55, -0.55);
      hole.lineTo(-0.55, 0.55);
      hole.lineTo(0.55, 0.55);
      hole.lineTo(0.55, -0.55);
      hole.closePath();
      outer.holes.push(hole);

      const g = new THREE.ExtrudeGeometry(outer, {
        depth: 2.1,
        bevelEnabled: false,
      });
      g.center();
      return g;
    }
  }
}

/**
 * Computes exact triangle-plane intersection segments for any BufferGeometry against plane (n · p = d).
 * Returns both raw 3D segment pairs (for exact wireframe contour on any non-convex solid)
 * and a filled 3D polygon cap mesh for convex solids!
 */
function buildIntersectionCapAndContour(
  geometry: THREE.BufferGeometry,
  n: THREE.Vector3,
  d: number,
  isConvex: boolean,
): { contourLine: THREE.LineSegments; capMesh: THREE.Mesh | null } {
  const posAttr = geometry.attributes.position;
  const indexAttr = geometry.index;
  const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const segPoints: number[] = [];
  const rawVerts: THREE.Vector3[] = [];
  const eps = 1e-5;

  const readVert = (idx: number, out: THREE.Vector3) => {
    out.set(posAttr.getX(idx), posAttr.getY(idx), posAttr.getZ(idx));
  };

  const intersectEdge = (
    p1: THREE.Vector3,
    d1: number,
    p2: THREE.Vector3,
    d2: number,
  ): THREE.Vector3 | null => {
    if ((d1 > eps && d2 > eps) || (d1 < -eps && d2 < -eps)) return null;
    if (Math.abs(d1 - d2) < eps) return null;
    const t = d1 / (d1 - d2);
    if (t < -eps || t > 1 + eps) return null;
    return new THREE.Vector3().lerpVectors(p1, p2, Math.max(0, Math.min(1, t)));
  };

  for (let i = 0; i < triCount; i++) {
    const i0 = indexAttr ? indexAttr.getX(i * 3) : i * 3;
    const i1 = indexAttr ? indexAttr.getX(i * 3 + 1) : i * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(i * 3 + 2) : i * 3 + 2;
    readVert(i0, vA);
    readVert(i1, vB);
    readVert(i2, vC);

    const dA = n.dot(vA) - d;
    const dB = n.dot(vB) - d;
    const dC = n.dot(vC) - d;

    const hits: THREE.Vector3[] = [];
    const e1 = intersectEdge(vA, dA, vB, dB);
    const e2 = intersectEdge(vB, dB, vC, dC);
    const e3 = intersectEdge(vC, dC, vA, dA);
    for (const h of [e1, e2, e3]) {
      if (!h) continue;
      if (!hits.some((existing) => existing.distanceToSquared(h) < 1e-6)) {
        hits.push(h);
      }
    }

    if (hits.length === 2) {
      segPoints.push(
        hits[0].x,
        hits[0].y,
        hits[0].z,
        hits[1].x,
        hits[1].y,
        hits[1].z,
      );
      rawVerts.push(hits[0], hits[1]);
    }
  }

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(segPoints, 3),
  );
  const contourLine = new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({
      color: 0x1d4ed8,
      depthTest: true,
    }),
  );

  // Build filled solid cap for convex solids by ordering intersection points radially in plane basis
  let capMesh: THREE.Mesh | null = null;
  if (isConvex && rawVerts.length >= 3) {
    // Deduplicate vertices
    const unique: THREE.Vector3[] = [];
    for (const v of rawVerts) {
      if (!unique.some((u) => u.distanceToSquared(v) < 1e-4)) {
        unique.push(v);
      }
    }
    if (unique.length >= 3) {
      const centroid = new THREE.Vector3();
      for (const u of unique) centroid.add(u);
      centroid.divideScalar(unique.length);

      // Build orthonormal basis (uAxis, vAxis) on the plane
      const upRef =
        Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const uAxis = new THREE.Vector3().crossVectors(upRef, n).normalize();
      const vAxis = new THREE.Vector3().crossVectors(n, uAxis).normalize();

      const projected = unique
        .map((pt) => {
          const rel = pt.clone().sub(centroid);
          const x = rel.dot(uAxis);
          const y = rel.dot(vAxis);
          return { pt, angle: Math.atan2(y, x) };
        })
        .sort((a, b) => a.angle - b.angle);

      const capPositions: number[] = [];
      for (let i = 1; i < projected.length - 1; i++) {
        const p0 = projected[0].pt;
        const p1 = projected[i].pt;
        const p2 = projected[i + 1].pt;
        capPositions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }

      const capGeo = new THREE.BufferGeometry();
      capGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(capPositions, 3),
      );
      capGeo.computeVertexNormals();

      const capMat = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        roughness: 0.35,
        metalness: 0.08,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      capMesh = new THREE.Mesh(capGeo, capMat);
    }
  }

  return { contourLine, capMesh };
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
 * Builds a 3D solid bisected by a crisp blueprint cutting plane.
 * When splitAmount > 0 (verification proof), the two clipped halves separate smoothly along
 * the plane normal and reveal the exact filled solid cobalt cross-section cap!
 */
export function buildCrossSectionRig(
  solidKind: SolidKind,
  planeNormal: Vec3,
  planeConstant: number,
): CrossSectionRig {
  const root = new THREE.Group();
  const n = new THREE.Vector3(...planeNormal).normalize();

  const clipUpper = new THREE.Plane(n.clone(), -planeConstant);
  const clipLower = new THREE.Plane(n.clone().negate(), planeConstant);

  const geoUpper = createSolidGeometry(solidKind);
  const geoLower = createSolidGeometry(solidKind);

  const makeSolidMat = (clip: THREE.Plane, isUpper: boolean) =>
    new THREE.MeshStandardMaterial({
      color: isUpper ? 0xf3efe6 : 0xe9e4d9,
      roughness: 0.52,
      metalness: 0.04,
      side: THREE.DoubleSide,
      clippingPlanes: [clip],
      clipShadows: true,
    });

  const makeEdgeMat = (clip: THREE.Plane) =>
    new THREE.LineBasicMaterial({
      color: 0x181c20,
      clippingPlanes: [clip],
    });

  const isConvex = solidKind !== 'l_prism' && solidKind !== 'hollow_cube';

  const upperHalf = new THREE.Group();
  const upperMesh = new THREE.Mesh(geoUpper, makeSolidMat(clipUpper, true));
  const upperEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geoUpper, 18),
    makeEdgeMat(clipUpper),
  );
  upperHalf.add(upperMesh, upperEdges);

  const lowerHalf = new THREE.Group();
  const lowerMesh = new THREE.Mesh(geoLower, makeSolidMat(clipLower, false));
  const lowerEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geoLower, 18),
    makeEdgeMat(clipLower),
  );
  lowerHalf.add(lowerMesh, lowerEdges);

  // Exact computed cross-section caps attached to each half (revealed during verification split!)
  const lowerProof = buildIntersectionCapAndContour(
    geoLower,
    n,
    planeConstant,
    isConvex,
  );
  const upperProof = buildIntersectionCapAndContour(
    geoUpper,
    n,
    planeConstant,
    isConvex,
  );

  const proofGroupLower = new THREE.Group();
  proofGroupLower.add(lowerProof.contourLine);
  if (lowerProof.capMesh) proofGroupLower.add(lowerProof.capMesh);
  proofGroupLower.visible = false;
  lowerHalf.add(proofGroupLower);

  const proofGroupUpper = new THREE.Group();
  proofGroupUpper.add(upperProof.contourLine);
  if (upperProof.capMesh) proofGroupUpper.add(upperProof.capMesh);
  proofGroupUpper.visible = false;
  upperHalf.add(proofGroupUpper);

  // Crisp translucent blueprint cutting plane (clean border, unobscuring opacity)
  const planeMesh = new THREE.Group();
  const sheetGeo = new THREE.PlaneGeometry(3.25, 3.25);
  const sheetMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    transparent: true,
    opacity: 0.16,
    roughness: 0.25,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  const borderMat = new THREE.LineBasicMaterial({
    color: 0x1d4ed8,
    transparent: true,
    opacity: 0.85,
  });
  const border = new THREE.LineSegments(
    new THREE.EdgesGeometry(sheetGeo),
    borderMat,
  );
  planeMesh.add(sheet, border);

  const qAlign = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    n,
  );
  planeMesh.quaternion.copy(qAlign);
  planeMesh.position.copy(n.clone().multiplyScalar(planeConstant));

  root.add(lowerHalf, upperHalf, planeMesh);

  const setSplit = (amount: number) => {
    const t = Math.max(0, Math.min(1, amount));
    const offset = t * 0.92;
    upperHalf.position.copy(n).multiplyScalar(offset);
    lowerHalf.position.copy(n).multiplyScalar(-offset * 0.45);
    clipUpper.constant = -planeConstant - offset;
    clipLower.constant = planeConstant - offset * 0.45;

    // Reveal filled solid cobalt cross-section cap whenever split > 0.04
    const showCap = t > 0.04;
    proofGroupLower.visible = showCap;
    proofGroupUpper.visible = showCap;

    // Gently fade outer cutting plane glass out when split so the solid cap is unobstructed
    sheetMat.opacity = 0.16 * (1 - t * 0.85);
    borderMat.opacity = 0.85 * (1 - t * 0.7);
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

  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(0, 0, size, size);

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
  } else if (pattern === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(128, 30);
    ctx.lineTo(208, 120);
    ctx.lineTo(156, 120);
    ctx.lineTo(156, 224);
    ctx.lineTo(100, 224);
    ctx.lineTo(100, 120);
    ctx.lineTo(48, 120);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'l_bracket') {
    ctx.fillRect(42, 36, 44, 184);
    ctx.fillRect(42, 176, 172, 44);
  } else if (pattern === 't_mark') {
    ctx.fillRect(36, 40, 184, 42);
    ctx.fillRect(106, 40, 44, 178);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface FoldingNetRig {
  root: THREE.Group;
  setFold: (progress: number) => void;
}

/**
 * Builds an articulated 3D cube net whose 6 faces fold AWAY (-Z) from the viewer
 * so all printed markings stay cleanly on the OUTSIDE of the closed 3D cube!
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
    roughness: 0.72,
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

    // Exact right-handed Three.js rotations so EVERY neighbor folds AWAY into -Z (printed face on OUTSIDE):
    // - Right (+X): rotY(+90°) maps (+0.5, 0, 0) -> (0, 0, -0.5)
    // - Left  (-X): rotY(-90°) maps (-0.5, 0, 0) -> (0, 0, -0.5)
    // - Down  (-Y): rotX(+90°) maps (0, -0.5, 0) -> (0, 0, -0.5)
    // - Up    (+Y): rotX(-90°) maps (0, +0.5, 0) -> (0, 0, -0.5)
    const dirs: {
      dx: number;
      dy: number;
      pivotOffset: Vec3;
      childOffset: Vec3;
      axis: 'x' | 'y';
      sign: number;
    }[] = [
      {
        dx: 1,
        dy: 0,
        pivotOffset: [0.5, 0, 0],
        childOffset: [0.5, 0, 0],
        axis: 'y',
        sign: 1,
      },
      {
        dx: -1,
        dy: 0,
        pivotOffset: [-0.5, 0, 0],
        childOffset: [-0.5, 0, 0],
        axis: 'y',
        sign: -1,
      },
      {
        dx: 0,
        dy: 1,
        pivotOffset: [0, -0.5, 0],
        childOffset: [0, -0.5, 0],
        axis: 'x',
        sign: 1,
      },
      {
        dx: 0,
        dy: -1,
        pivotOffset: [0, 0.5, 0],
        childOffset: [0, 0.5, 0],
        axis: 'x',
        sign: -1,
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
    // Cube closes into z in [-1, 0], so shifting +0.5*t centers the closed cube at origin
    container.position.set(0, 0, 0.5 * t);
  };

  setFold(0.35);

  return { root, setFold };
}

// =========================================================================
// Singleton Offscreen Thumbnail Renderer for Mental Rotation 3D Candidates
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
  showAnchorCube = true,
): string {
  const hit = thumbCache.get(cacheKey);
  if (hit) return hit;

  const ctx = getSnapshotContext();
  const group = buildPolycubeGroup(voxels, showAnchorCube);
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

// =========================================================================
// 8. 3D Perspective Taking Diorama (Hegarty & Waller PTSOT)
// =========================================================================
export function buildPerspectiveDioramaGroup(
  landmarks: PerspectiveLandmark[],
  observerAzimuthDeg: number,
): THREE.Group {
  const root = new THREE.Group();
  // Shift slightly down so tabletop sits cleanly in frame around y=0
  root.position.y = -0.42;

  // Circular drafting compass plinth
  const plinthGeo = new THREE.CylinderGeometry(2.15, 2.22, 0.14, 64);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0xede9df,
    roughness: 0.78,
    metalness: 0.04,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -0.07;
  root.add(plinth);

  const rimRing = new THREE.Mesh(
    new THREE.RingGeometry(2.08, 2.14, 64),
    new THREE.MeshBasicMaterial({
      color: 0x9ca3af,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  rimRing.rotation.x = -Math.PI / 2;
  rimRing.position.y = 0.004;
  root.add(rimRing);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.02, 1.05, 64),
    new THREE.MeshBasicMaterial({
      color: 0xcbc6ba,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.004;
  root.add(innerRing);

  // Subtle compass crosshairs on the tabletop
  const crossGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-2.06, 0.006, 0),
    new THREE.Vector3(2.06, 0.006, 0),
    new THREE.Vector3(0, 0.006, -2.06),
    new THREE.Vector3(0, 0.006, 2.06),
  ]);
  root.add(
    new THREE.LineSegments(
      crossGeo,
      new THREE.LineBasicMaterial({ color: 0xc5c0b4 }),
    ),
  );

  const edgeLineMat = new THREE.LineBasicMaterial({
    color: 0x14171a,
    transparent: true,
    opacity: 0.48,
  });

  // Architectural landmarks (composite multi-part geometry sitting flush on y=0)
  for (const lm of landmarks) {
    const g = new THREE.Group();
    g.position.set(lm.x, 0, lm.z);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(lm.colorHex),
      roughness: 0.42,
      metalness: 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf7f5f0,
      roughness: 0.65,
      metalness: 0.04,
    });

    // Subtle grounded plinth collar for every landmark
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(lm.radius * 1.08, lm.radius * 1.12, 0.06, 24),
      trimMat,
    );
    collar.position.y = 0.03;
    g.add(collar);

    if (lm.kind === 'cylinder') {
      const cylGeo = new THREE.CylinderGeometry(
        lm.radius * 0.92,
        lm.radius * 0.92,
        lm.height - 0.06,
        32,
      );
      const cyl = new THREE.Mesh(cylGeo, bodyMat);
      cyl.position.y = 0.06 + (lm.height - 0.06) * 0.5;
      g.add(cyl);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(lm.radius * 0.96, lm.radius * 0.96, 0.05, 32),
        trimMat,
      );
      cap.position.y = lm.height - 0.02;
      g.add(cap);
    } else if (lm.kind === 'pyramid') {
      const pyrGeo = new THREE.ConeGeometry(lm.radius * 1.25, lm.height - 0.06, 4);
      pyrGeo.rotateY(Math.PI / 4);
      const pyr = new THREE.Mesh(pyrGeo, bodyMat);
      pyr.position.y = 0.06 + (lm.height - 0.06) * 0.5;
      pyr.add(new THREE.LineSegments(new THREE.EdgesGeometry(pyrGeo, 15), edgeLineMat));
      g.add(pyr);
    } else if (lm.kind === 'cube_arch') {
      const w = lm.radius * 1.72;
      const h = lm.height - 0.06;
      const boxGeo = new THREE.BoxGeometry(w, h, w);
      const box = new THREE.Mesh(boxGeo, bodyMat);
      box.position.y = 0.06 + h * 0.5;
      box.add(new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo, 15), edgeLineMat));
      g.add(box);
      const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(w * 1.06, 0.06, w * 1.06),
        trimMat,
      );
      cornice.position.y = lm.height - 0.03;
      g.add(cornice);
    } else if (lm.kind === 'hex_prism') {
      const hexGeo = new THREE.CylinderGeometry(
        lm.radius * 0.98,
        lm.radius * 0.98,
        lm.height - 0.06,
        6,
      );
      const hex = new THREE.Mesh(hexGeo, bodyMat);
      hex.position.y = 0.06 + (lm.height - 0.06) * 0.5;
      hex.add(new THREE.LineSegments(new THREE.EdgesGeometry(hexGeo, 15), edgeLineMat));
      g.add(hex);
    } else {
      // sphere_pedestal
      const pedH = lm.height * 0.52;
      const pedGeo = new THREE.CylinderGeometry(
        lm.radius * 0.58,
        lm.radius * 0.85,
        pedH,
        24,
      );
      const ped = new THREE.Mesh(pedGeo, trimMat);
      ped.position.y = 0.06 + pedH * 0.5;
      g.add(ped);

      const sphereR = Math.min(lm.radius * 0.96, (lm.height - pedH) * 0.52);
      const sph = new THREE.Mesh(new THREE.SphereGeometry(sphereR, 28, 20), bodyMat);
      sph.position.y = 0.06 + pedH + sphereR * 0.88;
      g.add(sph);
    }

    root.add(g);
  }

  // Prominent Cobalt Observer Station A Cone & Sightline Arrow
  const az = (observerAzimuthDeg * Math.PI) / 180;
  const obsRadius = 2.52;
  const obsGroup = new THREE.Group();
  obsGroup.position.set(Math.sin(az) * obsRadius, 0.24, Math.cos(az) * obsRadius);
  obsGroup.lookAt(0, 0.24, 0);

  const obsMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.28,
    metalness: 0.16,
  });

  // Camera lens cone pointing directly toward the board center (+Z in lookAt local frame)
  const coneGeo = new THREE.ConeGeometry(0.24, 0.52, 20);
  coneGeo.rotateX(Math.PI / 2);
  const cone = new THREE.Mesh(coneGeo, obsMat);
  cone.position.z = 0.28;
  obsGroup.add(cone);

  // Camera body housing behind the cone
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.34), obsMat);
  body.position.z = -0.06;
  obsGroup.add(body);

  // Vertical tripod stem down to floor
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 0.32, 12),
    new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.5 }),
  );
  stem.position.set(0, -0.16, -0.06);
  obsGroup.add(stem);

  // Sightline dashed guide beam on the tabletop from Station A toward center
  const sightPts = [
    new THREE.Vector3(Math.sin(az) * 2.14, 0.02, Math.cos(az) * 2.14),
    new THREE.Vector3(Math.sin(az) * 1.45, 0.02, Math.cos(az) * 1.45),
  ];
  const sightLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(sightPts),
    new THREE.LineBasicMaterial({ color: 0x1d4ed8 }),
  );
  root.add(sightLine);
  root.add(obsGroup);

  return root;
}

// =========================================================================
// 9. 3D Interlocking Block Assembly Rig (Carved Cavity + Sliding Complement)
// =========================================================================
export interface BlockAssemblyRig {
  root: THREE.Group;
  setAssembly: (progress: number, showPiece: boolean) => void;
}

export function buildBlockAssemblyRig(
  bounds: Vec3,
  baseVoxels: Vec3[],
  pieceVoxels: Vec3[],
  pieceInitialEulerRad: Vec3,
): BlockAssemblyRig {
  const root = new THREE.Group();
  const [W, H, D] = bounds;
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2;
  const cz = (D - 1) / 2;

  const blockGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
  const edgeGeo = new THREE.EdgesGeometry(blockGeo, 15);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.45,
    metalness: 0.04,
  });
  const pieceMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.34,
    metalness: 0.12,
  });
  const baseEdgeMat = new THREE.LineBasicMaterial({ color: 0x14171a });
  const pieceEdgeMat = new THREE.LineBasicMaterial({ color: 0x0f172a });

  const baseGroup = new THREE.Group();
  for (const [x, y, z] of baseVoxels) {
    const mesh = new THREE.Mesh(blockGeo, baseMat);
    mesh.position.set(x - cx, y - cy, z - cz);
    mesh.add(new THREE.LineSegments(edgeGeo, baseEdgeMat));
    baseGroup.add(mesh);
  }
  root.add(baseGroup);

  // Subtle dashed blueprint bounding frame of the complete W×H×D prism
  const frameGeo = new THREE.EdgesGeometry(
    new THREE.BoxGeometry(W + 0.02, H + 0.02, D + 0.02),
  );
  const frameMat = new THREE.LineDashedMaterial({
    color: 0x1d4ed8,
    dashSize: 0.14,
    gapSize: 0.09,
    transparent: true,
    opacity: 0.55,
  });
  const frameLines = new THREE.LineSegments(frameGeo, frameMat);
  frameLines.computeLineDistances();
  root.add(frameLines);

  // Complement piece centered around its own centroid so rotation looks crisp during proof
  let pcx = 0;
  let pcy = 0;
  let pcz = 0;
  for (const [x, y, z] of pieceVoxels) {
    pcx += x - cx;
    pcy += y - cy;
    pcz += z - cz;
  }
  pcx /= pieceVoxels.length;
  pcy /= pieceVoxels.length;
  pcz /= pieceVoxels.length;

  const pieceGroup = new THREE.Group();
  for (const [x, y, z] of pieceVoxels) {
    const mesh = new THREE.Mesh(blockGeo, pieceMat);
    mesh.position.set(x - cx - pcx, y - cy - pcy, z - cz - pcz);
    mesh.add(new THREE.LineSegments(edgeGeo, pieceEdgeMat));
    pieceGroup.add(mesh);
  }
  root.add(pieceGroup);

  const solvedPos = new THREE.Vector3(pcx, pcy, pcz);
  const explodedPos = new THREE.Vector3(pcx + 1.55, pcy + 1.25, pcz + 1.55);
  const qStart = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(...pieceInitialEulerRad, 'XYZ'),
  );
  const qSolved = new THREE.Quaternion(); // identity = locked inside cavity
  const qTemp = new THREE.Quaternion();

  const scale = Math.max(W, H, D) >= 3 ? 0.72 : 0.85;
  root.scale.setScalar(scale);

  const setAssembly = (progress: number, showPiece: boolean) => {
    pieceGroup.visible = showPiece;
    const t = Math.max(0, Math.min(1, progress));
    // Smooth ease-in-out cubic
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    // Rotate into alignment in first 65% of animation, slide cleanly into cavity across full range
    const rotT = Math.min(1, ease / 0.65);
    qTemp.copy(qStart).slerp(qSolved, rotT);
    pieceGroup.quaternion.copy(qTemp);
    pieceGroup.position.lerpVectors(explodedPos, solvedPos, ease);
  };

  setAssembly(0, false);

  return { root, setAssembly };
}

// =========================================================================
// 10. Octagon Flip & Turn Rig (Vsauce "Magic Octagon" 3D Plaque)
// =========================================================================
function createOctagonFaceTexture(
  side: 'front' | 'back',
  arrowAngleDeg: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const isFront = side === 'front';
  ctx.fillStyle = isFront ? '#FAF8F2' : '#1E242B';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric technical drafting ring
  ctx.strokeStyle = isFront ? '#D6D2C7' : '#39424E';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 178, 0, Math.PI * 2);
  ctx.stroke();

  // 8 subtle compass ticks at 45° increments
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * 165, cy - Math.cos(a) * 165);
    ctx.lineTo(cx + Math.sin(a) * 192, cy - Math.cos(a) * 192);
    ctx.stroke();
  }

  // Bold engraved compass arrow rotated clockwise by arrowAngleDeg from North (up)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((arrowAngleDeg * Math.PI) / 180);
  ctx.fillStyle = isFront ? '#1D4ED8' : '#F7F5F0';
  ctx.beginPath();
  ctx.moveTo(0, -148);
  ctx.lineTo(82, -46);
  ctx.lineTo(32, -46);
  ctx.lineTo(32, 132);
  ctx.lineTo(-32, 132);
  ctx.lineTo(-32, -46);
  ctx.lineTo(-82, -46);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface OctagonFlipRig {
  root: THREE.Group;
  setStepProgress: (stepFloat: number) => void;
}

export function buildOctagonFlipRig(
  frontStartAngleDeg: number,
  backAfterHorizFlipAngleDeg: number,
  moves: OctagonMoveSpec[],
): OctagonFlipRig {
  const root = new THREE.Group();
  const coinGroup = new THREE.Group();
  root.add(coinGroup);

  // Regular octagon shape in XY plane (flat edges aligned at N/E/S/W/diagonals)
  const r = 1.56;
  const octShape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) octShape.moveTo(x, y);
    else octShape.lineTo(x, y);
  }
  octShape.closePath();

  const thickness = 0.26;
  const extrudeGeo = new THREE.ExtrudeGeometry(octShape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  extrudeGeo.translate(0, 0, -thickness / 2);

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xc2b8a3,
    roughness: 0.34,
    metalness: 0.32,
  });
  const bodyMesh = new THREE.Mesh(extrudeGeo, rimMat);
  bodyMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(extrudeGeo, 20),
      new THREE.LineBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.55 }),
    ),
  );
  coinGroup.add(bodyMesh);

  // Octagonal face disc geometry with clean planar UVs in [0,1]^2
  const makeOctFaceGeo = () => {
    const geo = new THREE.CircleGeometry(r * 0.96, 8);
    geo.rotateZ(Math.PI / 8);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / (r * 2) + 0.5, pos.getY(i) / (r * 2) + 0.5);
    }
    return geo;
  };

  const frontTex = createOctagonFaceTexture('front', frontStartAngleDeg);
  const frontPlate = new THREE.Mesh(
    makeOctFaceGeo(),
    new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.45,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  frontPlate.position.z = thickness / 2 + 0.032;
  coinGroup.add(frontPlate);

  // Back plate sits at -Z rotated 180° around Y (so a horizontal flip brings it cleanly to +Z at backAfterHorizFlipAngleDeg!)
  const backTex = createOctagonFaceTexture('back', backAfterHorizFlipAngleDeg);
  const backPlate = new THREE.Mesh(
    makeOctFaceGeo(),
    new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.48,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  backPlate.position.z = -(thickness / 2 + 0.032);
  backPlate.rotation.y = Math.PI;
  coinGroup.add(backPlate);

  // Subtle translucent cobalt flip-axis indicator rod (visible only during active 3D flip!)
  const axisRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 4.1, 12),
    new THREE.MeshBasicMaterial({
      color: 0x1d4ed8,
      transparent: true,
      opacity: 0.65,
    }),
  );
  axisRod.visible = false;
  root.add(axisRod);

  const qAccum = new THREE.Quaternion();
  const qPartial = new THREE.Quaternion();
  const axisVec = new THREE.Vector3();
  const upY = new THREE.Vector3(0, 1, 0);

  const setStepProgress = (stepFloat: number) => {
    const clamped = Math.max(0, Math.min(moves.length, stepFloat));
    const fullCount = Math.floor(clamped);
    const frac = clamped - fullCount;

    qAccum.identity();
    for (let i = 0; i < fullCount; i++) {
      const m = OCTAGON_MOVE_META[moves[i].kind];
      axisVec.set(m.axis[0], m.axis[1], m.axis[2]).normalize();
      qPartial.setFromAxisAngle(axisVec, m.angleRad);
      qAccum.premultiply(qPartial);
    }

    if (fullCount < moves.length && frac > 0.001) {
      const active = OCTAGON_MOVE_META[moves[fullCount].kind];
      const ease =
        frac < 0.5 ? 4 * frac * frac * frac : 1 - Math.pow(-2 * frac + 2, 3) / 2;
      axisVec.set(active.axis[0], active.axis[1], active.axis[2]).normalize();
      qPartial.setFromAxisAngle(axisVec, active.angleRad * ease);
      qAccum.premultiply(qPartial);

      // Show flip axis rod when performing an out-of-plane 180° flip
      const isFlip = Math.abs(active.axis[2]) < 0.5;
      axisRod.visible = isFlip;
      if (isFlip) {
        axisRod.quaternion.setFromUnitVectors(upY, axisVec);
      }
    } else {
      axisRod.visible = false;
    }

    coinGroup.quaternion.copy(qAccum);
  };

  setStepProgress(0);

  return { root, setStepProgress };
}

// =========================================================================
// 11. 3D Rolling Cube Tracking Rig (Edge-Over-Edge Physical Tumble)
// =========================================================================
function createDieFaceTexture(pips: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF8F3';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#14171A';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  // Subtle recessed border line
  ctx.strokeStyle = '#DDD9CF';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  const pipCoords: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [
      [0.28, 0.28],
      [0.72, 0.72],
    ],
    3: [
      [0.28, 0.28],
      [0.5, 0.5],
      [0.72, 0.72],
    ],
    4: [
      [0.28, 0.28],
      [0.72, 0.28],
      [0.28, 0.72],
      [0.72, 0.72],
    ],
    5: [
      [0.28, 0.28],
      [0.72, 0.28],
      [0.5, 0.5],
      [0.28, 0.72],
      [0.72, 0.72],
    ],
    6: [
      [0.28, 0.24],
      [0.72, 0.24],
      [0.28, 0.5],
      [0.72, 0.5],
      [0.28, 0.76],
      [0.72, 0.76],
    ],
  };

  ctx.fillStyle = pips === 1 ? '#1D4ED8' : pips === 6 ? '#C2410C' : '#14171A';
  const r = pips === 1 ? 26 : 19;
  for (const [nx, ny] of pipCoords[pips] ?? []) {
    ctx.beginPath();
    ctx.arc(nx * size, ny * size, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface CubeRollingRig {
  root: THREE.Group;
  setStepProgress: (stepFloat: number) => void;
}

export function buildCubeRollingRig(
  gridSize: number,
  pathCells: [number, number][],
  moves: RollDir[],
  initialState: RollingCubeFaceState,
): CubeRollingRig {
  const root = new THREE.Group();
  const half = (gridSize - 1) / 2;

  // Drafting tabletop board
  const boardGeo = new THREE.BoxGeometry(gridSize + 0.4, 0.14, gridSize + 0.4);
  const boardMat = new THREE.MeshStandardMaterial({
    color: 0xece8de,
    roughness: 0.8,
    metalness: 0.03,
  });
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.position.y = -0.07;
  root.add(board);

  // Tile grid lines on y = 0.004
  const gridPts: THREE.Vector3[] = [];
  for (let i = 0; i <= gridSize; i++) {
    const p = i - gridSize / 2;
    gridPts.push(new THREE.Vector3(p, 0.004, -gridSize / 2));
    gridPts.push(new THREE.Vector3(p, 0.004, gridSize / 2));
    gridPts.push(new THREE.Vector3(-gridSize / 2, 0.004, p));
    gridPts.push(new THREE.Vector3(gridSize / 2, 0.004, p));
  }
  root.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(gridPts),
      new THREE.LineBasicMaterial({ color: 0xbcb6a8 }),
    ),
  );

  // Highlight path tiles & goal square
  const tileGeo = new THREE.PlaneGeometry(0.88, 0.88);
  const pathTileMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const goalTileMat = new THREE.MeshBasicMaterial({
    color: 0x1d4ed8,
    transparent: true,
    opacity: 0.24,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const seenTiles = new Set<string>();
  const lastCell = pathCells[pathCells.length - 1];
  for (let i = 0; i < pathCells.length; i++) {
    const [r, c] = pathCells[i];
    const isGoal = i === pathCells.length - 1;
    const key = `${r},${c}`;
    if (!seenTiles.has(key) || isGoal) {
      seenTiles.add(key);
      const tile = new THREE.Mesh(tileGeo, isGoal ? goalTileMat : pathTileMat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(c - half, isGoal ? 0.008 : 0.006, r - half);
      root.add(tile);
    }
  }

  // Bold cobalt path centerline connecting every cell center in order + goal ring
  const ribbonPts = pathCells.map(
    ([r, c]) => new THREE.Vector3(c - half, 0.02, r - half),
  );
  const ribbonLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(ribbonPts),
    new THREE.LineBasicMaterial({ color: 0x1d4ed8 }),
  );
  root.add(ribbonLine);

  // Small directional dots/beads at step joints + prominent goal ring
  const goalRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.38, 28),
    new THREE.MeshBasicMaterial({
      color: 0x1d4ed8,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  goalRing.rotation.x = -Math.PI / 2;
  goalRing.position.set(lastCell[1] - half, 0.015, lastCell[0] - half);
  root.add(goalRing);

  // Numbered 3D Die with exact face material assignment:
  // BoxGeometry order: 0:+X (right), 1:-X (left), 2:+Y (top), 3:-Y (bottom), 4:+Z (front), 5:-Z (back)
  const dieFaces = [
    initialState.right,
    7 - initialState.right,
    initialState.top,
    7 - initialState.top,
    initialState.front,
    7 - initialState.front,
  ];
  const dieMats = dieFaces.map(
    (pips) =>
      new THREE.MeshStandardMaterial({
        map: createDieFaceTexture(pips),
        roughness: 0.42,
        metalness: 0.04,
      }),
  );
  const dieGeo = new THREE.BoxGeometry(0.94, 0.94, 0.94);
  const dieMesh = new THREE.Mesh(dieGeo, dieMats);
  dieMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(dieGeo, 15),
      new THREE.LineBasicMaterial({ color: 0x14171a }),
    ),
  );
  root.add(dieMesh);

  const rollAxisMap: Record<RollDir, THREE.Vector3> = {
    E: new THREE.Vector3(0, 0, -1),
    W: new THREE.Vector3(0, 0, 1),
    S: new THREE.Vector3(1, 0, 0),
    N: new THREE.Vector3(-1, 0, 0),
  };

  const qAccum = new THREE.Quaternion();
  const qStep = new THREE.Quaternion();

  const scale = gridSize >= 5 ? 0.72 : 0.86;
  root.scale.setScalar(scale);
  root.position.y = -0.25;

  const setStepProgress = (stepFloat: number) => {
    const clamped = Math.max(0, Math.min(moves.length, stepFloat));
    const fullCount = Math.floor(clamped);
    const frac = clamped - fullCount;

    qAccum.identity();
    for (let i = 0; i < fullCount; i++) {
      qStep.setFromAxisAngle(rollAxisMap[moves[i]], Math.PI / 2);
      qAccum.premultiply(qStep);
    }

    const [curR, curC] = pathCells[fullCount];
    let x = curC - half;
    let y = 0.47;
    let z = curR - half;

    if (fullCount < moves.length && frac > 0.001) {
      const dir = moves[fullCount];
      const [nextR, nextC] = pathCells[fullCount + 1];
      const dx = nextC - curC;
      const dz = nextR - curR;
      const ease =
        frac < 0.5 ? 2 * frac * frac : 1 - Math.pow(-2 * frac + 2, 2) / 2;
      const theta = ease * (Math.PI / 2);

      // Exact rigid-body edge-over-edge pivot kinematics (zero slip!)
      const horiz = 0.5 * (1 - Math.cos(theta) + Math.sin(theta));
      x = curC - half + dx * horiz;
      z = curR - half + dz * horiz;
      y = 0.47 * (Math.cos(theta) + Math.sin(theta));

      qStep.setFromAxisAngle(rollAxisMap[dir], theta);
      qAccum.premultiply(qStep);
    }

    dieMesh.position.set(x, y, z);
    dieMesh.quaternion.copy(qAccum);
  };

  setStepProgress(0);

  return { root, setStepProgress };
}
