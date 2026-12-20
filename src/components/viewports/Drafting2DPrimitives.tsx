import React from 'react';
import {
  CrossSectionShape,
  CubeFaceRender,
  CubeRollingCandidate,
  FacePatternType,
  FoldedCubeView,
  NetFaceSpec,
  OctagonCandidate,
  OrthoProjectionGrid,
  PaperFoldStep,
  PaperHole,
  ProjectedLandmark2D,
} from '../../types/spatial';

/**
 * Renders an architectural geometric glyph inside a normalized [0..100] square coordinate frame.
 */
function renderFacePatternSvg(
  pattern: FacePatternType,
  rotationQuarter: number,
  accent: boolean,
) {
  const color = accent ? '#1D4ED8' : '#14171A';
  const angle = (rotationQuarter % 4) * 90;

  return (
    <g transform={`rotate(${angle} 50 50)`}>
      {pattern === 'diagonal' && (
        <line
          x1="14"
          y1="86"
          x2="86"
          y2="14"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="square"
        />
      )}
      {pattern === 'circle' && <circle cx="50" cy="50" r="22" fill={color} />}
      {pattern === 'half' && <rect x="6" y="6" width="88" height="44" fill={color} />}
      {pattern === 'corner' && <polygon points="6,6 64,6 6,64" fill={color} />}
      {pattern === 'cross' && (
        <>
          <line x1="50" y1="16" x2="50" y2="84" stroke={color} strokeWidth="9" />
          <line x1="16" y1="50" x2="84" y2="50" stroke={color} strokeWidth="9" />
        </>
      )}
      {pattern === 'bars' && (
        <>
          <rect x="20" y="14" width="15" height="72" fill={color} />
          <rect x="65" y="14" width="15" height="72" fill={color} />
        </>
      )}
      {pattern === 'arrow' && (
        <polygon
          points="50,12 81,47 61,47 61,88 39,88 39,47 19,47"
          fill={color}
        />
      )}
      {pattern === 'l_bracket' && (
        <>
          <rect x="16" y="14" width="18" height="72" fill={color} />
          <rect x="16" y="68" width="68" height="18" fill={color} />
        </>
      )}
      {pattern === 't_mark' && (
        <>
          <rect x="14" y="16" width="72" height="17" fill={color} />
          <rect x="41" y="16" width="18" height="70" fill={color} />
        </>
      )}
    </g>
  );
}

export const CubeNet2D: React.FC<{ faces: NetFaceSpec[] }> = ({ faces }) => {
  const minX = Math.min(...faces.map((f) => f.gx));
  const maxX = Math.max(...faces.map((f) => f.gx));
  const minY = Math.min(...faces.map((f) => f.gy));
  const maxY = Math.max(...faces.map((f) => f.gy));

  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const cell = 100;
  const pad = 28;
  const width = cols * cell + pad * 2;
  const height = rows * cell + pad * 2;

  const coordSet = new Set(faces.map((f) => `${f.gx},${f.gy}`));

  return (
    <div className="w-full h-[320px] sm:h-[360px] drafting-grid border border-rule flex items-center justify-center p-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-full max-w-[440px] max-h-[300px]"
        role="img"
        aria-label="Unfolded 2D cube net"
      >
        {faces.map((f) => {
          const x = pad + (f.gx - minX) * cell;
          const y = pad + (f.gy - minY) * cell;
          return (
            <g key={f.id} transform={`translate(${x}, ${y})`}>
              <rect
                x="0"
                y="0"
                width="100"
                height="100"
                fill="#FFFFFF"
                stroke="#14171A"
                strokeWidth="2.2"
              />
              {renderFacePatternSvg(f.pattern, f.rotationQuarter, f.accent)}
            </g>
          );
        })}

        {faces.map((f) => {
          const x = pad + (f.gx - minX) * cell;
          const y = pad + (f.gy - minY) * cell;
          const creases: React.ReactNode[] = [];
          if (coordSet.has(`${f.gx + 1},${f.gy}`)) {
            creases.push(
              <line
                key={`v_${f.id}`}
                x1={x + 100}
                y1={y + 2}
                x2={x + 100}
                y2={y + 98}
                stroke="#1D4ED8"
                strokeWidth="2.4"
                strokeDasharray="7 5"
              />,
            );
          }
          if (coordSet.has(`${f.gx},${f.gy + 1}`)) {
            creases.push(
              <line
                key={`h_${f.id}`}
                x1={x + 2}
                y1={y + 100}
                x2={x + 98}
                y2={y + 100}
                stroke="#1D4ED8"
                strokeWidth="2.4"
                strokeDasharray="7 5"
              />,
            );
          }
          return creases;
        })}
      </svg>
    </div>
  );
};

