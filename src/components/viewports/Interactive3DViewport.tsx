import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  buildAnimatedFoldingNetRig,
  buildCrossSectionRig,
  buildOrthoVoxelGroup,
  buildPolycubeGroup,
  createContactShadowPlane,
  createDraftingLights,
  createStudioEnvironment,
  CrossSectionRig,
  disposeObject3D,
  FoldingNetRig,
  isSoftwareWebGL,
} from '../../engine/threeStudio';
import {
  NetFaceSpec,
  OrthoViewAxis,
  SolidKind,
  Vec3,
} from '../../types/spatial';

export type Viewport3DConfig =
  | {
      mode: 'mental_rotation';
      voxels: Vec3[];
      baseEuler: Vec3;
      targetQuaternion?: [number, number, number, number];
      proofProgress?: number; // 0..1 quaternion SLERP from base -> target
    }
  | {
      mode: 'cross_sections';
      solidKind: SolidKind;
      planeNormal: Vec3;
      planeConstant: number;
      planeVisualPos: Vec3;
      planeVisualEuler: Vec3;
      splitAmount?: number; // 0..1
      snapOrthoToSlice?: boolean;
    }
  | {
      mode: 'orthographic';
      voxels: Vec3[];
      gridSize: number;
      axis: OrthoViewAxis;
      snapOrtho?: boolean; // true smoothly transitions to exact orthographic view
    }
  | {
      mode: 'cube_folding_proof';
      faces: NetFaceSpec[];
      foldProgress: number; // 0..1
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
    requestRender: () => void;
    desiredCamPos: THREE.Vector3 | null;
    isSoftwareGl: boolean;
  } | null>(null);

  // 1. Mount WebGLRenderer once per viewport lifetime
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
    controls.minDistance = 4.2;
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

        // Smooth camera glide when snapping to orthographic or slice-normal proof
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

  // Update orbit enabled flag dynamically (locked during formal test, unlocked in proof!)
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st) return;
    st.controls.enabled = allowOrbit;
  }, [allowOrbit]);

  // 2. Rebuild 3D geometry only when the underlying problem geometry changes
  const geometryKey = JSON.stringify(
    config.mode === 'mental_rotation'
      ? { mode: config.mode, voxels: config.voxels, baseEuler: config.baseEuler }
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
    }

    st.desiredCamPos = null;
    st.controls.target.set(0, 0, 0);

    if (config.mode === 'mental_rotation') {
      const grp = buildPolycubeGroup(config.voxels);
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
        config.planeVisualPos,
        config.planeVisualEuler,
      );
      st.subjectGroup = rig.root;
      st.crossSectionRig = rig;
      st.scene.add(rig.root);
      st.camera.position.set(4.9, 3.4, 5.4);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'orthographic') {
      const grp = buildOrthoVoxelGroup(
        config.voxels,
        config.gridSize,
        config.axis,
      );
      st.subjectGroup = grp;
      st.scene.add(grp);
      // Classic crisp isometric 3/4 view showing Top, Front (+Z), and Right (+X)
      st.camera.position.set(5.4, 4.7, 5.8);
      st.camera.lookAt(0, 0, 0);
    } else if (config.mode === 'cube_folding_proof') {
      const rig = buildAnimatedFoldingNetRig(config.faces);
      st.subjectGroup = rig.root;
      st.foldingRig = rig;
      st.scene.add(rig.root);
      st.camera.position.set(3.2, 2.5, 5.8);
      st.camera.lookAt(0, 0, 0);
    }

    st.controls.update();
    st.requestRender();
  }, [geometryKey]);

  // 3. Apply live proof animations (SLERP rotation, slice separation, ortho snap, net fold)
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
        _targetCamPos
          .copy(st.crossSectionRig.normal)
          .multiplyScalar(7.4);
        st.desiredCamPos = _targetCamPos.clone();
      } else {
        st.desiredCamPos = new THREE.Vector3(4.9, 3.4, 5.4);
      }
      st.requestRender();
    } else if (config.mode === 'orthographic') {
      if (config.snapOrtho) {
        if (config.axis === 'front') {
          st.desiredCamPos = new THREE.Vector3(0, 0, 8.6);
        } else if (config.axis === 'right') {
          st.desiredCamPos = new THREE.Vector3(8.6, 0, 0);
        } else {
          // Top view: slight +Z offset so Three.js camera up aligns Front (+Z) downward cleanly
          st.desiredCamPos = new THREE.Vector3(0, 8.6, 0.05);
        }
      } else {
        st.desiredCamPos = new THREE.Vector3(5.4, 4.7, 5.8);
      }
      st.requestRender();
    } else if (config.mode === 'cube_folding_proof' && st.foldingRig) {
      st.foldingRig.setFold(config.foldProgress);
      st.requestRender();
    }
  }, [
    config.mode === 'mental_rotation' ? config.proofProgress : null,
    config.mode === 'cross_sections' ? config.splitAmount : null,
    config.mode === 'cross_sections' ? config.snapOrthoToSlice : null,
    config.mode === 'orthographic' ? config.snapOrtho : null,
    config.mode === 'cube_folding_proof' ? config.foldProgress : null,
  ]);

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden border border-rule bg-[#FAF9F6]`}
    >
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute bottom-2.5 left-3 text-[11px] font-mono text-ink-muted">
        {allowOrbit ? 'Drag to orbit · Scroll to zoom' : 'Fixed calibration viewpoint'}
      </div>
    </div>
  );
};
