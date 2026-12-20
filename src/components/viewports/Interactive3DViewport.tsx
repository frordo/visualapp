import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BlockAssemblyRig,
  buildAnimatedFoldingNetRig,
  buildBlockAssemblyRig,
  buildCrossSectionRig,
  buildCubeRollingRig,
  buildOctagonFlipRig,
  buildOrthoVoxelGroup,
  buildPerspectiveDioramaGroup,
  buildPolycubeGroup,
  createContactShadowPlane,
  createDraftingLights,
  createStudioEnvironment,
  CrossSectionRig,
  CubeRollingRig,
  disposeObject3D,
  FoldingNetRig,
  isSoftwareWebGL,
  OctagonFlipRig,
} from '../../engine/threeStudio';
import {
  NetFaceSpec,
  OctagonMoveSpec,
  OrthoViewAxis,
  PerspectiveLandmark,
  RollDir,
  RollingCubeFaceState,
  SolidKind,
  Vec3,
} from '../../types/spatial';

export type Viewport3DConfig =
  | {
      mode: 'mental_rotation';
      voxels: Vec3[];
      baseEuler: Vec3;
      showAnchorCube: boolean;
      targetQuaternion?: [number, number, number, number];
      proofProgress?: number;
    }
  | {
      mode: 'cross_sections';
      solidKind: SolidKind;
      planeNormal: Vec3;
      planeConstant: number;
      splitAmount?: number;
      snapOrthoToSlice?: boolean;
    }
  | {
      mode: 'orthographic';
      voxels: Vec3[];
      gridSize: number;
      axis: OrthoViewAxis;
      snapOrtho?: boolean;
    }
  | {
      mode: 'cube_folding_proof';
      faces: NetFaceSpec[];
      foldProgress: number;
    }
  | {
      mode: 'perspective_taking';
      landmarks: PerspectiveLandmark[];
      observerAzimuthDeg: number;
      observerElevationDeg: number;
      overviewAzimuthDeg: number;
      snapToObserver: boolean;
    }
  | {
      mode: 'block_assembly';
      bounds: Vec3;
      baseVoxels: Vec3[];
      pieceVoxels: Vec3[];
      pieceInitialEulerRad: Vec3;
      showPiece: boolean;
      assemblyProgress: number;
    }
  | {
      mode: 'octagon_flip';
      frontStartAngleDeg: number;
      backAfterHorizFlipAngleDeg: number;
      moves: OctagonMoveSpec[];
      stepFloat: number;
    }
  | {
      mode: 'cube_rolling';
      gridSize: number;
      pathCells: [number, number][];
      moves: RollDir[];
      initialState: RollingCubeFaceState;
      stepFloat: number;
    };

interface Interactive3DViewportProps {
  config: Viewport3DConfig;
  allowOrbit?: boolean;
  heightClass?: string;
}

const _qStart = new THREE.Quaternion();
const _qEnd = new THREE.Quaternion();
const _qCur = new THREE.Quaternion();
const _targetCamPos = new THREE.Vector3();

function perspectiveOverviewCameraPos(overviewAzimuthDeg: number): THREE.Vector3 {
  const az = (overviewAzimuthDeg * Math.PI) / 180;
  const el = (46 * Math.PI) / 180;
  const R = 7.6;
  return new THREE.Vector3(
    R * Math.cos(el) * Math.sin(az),
    R * Math.sin(el),
    R * Math.cos(el) * Math.cos(az),
  );
}

function perspectiveObserverCameraPos(
  observerAzimuthDeg: number,
  observerElevationDeg: number,
): THREE.Vector3 {
  const az = (observerAzimuthDeg * Math.PI) / 180;
  const el = (observerElevationDeg * Math.PI) / 180;
  const R = 5.4;
  return new THREE.Vector3(
    R * Math.cos(el) * Math.sin(az),
    R * Math.sin(el),
    R * Math.cos(el) * Math.cos(az),
  );
}

