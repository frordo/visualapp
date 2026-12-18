import React from 'react';
import {
  CrossSectionShape,
  CubeFaceRender,
  FacePatternType,
  FoldedCubeView,
  NetFaceSpec,
  OrthoProjectionGrid,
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
      {pattern === 'circle' && (
        <circle cx="50" cy="50" r="22" fill={color} />
      )}
      {pattern === 'half' && (
        <rect x="6" y="6" width="88" height="44" fill={color} />
      )}
      {pattern === 'corner' && (
        <polygon points="6,6 64,6 6,64" fill={color} />
      )}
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

        {/* Dashed fold crease lines between adjacent faces */}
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

/**
 * Renders an exact isometric 3D cube using SVG affine projection matrices
 * for Top, Front (left), and Right faces.
 */
export const IsometricCube2D: React.FC<{ view: FoldedCubeView }> = ({
  view,
}) => {
  // Isometric basis (edge length L = 74)
  // Center corner where Top, Front, Right meet is (100, 102)
  // Top face: origin back-corner (100, 18), +X down-right (64, 37), +Y down-left (-64, 37) -> wait:
  // Let's verify exact mapping to cubeFolding.ts canonical face bases:
  // Top face: +X = rightNormal (toward top-right-front), +Y = frontNormal (toward bottom-left-front)
  // Let's place Front face on the left-lower flank and Right face on the right-lower flank:
  // Vertices around center vertex C = (100, 98):
  //   Top-Back B = (100, 26)
  //   Top-Left L = (36, 62)   [offset from B: (-64, +36)]
  //   Top-Right R = (164, 62) [offset from B: (+64, +36)]
  //   Center C = (100, 98)    [B + L_off + R_off]
  //   Bottom-Left BL = (36, 134)
  //   Bottom-Center BC = (100, 170)
  //   Bottom-Right BR = (164, 134)
  //
  // Check exact canonical bases from cubeFolding.ts:
  // 1) Top face: +X points along rightNormal (+X3D: L -> C = (+64, +36)), +Y points along frontNormal (+Z3D: R -> C = (-64, +36))
  //    So origin (0,0) of Top is B=(100,26), +X goes B->R (+64, +36)? Wait!
  //    If Front is the left flank (L-C-BC-BL), then Front's outward normal (+Z3D) points down-left (-64, +36)!
  //    And Right is the right flank (C-R-BR-BC), so Right's outward normal (+X3D) points down-right (+64, +36)!
  //    Let's check right-handed cross product: Top(+Y3D = up) x Front(+Z3D = down-left) = Right(+X3D = down-right)! YES!
  //    Therefore:
  //    - TOP face (0..100 x 0..100):
  //        origin (0,0) = B (100, 26)
  //        +X (rightNormal = +X3D) = B -> R = (+0.64, +0.36)
  //        +Y (frontNormal = +Z3D) = B -> L = (-0.64, +0.36)
  //        Check corners: (0,0)=B, (100,0)=R, (0,100)=L, (100,100)=C! Exact!
  //    - FRONT face (left flank, 0..100 x 0..100):
  //        origin (0,0) = L (36, 62)
  //        +X (rightNormal = +X3D) = L -> C = (+0.64, +0.36)
  //        +Y (-topNormal = down)  = L -> BL = (0, +0.72)
  //        Check corners: (0,0)=L, (100,0)=C, (0,100)=BL, (100,100)=BC! Exact!
  //    - RIGHT face (right flank, 0..100 x 0..100):
  //        origin (0,0) = C (100, 98)
  //        +X (-frontNormal = -Z3D) = C -> R = (+0.64, -0.36)
  //        +Y (-topNormal = down)   = C -> BC = (0, +0.72)
  //        Check corners: (0,0)=C, (100,0)=R, (0,100)=BC, (100,100)=BR! Exact!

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
      {/* Top face */}
      {renderFace(view.top, '0.64 0.36 -0.64 0.36 100 26', '#FFFFFF')}
      {/* Front (left) face */}
      {renderFace(view.front, '0.64 0.36 0 0.72 36 62', '#F5F2EB')}
      {/* Right face */}
      {renderFace(view.right, '0.64 -0.36 0 0.72 100 98', '#EBE7DE')}
    </svg>
  );
};

export const CrossSectionShape2D: React.FC<{ shape: CrossSectionShape }> = ({
  shape,
}) => {
  const mapPt = ([x, y]: [number, number]) => `${100 + x * 64},${74 + y * 54}`;

  return (
    <svg
      viewBox="0 0 200 148"
      className="w-full h-[136px]"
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
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="8"
            stroke="#1D4ED8"
            strokeOpacity="0.22"
            strokeWidth="2"
          />
        </pattern>
      </defs>

      {/* Subtle crosshair */}
      <line
        x1="20"
        y1="74"
        x2="180"
        y2="74"
        stroke="#DDD9CF"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <line
        x1="100"
        y1="14"
        x2="100"
        y2="134"
        stroke="#DDD9CF"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

      {shape.kind === 'polygon' && shape.points && (
        <polygon
          points={shape.points.map(mapPt).join(' ')}
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      )}

      {shape.kind === 'circle' && (
        <circle
          cx="100"
          cy="74"
          r={(shape.rx ?? 0.74) * 56}
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.6"
        />
      )}

      {shape.kind === 'ellipse' && (
        <ellipse
          cx="100"
          cy="74"
          rx={(shape.rx ?? 0.86) * 64}
          ry={(shape.ry ?? 0.48) * 56}
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.6"
        />
      )}

      {shape.kind === 'arch' && (
        <path
          d="M 52 118 Q 100 2 148 118 Z"
          fill={`url(#hatch_${shape.id})`}
          stroke="#1D4ED8"
          strokeWidth="2.6"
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
  const cell = 32;
  const total = n * cell;
  const pad = 22;
  const vb = total + pad * 2;
  const maxDepth = Math.max(1, ...grid.cells.flat());

  // Compute crisp architectural outline + internal depth-step seams
  const seams: { x1: number; y1: number; x2: number; y2: number; bold: boolean }[] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const val = grid.cells[r][c];
      if (val === 0) continue;
      const x = pad + c * cell;
      const y = pad + r * cell;

      // Top edge
      const up = r > 0 ? grid.cells[r - 1][c] : 0;
      if (up !== val) {
        seams.push({ x1: x, y1: y, x2: x + cell, y2: y, bold: up === 0 });
      }
      // Bottom edge
      const dn = r < n - 1 ? grid.cells[r + 1][c] : 0;
      if (dn === 0) {
        seams.push({ x1: x, y1: y + cell, x2: x + cell, y2: y + cell, bold: true });
      }
      // Left edge
      const lf = c > 0 ? grid.cells[r][c - 1] : 0;
      if (lf !== val) {
        seams.push({ x1: x, y1: y, x2: x, y2: y + cell, bold: lf === 0 });
      }
      // Right edge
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
      {/* Subtle drafting reference grid */}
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

      {/* Filled projection faces with subtle depth-elevation shading */}
      {grid.cells.map((row, r) =>
        row.map((val, c) => {
          if (val === 0) return null;
          // Closer surfaces slightly crisper warm white; recessed surfaces slightly deeper parchment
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

      {/* Perimeter contours and depth-step architectural seams */}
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