export const IsometricCube2D: React.FC<{ view: FoldedCubeView }> = ({
  view,
}) => {
  const renderFace = (
    face: CubeFaceRender,
    matrix: string,
    fill: string,
  ) => (
    <g transform={`matrix(${matrix})`}>
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        fill={fill}
        stroke="#14171A"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {renderFacePatternSvg(face.pattern, face.rotationQuarter, face.accent)}
    </g>
  );

  return (
    <svg
      viewBox="0 0 200 196"
      className="w-full h-[146px]"
      role="img"
      aria-label="Folded 3D cube option"
    >
      {renderFace(view.top, '0.64 0.36 -0.64 0.36 100 26', '#FFFFFF')}
      {renderFace(view.front, '0.64 0.36 0 0.72 36 62', '#F5F2EB')}
      {renderFace(view.right, '0.64 -0.36 0 0.72 100 98', '#EBE7DE')}
    </svg>
  );
};

export const CrossSectionShape2D: React.FC<{ shape: CrossSectionShape }> = ({
  shape,
}) => {
  const mapPt = ([x, y]: [number, number]) => `${100 + x * 62},${74 + y * 54}`;

  return (
    <svg
      viewBox="0 0 200 148"
      className="w-full h-[140px]"
      role="img"
      aria-label={shape.label}
    >
      <defs>
        <pattern
          id={`hatch_${shape.id}`}
          width="8"
          height="8"
          patternTransform="rotate(45 0 0)"
          patternUnits="userSpaceOnUse"
        >
          <rect width="8" height="8" fill="#EBF1FC" fillOpacity="0.6" />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="8"
            stroke="#1D4ED8"
            strokeOpacity="0.28"
            strokeWidth="2"
          />
        </pattern>
      </defs>

      {/* Clean Swiss drafting registration axes */}
      <line
        x1="18"
        y1="74"
        x2="182"
        y2="74"
        stroke="#E5E2D9"
        strokeWidth="1"
      />
      <line
        x1="100"
        y1="12"
        x2="100"
        y2="136"
        stroke="#E5E2D9"
        strokeWidth="1"
      />

      {shape.kind === 'polygon' && shape.points && (
        <polygon
          points={shape.points.map(mapPt).join(' ')}
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}

      {shape.kind === 'ring_rect' && shape.points && shape.innerPoints && (
        <path
          d={`M ${shape.points.map(mapPt).join(' L ')} Z M ${shape.innerPoints
            .map(mapPt)
            .join(' L ')} Z`}
          fill={`url(#hatch_${shape.id})`}
          fillRule="evenodd"
          stroke="#1D4ED8"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      )}

      {shape.kind === 'circle' && (
        <circle
          cx="100"
          cy="74"
          r={(shape.rx ?? 0.74) * 58}
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.8"
        />
      )}

      {shape.kind === 'ellipse' && (
        <ellipse
          cx="100"
          cy="74"
          rx={(shape.rx ?? 0.86) * 62}
          ry={(shape.ry ?? 0.48) * 56}
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.8"
        />
      )}

      {shape.kind === 'arch' && (
        <path
          d="M 52 118 Q 100 6 148 118 Z"
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export const OrthoElevation2D: React.FC<{ grid: OrthoProjectionGrid }> = ({
  grid,
}) => {
  const n = grid.rows;
  const cell = Math.floor(136 / n);
  const total = n * cell;
  const pad = 20;
  const vb = total + pad * 2;
  const maxDepth = Math.max(1, ...grid.cells.flat());

  const seams: { x1: number; y1: number; x2: number; y2: number; bold: boolean }[] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const val = grid.cells[r][c];
      if (val === 0) continue;
      const x = pad + c * cell;
      const y = pad + r * cell;

      const up = r > 0 ? grid.cells[r - 1][c] : 0;
      if (up !== val) {
        seams.push({ x1: x, y1: y, x2: x + cell, y2: y, bold: up === 0 });
      }
      const dn = r < n - 1 ? grid.cells[r + 1][c] : 0;
      if (dn === 0) {
        seams.push({ x1: x, y1: y + cell, x2: x + cell, y2: y + cell, bold: true });
      }
      const lf = c > 0 ? grid.cells[r][c - 1] : 0;
      if (lf !== val) {
        seams.push({ x1: x, y1: y, x2: x, y2: y + cell, bold: lf === 0 });
      }
      const rt = c < n - 1 ? grid.cells[r][c + 1] : 0;
      if (rt === 0) {
        seams.push({ x1: x + cell, y1: y, x2: x + cell, y2: y + cell, bold: true });
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${vb} ${vb}`}
      className="w-full h-[142px]"
      role="img"
      aria-label="Orthographic engineering projection option"
    >
      {Array.from({ length: n + 1 }).map((_, idx) => (
        <React.Fragment key={idx}>
          <line
            x1={pad + idx * cell}
            y1={pad}
            x2={pad + idx * cell}
            y2={pad + total}
            stroke="#E5E2D9"
            strokeWidth="0.9"
          />
          <line
            x1={pad}
            y1={pad + idx * cell}
            x2={pad + total}
            y2={pad + idx * cell}
            stroke="#E5E2D9"
            strokeWidth="0.9"
          />
        </React.Fragment>
      ))}

      {grid.cells.map((row, r) =>
        row.map((val, c) => {
          if (val === 0) return null;
          const ratio = val / maxDepth;
          const fill =
            ratio > 0.75
              ? '#FFFFFF'
              : ratio > 0.45
                ? '#F3EFE6'
                : '#E7E2D7';
          return (
            <rect
              key={`${r}_${c}`}
              x={pad + c * cell}
              y={pad + r * cell}
              width={cell}
              height={cell}
              fill={fill}
            />
          );
        }),
      )}

      {seams.map((s, idx) => (
        <line
          key={idx}
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke={s.bold ? '#14171A' : '#1D4ED8'}
          strokeWidth={s.bold ? '2.5' : '1.75'}
          strokeLinecap="square"
        />
      ))}
    </svg>
  );
};

// =========================================================================
// Paper Folding & Hole Punching 2D Swiss Drafting Primitives
// =========================================================================
function renderPaperHoleSvg(
  hole: PaperHole,
  pad: number,
  size: number,
  idx: number,
  highlight = false,
) {
  const cx = pad + hole.x * size;
  const cy = pad + hole.y * size;
  const r = size * 0.052;
  const fill = highlight ? '#1D4ED8' : '#14171A';
  if (hole.shape === 'square') {
    return (
      <rect
        key={idx}
        x={cx - r}
        y={cy - r}
        width={r * 2}
        height={r * 2}
        fill={fill}
      />
    );
  }
  if (hole.shape === 'diamond') {
    const d = r * 1.25;
    return (
      <polygon
        key={idx}
        points={`${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`}
        fill={fill}
      />
    );
  }
  return <circle key={idx} cx={cx} cy={cy} r={r} fill={fill} />;
}

/**
 * Renders the sequential paper-folding steps + final punched packet on the left stimulus stage,
 * OR the interactive reverse-unfold proof sheet when `unfoldStageIndex` is provided.
 */
export const PaperFoldSequence2D: React.FC<{
  folds: PaperFoldStep[];
  punches: PaperHole[];
  proofStageHoles?: PaperHole[] | null;
  proofActiveCreaseIndex?: number | null;
}> = ({ folds, punches, proofStageHoles, proofActiveCreaseIndex }) => {
  const toPts = (poly: [number, number][], pad: number, size: number) =>
    poly.map(([x, y]) => `${pad + x * size},${pad + y * size}`).join(' ');

  if (proofStageHoles) {
    const pad = 22;
    const size = 196;
    const vb = size + pad * 2;
    return (
      <div className="w-full h-[320px] sm:h-[360px] drafting-grid border border-rule flex items-center justify-center p-4">
        <svg
          viewBox={`0 0 ${vb} ${vb}`}
          className="w-full h-full max-w-[270px] max-h-[270px]"
          role="img"
          aria-label="Unfolding proof sheet"
        >
          <rect
            x={pad}
            y={pad}
            width={size}
            height={size}
            fill="#FFFFFF"
            stroke="#14171A"
            strokeWidth="2.2"
          />
          {/* All fold creases shown as drafting lines */}
          {folds.map((f, idx) => {
            const active = proofActiveCreaseIndex === idx;
            return (
              <line
                key={idx}
                x1={pad + f.lineA[0] * size}
                y1={pad + f.lineA[1] * size}
                x2={pad + f.lineB[0] * size}
                y2={pad + f.lineB[1] * size}
                stroke={active ? '#1D4ED8' : '#C5C0B4'}
                strokeWidth={active ? '2.6' : '1.4'}
                strokeDasharray={active ? '6 4' : '4 4'}
              />
            );
          })}
          {proofStageHoles.map((h, i) =>
            renderPaperHoleSvg(h, pad, size, i, true),
          )}
        </svg>
      </div>
    );
  }

  // Stimulus mode: crisp multi-step sequence showing each fold + final punch card
  const cols = folds.length + 1 <= 3 ? folds.length + 1 : folds.length + 1 === 4 ? 2 : 3;

  return (
    <div className="w-full min-h-[320px] sm:min-h-[360px] drafting-grid border border-rule p-4 flex items-center justify-center">
      <div
        className={`grid gap-3 w-full ${
          cols === 2 ? 'grid-cols-2 max-w-[420px]' : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {folds.map((step, idx) => {
          const pad = 14;
          const sz = 100;
          const vb = sz + pad * 2;
          const ax1 = pad + step.arrowFrom[0] * sz;
          const ay1 = pad + step.arrowFrom[1] * sz;
          const ax2 = pad + step.arrowTo[0] * sz;
          const ay2 = pad + step.arrowTo[1] * sz;
          return (
            <div
              key={idx}
              className="bg-white border border-rule p-2.5 flex flex-col items-center gap-1.5"
            >
              <div className="w-full flex items-center justify-between text-[11px] text-ink-muted">
                <span>Step {idx + 1}</span>
                <span className="text-blueprint">Fold</span>
              </div>
              <svg
                viewBox={`0 0 ${vb} ${vb}`}
                className="w-full h-[108px]"
                role="img"
                aria-label={step.label}
              >
                <defs>
                  <marker
                    id={`pf_arr_${idx}`}
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L6,3 L0,6 Z" fill="#1D4ED8" />
                  </marker>
                </defs>
                {/* Original square outline */}
                <rect
                  x={pad}
                  y={pad}
                  width={sz}
                  height={sz}
                  fill="#FAF9F6"
                  stroke="#CBC6BA"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
                {/* Moving flap (being lifted/folded) */}
                {step.movingFlap.length >= 3 && (
                  <polygon
                    points={toPts(step.movingFlap, pad, sz)}
                    fill="#F0EDE4"
                    stroke="#8E949C"
                    strokeWidth="1.3"
                    strokeDasharray="3 2"
                  />
                )}
                {/* Resulting folded stack */}
                {step.foldedRegion.length >= 3 && (
                  <polygon
                    points={toPts(step.foldedRegion, pad, sz)}
                    fill="#FFFFFF"
                    stroke="#14171A"
                    strokeWidth="2"
                  />
                )}
                {/* Crease hinge line */}
                <line
                  x1={pad + step.lineA[0] * sz}
                  y1={pad + step.lineA[1] * sz}
                  x2={pad + step.lineB[0] * sz}
                  y2={pad + step.lineB[1] * sz}
                  stroke="#1D4ED8"
                  strokeWidth="2.2"
                  strokeDasharray="5 3"
                />
                {/* Fold direction arrow */}
                <line
                  x1={ax1}
                  y1={ay1}
                  x2={ax2}
                  y2={ay2}
                  stroke="#1D4ED8"
                  strokeWidth="2"
                  markerEnd={`url(#pf_arr_${idx})`}
                />
              </svg>
            </div>
          );
        })}

        {/* Final Punched Packet Card */}
        {(() => {
          const lastRegion = folds[folds.length - 1]?.foldedRegion ?? [];
          const pad = 14;
          const sz = 100;
          const vb = sz + pad * 2;
          return (
            <div className="bg-white border border-blueprint/60 p-2.5 flex flex-col items-center gap-1.5">
              <div className="w-full flex items-center justify-between text-[11px] text-blueprint font-medium">
                <span>Step {folds.length + 1}</span>
                <span>Punch</span>
              </div>
              <svg
                viewBox={`0 0 ${vb} ${vb}`}
                className="w-full h-[108px]"
                role="img"
                aria-label="Final folded packet with punch holes"
              >
                <rect
                  x={pad}
                  y={pad}
                  width={sz}
                  height={sz}
                  fill="#FAF9F6"
                  stroke="#CBC6BA"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
                {lastRegion.length >= 3 && (
                  <polygon
                    points={toPts(lastRegion, pad, sz)}
                    fill="#EBF1FC"
                    stroke="#14171A"
                    strokeWidth="2"
                  />
                )}
                {punches.map((h, i) => renderPaperHoleSvg(h, pad, sz, i, false))}
              </svg>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

export const PaperSheet2D: React.FC<{ holes: PaperHole[] }> = ({ holes }) => {
  const pad = 16;
  const sz = 120;
  const vb = sz + pad * 2;
  return (
    <svg
      viewBox={`0 0 ${vb} ${vb}`}
      className="w-full h-[142px]"
      role="img"
      aria-label="Unfolded square sheet option"
    >
      <rect
        x={pad}
        y={pad}
        width={sz}
        height={sz}
        fill="#FFFFFF"
        stroke="#14171A"
        strokeWidth="2.2"
      />
      {/* Subtle quarter reference ticks */}
      <line
        x1={pad + sz / 2}
        y1={pad}
        x2={pad + sz / 2}
        y2={pad + sz}
        stroke="#ECE9E0"
        strokeWidth="1"
      />
      <line
        x1={pad}
        y1={pad + sz / 2}
        x2={pad + sz}
        y2={pad + sz / 2}
        stroke="#ECE9E0"
        strokeWidth="1"
      />
      {holes.map((h, i) => renderPaperHoleSvg(h, pad, sz, i, false))}
    </svg>
  );
};

// =========================================================================
// 3D Perspective Taking Horizon Elevation 2D Candidate Renderer
// =========================================================================
export const PerspectiveHorizon2D: React.FC<{
  items: ProjectedLandmark2D[];
}> = ({ items }) => {
  const W = 220;
  const H = 144;
  const cx = W / 2;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-[142px]"
      role="img"
      aria-label="Observer horizon elevation option"
    >
      {/* Drafting horizon sky/plinth band */}
      <rect x="0" y="0" width={W} height={H} fill="#FAF9F6" />
      <rect x="10" y="102" width={W - 20} height="28" fill="#EFECE4" />
      <line
        x1="10"
        y1="102"
        x2={W - 10}
        y2="102"
        stroke="#C5C0B4"
        strokeWidth="1.2"
      />
      <line
        x1={cx}
        y1="14"
        x2={cx}
        y2="130"
        stroke="#E5E2D9"
        strokeWidth="0.9"
        strokeDasharray="3 3"
      />

      {/* Paint landmarks strictly farthest-to-nearest for exact 3D occlusion */}
      {items.map((lm) => {
        const x = cx + lm.u * 92;
        const hw = Math.max(9, Math.min(26, lm.halfWidth * 84));
        const yBot = Math.max(78, Math.min(124, lm.baseY * H + 8));
        const yTop = Math.max(16, Math.min(yBot - 22, lm.topY * H + 8));
        const h = yBot - yTop;

        return (
          <g key={lm.id}>
            {/* Ground shadow tick */}
            <ellipse
              cx={x}
              cy={yBot + 1}
              rx={hw * 1.15}
              ry={3.2}
              fill="#14171A"
              fillOpacity="0.14"
            />
            {lm.kind === 'cylinder' && (
              <>
                <rect
                  x={x - hw}
                  y={yTop + 4}
                  width={hw * 2}
                  height={Math.max(8, h - 4)}
                  fill={lm.colorHex}
                  stroke="#14171A"
                  strokeWidth="1.6"
                />
                <ellipse
                  cx={x}
                  cy={yTop + 4}
                  rx={hw}
                  ry={3.6}
                  fill="#EBF1FC"
                  stroke="#14171A"
                  strokeWidth="1.5"
                />
              </>
            )}
            {lm.kind === 'pyramid' && (
              <>
                <polygon
                  points={`${x},${yTop} ${x - hw * 1.25},${yBot} ${x + hw * 1.25},${yBot}`}
                  fill={lm.colorHex}
                  stroke="#14171A"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <line
                  x1={x}
                  y1={yTop}
                  x2={x + hw * 0.22}
                  y2={yBot}
                  stroke="#14171A"
                  strokeOpacity="0.35"
                  strokeWidth="1.1"
                />
              </>
            )}
            {lm.kind === 'cube_arch' && (
              <>
                <rect
                  x={x - hw * 1.05}
                  y={yTop}
                  width={hw * 2.1}
                  height={h}
                  fill={lm.colorHex}
                  stroke="#14171A"
                  strokeWidth="1.6"
                />
                <rect
                  x={x - hw * 1.1}
                  y={yTop}
                  width={hw * 2.2}
                  height={5}
                  fill="#F7F5F0"
                  stroke="#14171A"
                  strokeWidth="1.3"
                />
              </>
            )}
            {lm.kind === 'hex_prism' && (
              <>
                <rect
                  x={x - hw}
                  y={yTop + 3}
                  width={hw * 2}
                  height={Math.max(8, h - 3)}
                  fill={lm.colorHex}
                  stroke="#14171A"
                  strokeWidth="1.6"
                />
                <line
                  x1={x - hw * 0.42}
                  y1={yTop + 3}
                  x2={x - hw * 0.42}
                  y2={yBot}
                  stroke="#14171A"
                  strokeOpacity="0.38"
                  strokeWidth="1.1"
                />
                <line
                  x1={x + hw * 0.42}
                  y1={yTop + 3}
                  x2={x + hw * 0.42}
                  y2={yBot}
                  stroke="#14171A"
                  strokeOpacity="0.38"
                  strokeWidth="1.1"
                />
                <polygon
                  points={`${x - hw},${yTop + 3} ${x - hw * 0.42},${yTop - 1} ${x + hw * 0.42},${yTop - 1} ${x + hw},${yTop + 3}`}
                  fill="#D1FAE5"
                  stroke="#14171A"
                  strokeWidth="1.2"
                />
              </>
            )}
            {lm.kind === 'sphere_pedestal' && (
              <>
                <polygon
                  points={`${x - hw * 0.55},${yTop + h * 0.46} ${x + hw * 0.55},${yTop + h * 0.46} ${x + hw * 0.85},${yBot} ${x - hw * 0.85},${yBot}`}
                  fill="#F7F5F0"
                  stroke="#14171A"
                  strokeWidth="1.5"
                />
                <circle
                  cx={x}
                  cy={yTop + hw * 0.92}
                  r={hw * 0.92}
                  fill={lm.colorHex}
                  stroke="#14171A"
                  strokeWidth="1.6"
                />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
};

// =========================================================================
// Octagon Flip & Turn 2D Candidate & Blueprint Reference Key
// =========================================================================
function octagonPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export const OctagonCandidate2D: React.FC<{
  candidate: Pick<OctagonCandidate, 'visibleSide' | 'arrowAngleDeg'>;
  compact?: boolean;
}> = ({ candidate, compact = false }) => {
  const isFront = candidate.visibleSide === 'front';
  const fill = isFront ? '#FAF8F2' : '#1E242B';
  const arrowFill = isFront ? '#1D4ED8' : '#FAF8F2';
  const ringStroke = isFront ? '#D6D2C7' : '#3E4854';

  return (
    <svg
      viewBox="0 0 160 144"
      className={compact ? 'w-[76px] h-[68px]' : 'w-full h-[140px]'}
      role="img"
      aria-label={`${isFront ? 'Front ivory' : 'Back charcoal'} octagon pointing ${candidate.arrowAngleDeg} degrees`}
    >
      <polygon
        points={octagonPoints(80, 72, 56)}
        fill={fill}
        stroke="#14171A"
        strokeWidth="2.4"
      />
      <circle
        cx="80"
        cy="72"
        r="43"
        fill="none"
        stroke={ringStroke}
        strokeWidth="1.2"
      />
      <g transform={`translate(80 72) rotate(${candidate.arrowAngleDeg})`}>
        <polygon
          points="0,-38 22,-11 9,-11 9,33 -9,33 -9,-11 -22,-11"
          fill={arrowFill}
        />
      </g>
    </svg>
  );
};

// =========================================================================
// 3D Rolling Cube Pip Face & Isometric Triad Candidate Renderer
// =========================================================================
const DIE_PIPS_100: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function renderDiePips100(pips: number) {
  const fill = pips === 1 ? '#1D4ED8' : pips === 6 ? '#C2410C' : '#14171A';
  const r = pips === 1 ? 12 : 8.5;
  return (
    <>
      {(DIE_PIPS_100[pips] ?? []).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={fill} />
      ))}
    </>
  );
}

export const CubeRollingCandidate2D: React.FC<{
  candidate: CubeRollingCandidate;
}> = ({ candidate }) => {
  if (!candidate.showFullTriad) {
    return (
      <svg
        viewBox="0 0 160 144"
        className="w-full h-[140px]"
        role="img"
        aria-label={`Die top face ${candidate.top}`}
      >
        <g transform="translate(30, 22)">
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            rx="8"
            fill="#FFFFFF"
            stroke="#14171A"
            strokeWidth="2.6"
          />
          {renderDiePips100(candidate.top)}
        </g>
      </svg>
    );
  }

  // Tiers 3–4: Full 3D Isometric Triad (Top + Front + Right faces)
  return (
    <svg
      viewBox="0 0 200 196"
      className="w-full h-[142px]"
      role="img"
      aria-label={`Die pose Top ${candidate.top}, Front ${candidate.front}, Right ${candidate.right}`}
    >
      <g transform="matrix(0.64 0.36 -0.64 0.36 100 26)">
        <rect x="0" y="0" width="100" height="100" fill="#FFFFFF" stroke="#14171A" strokeWidth="2.8" />
        {renderDiePips100(candidate.top)}
      </g>
      <g transform="matrix(0.64 0.36 0 0.72 36 62)">
        <rect x="0" y="0" width="100" height="100" fill="#F5F2EB" stroke="#14171A" strokeWidth="2.8" />
        {renderDiePips100(candidate.front)}
      </g>
      <g transform="matrix(0.64 -0.36 0 0.72 100 98)">
        <rect x="0" y="0" width="100" height="100" fill="#EBE7DE" stroke="#14171A" strokeWidth="2.8" />
        {renderDiePips100(candidate.right)}
      </g>
    </svg>
  );
};