export const Interactive3DViewport: React.FC<Interactive3DViewportProps> = ({
  config,
  allowOrbit = false,
  heightClass = 'h-[320px] sm:h-[360px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneStateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    subjectGroup: THREE.Group | null;
    crossSectionRig: CrossSectionRig | null;
    foldingRig: FoldingNetRig | null;
    assemblyRig: BlockAssemblyRig | null;
    octagonRig: OctagonFlipRig | null;
    rollingRig: CubeRollingRig | null;
    requestRender: () => void;
    desiredCamPos: THREE.Vector3 | null;
    isSoftwareGl: boolean;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSw = isSoftwareWebGL();
    const width = Math.max(240, container.clientWidth);
    const height = Math.max(220, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.localClippingEnabled = true;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfaf9f6);
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;
    createDraftingLights(scene);

    const shadowPlane = createContactShadowPlane(3.2);
    shadowPlane.position.y = -2.25;
    scene.add(shadowPlane);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.5, 7.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSw;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 4.0;
    controls.maxDistance = 13.5;
    controls.enabled = allowOrbit;

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const st = sceneStateRef.current;
        let needsAnother = false;

        if (st && st.desiredCamPos) {
          const factor = isSw ? 1 : 1 - Math.exp(-9 * dt);
          camera.position.lerp(st.desiredCamPos, factor);
          camera.lookAt(0, 0, 0);
          if (camera.position.distanceTo(st.desiredCamPos) < 0.03) {
            camera.position.copy(st.desiredCamPos);
            st.desiredCamPos = null;
          } else {
            needsAnother = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || needsAnother) {
            requestRender();
          }
        };

        if (isSw) afterDraw(done);
        else done();
      });
    }

    const onControlsStart = () => {
      if (sceneStateRef.current) {
        sceneStateRef.current.desiredCamPos = null;
      }
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    sceneStateRef.current = {
      renderer,
      scene,
      camera,
      controls,
      subjectGroup: null,
      crossSectionRig: null,
      foldingRig: null,
      assemblyRig: null,
      octagonRig: null,
      rollingRig: null,
      requestRender,
      desiredCamPos: null,
      isSoftwareGl: isSw,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      if (sceneStateRef.current?.subjectGroup) {
        scene.remove(sceneStateRef.current.subjectGroup);
        disposeObject3D(sceneStateRef.current.subjectGroup);
      }
      disposeObject3D(shadowPlane);
      envTex.dispose();
      renderer.dispose();
      sceneStateRef.current = null;
    };
  }, []);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st) return;
    st.controls.enabled = allowOrbit;
  }, [allowOrbit]);

  const geometryKey = JSON.stringify(
    config.mode === 'mental_rotation'
      ? {
          mode: config.mode,
          voxels: config.voxels,
          baseEuler: config.baseEuler,
          showAnchorCube: config.showAnchorCube,
        }
      : config.mode === 'cross_sections'
        ? {
            mode: config.mode,
            solidKind: config.solidKind,
            planeNormal: config.planeNormal,
            planeConstant: config.planeConstant,
          }
        : config.mode === 'orthographic'
          ? {
              mode: config.mode,
              voxels: config.voxels,
              gridSize: config.gridSize,
              axis: config.axis,
            }
          : config.mode === 'perspective_taking'
            ? {
                mode: config.mode,
                landmarks: config.landmarks,
                observerAzimuthDeg: config.observerAzimuthDeg,
                overviewAzimuthDeg: config.overviewAzimuthDeg,
              }
            : config.mode === 'block_assembly'
              ? {
                  mode: config.mode,
                  bounds: config.bounds,
                  baseVoxels: config.baseVoxels,
                  pieceVoxels: config.pieceVoxels,
                }
              : config.mode === 'octagon_flip'
                ? {
                    mode: config.mode,
                    frontStartAngleDeg: config.frontStartAngleDeg,
                    backAfterHorizFlipAngleDeg: config.backAfterHorizFlipAngleDeg,
                    moves: config.moves,
                  }
                : config.mode === 'cube_rolling'
                  ? {
                      mode: config.mode,
                      gridSize: config.gridSize,
                      pathCells: config.pathCells,
                      initialState: config.initialState,
                    }
                  : { mode: config.mode, faces: config.faces },
  );

  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st) return;

    if (st.subjectGroup) {
      st.scene.remove(st.subjectGroup);
      disposeObject3D(st.subjectGroup);
      st.subjectGroup = null;
      st.crossSectionRig = null;
      st.foldingRig = null;
      st.assemblyRig = null;
      st.octagonRig = null;
      st.rollingRig = null;
    }

    st.desiredCamPos = null;
    st.controls.target.set(0, 0, 0);

    if (config.mode === 'mental_rotation') {
      const grp = buildPolycubeGroup(config.voxels, config.showAnchorCube);
      grp.rotation.set(...config.baseEuler);
      st.subjectGroup = grp;
      st.scene.add(grp);
      st.camera.position.set(0, 0.4, 7.6);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'cross_sections') {
      const rig = buildCrossSectionRig(
        config.solidKind,
        config.planeNormal,
        config.planeConstant,
      );
      st.subjectGroup = rig.root;
      st.crossSectionRig = rig;
      st.scene.add(rig.root);
      st.camera.position.set(4.8, 3.2, 5.2);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'orthographic') {
      const grp = buildOrthoVoxelGroup(
        config.voxels,
        config.gridSize,
        config.axis,
      );
      st.subjectGroup = grp;
      st.scene.add(grp);
      st.camera.position.set(5.4, 4.7, 5.8);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'cube_folding_proof') {
      const rig = buildAnimatedFoldingNetRig(config.faces);
      st.subjectGroup = rig.root;
      st.foldingRig = rig;
      st.scene.add(rig.root);
      st.camera.position.set(2.8, 2.2, 5.6);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'perspective_taking') {
      const grp = buildPerspectiveDioramaGroup(
        config.landmarks,
        config.observerAzimuthDeg,
      );
      st.subjectGroup = grp;
      st.scene.add(grp);
      const ov = perspectiveOverviewCameraPos(config.overviewAzimuthDeg);
      st.camera.position.copy(ov);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'block_assembly') {
      const rig = buildBlockAssemblyRig(
        config.bounds,
        config.baseVoxels,
        config.pieceVoxels,
        config.pieceInitialEulerRad,
      );
      st.subjectGroup = rig.root;
      st.assemblyRig = rig;
      st.scene.add(rig.root);
      st.camera.position.set(4.8, 4.2, 5.1);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'octagon_flip') {
      const rig = buildOctagonFlipRig(
        config.frontStartAngleDeg,
        config.backAfterHorizFlipAngleDeg,
        config.moves,
      );
      st.subjectGroup = rig.root;
      st.octagonRig = rig;
      st.scene.add(rig.root);
      st.camera.position.set(0.35, 0.3, 6.2);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'cube_rolling') {
      const rig = buildCubeRollingRig(
        config.gridSize,
        config.pathCells,
        config.moves,
        config.initialState,
      );
      st.subjectGroup = rig.root;
      st.rollingRig = rig;
      st.scene.add(rig.root);
      st.camera.position.set(3.2, 5.4, 5.6);
      st.camera.lookAt(0, 0, 0);
    }

    st.controls.update();
    st.requestRender();
  }, [geometryKey]);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st || !st.subjectGroup) return;

    if (config.mode === 'mental_rotation') {
      const t = config.proofProgress ?? 0;
      _qStart.setFromEuler(
        new THREE.Euler(
          config.baseEuler[0],
          config.baseEuler[1],
          config.baseEuler[2],
          'XYZ',
        ),
      );
      if (config.targetQuaternion) {
        _qEnd.set(...config.targetQuaternion);
        _qCur.copy(_qStart).slerp(_qEnd, t);
        st.subjectGroup.quaternion.copy(_qCur);
      }
      st.requestRender();
    } else if (config.mode === 'cross_sections' && st.crossSectionRig) {
      st.crossSectionRig.setSplit(config.splitAmount ?? 0);
      if (config.snapOrthoToSlice) {
        _targetCamPos.copy(st.crossSectionRig.normal).multiplyScalar(6.8);
        if (Math.abs(st.crossSectionRig.normal.y) > 0.98) {
          _targetCamPos.z += 0.15;
        }
        st.desiredCamPos = _targetCamPos.clone();
      } else {
        st.desiredCamPos = new THREE.Vector3(4.8, 3.2, 5.2);
      }
      st.requestRender();
    } else if (config.mode === 'orthographic') {
      if (config.snapOrtho) {
        if (config.axis === 'front') {
          st.desiredCamPos = new THREE.Vector3(0, 0, 8.6);
        } else if (config.axis === 'right') {
          st.desiredCamPos = new THREE.Vector3(8.6, 0, 0);
        } else {
          st.desiredCamPos = new THREE.Vector3(0, 8.6, 0.05);
        }
      } else {
        st.desiredCamPos = new THREE.Vector3(5.4, 4.7, 5.8);
      }
      st.requestRender();
    } else if (config.mode === 'cube_folding_proof' && st.foldingRig) {
      st.foldingRig.setFold(config.foldProgress);
      st.requestRender();
    } else if (config.mode === 'perspective_taking') {
      st.desiredCamPos = config.snapToObserver
        ? perspectiveObserverCameraPos(
            config.observerAzimuthDeg,
            config.observerElevationDeg,
          )
        : perspectiveOverviewCameraPos(config.overviewAzimuthDeg);
      st.requestRender();
    } else if (config.mode === 'block_assembly' && st.assemblyRig) {
      st.assemblyRig.setAssembly(config.assemblyProgress, config.showPiece);
      st.requestRender();
    } else if (config.mode === 'octagon_flip' && st.octagonRig) {
      st.octagonRig.setStepProgress(config.stepFloat);
      st.requestRender();
    } else if (config.mode === 'cube_rolling' && st.rollingRig) {
      st.rollingRig.setStepProgress(config.stepFloat);
      st.requestRender();
    }
  }, [
    config.mode === 'mental_rotation' ? config.proofProgress : null,
    config.mode === 'cross_sections' ? config.splitAmount : null,
    config.mode === 'cross_sections' ? config.snapOrthoToSlice : null,
    config.mode === 'orthographic' ? config.snapOrtho : null,
    config.mode === 'cube_folding_proof' ? config.foldProgress : null,
    config.mode === 'perspective_taking' ? config.snapToObserver : null,
    config.mode === 'block_assembly' ? config.showPiece : null,
    config.mode === 'block_assembly' ? config.assemblyProgress : null,
    config.mode === 'octagon_flip' ? config.stepFloat : null,
    config.mode === 'cube_rolling' ? config.stepFloat : null,
  ]);

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden border border-rule bg-[#FAF9F6]`}
    >
      <div
        ref={containerRef}
        className={`w-full h-full ${allowOrbit ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
      />
      <div className="pointer-events-none absolute bottom-2.5 left-3 text-xs text-ink-muted">
        {allowOrbit ? 'Drag to rotate · Scroll to zoom' : 'View locked while solving'}
      </div>
    </div>
  );
};
