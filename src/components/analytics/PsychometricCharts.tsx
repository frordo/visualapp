import React, { useState } from 'react';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import {
  CalibrationBin,
  RotationRegressionResult,
} from '../../engine/psychometrics';
import { BenchmarkSession, DomainId } from '../../types/spatial';

// =========================================================================
// 1. 6-Axis Spatial Profile Radar Chart
// =========================================================================
export const SpatialRadarChart: React.FC<{
  scores: Record<DomainId, number>;
  baselineScores?: Record<DomainId, number> | null;
}> = ({ scores, baselineScores }) => {
  const cx = 180;
  const cy = 152;
  const maxR = 104;
  const count = DOMAIN_ORDER.length;

  const vertexAt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / count;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const toPolygon = (map: Record<DomainId, number>) =>
    DOMAIN_ORDER.map((id, idx) => {
      const p = vertexAt(idx, Math.max(0.05, (map[id] ?? 0) / 100));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');

  return (
    <svg
      viewBox="0 0 360 304"
      className="w-full h-[270px]"
      role="img"
      aria-label="Six-axis spatial profile radar chart"
    >
      {/* Concentric polygonal reference rings (25, 50, 75, 100) */}
      {[0.25, 0.5, 0.75, 1].map((ring) => {
        const pts = DOMAIN_ORDER.map((_, idx) => {
          const p = vertexAt(idx, ring);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        }).join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill="none"
            stroke="#DDD9CF"
            strokeWidth={ring === 1 ? '1.2' : '0.8'}
          />
        );
      })}

      {/* Radial axes + vertex labels */}
      {DOMAIN_ORDER.map((id, idx) => {
        const end = vertexAt(idx, 1);
        const labelPt = vertexAt(idx, 1.24);
        const val = Math.round(scores[id] ?? 0);
        return (
          <g key={id}>
            <line
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke="#DDD9CF"
              strokeWidth="0.9"
            />
            <text
              x={labelPt.x}
              y={labelPt.y - 4}
              textAnchor="middle"
              className="fill-ink text-[10px] font-sans font-semibold"
            >
              {DOMAINS[id].shortTitle}
            </text>
            <text
              x={labelPt.x}
              y={labelPt.y + 9}
              textAnchor="middle"
              className="fill-ink-muted text-[10px] font-mono tabular-nums"
            >
              {val}
            </text>
          </g>
        );
      })}

      {/* Optional Baseline comparison polygon */}
      {baselineScores && (
        <polygon
          points={toPolygon(baselineScores)}
          fill="none"
          stroke="#525860"
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
      )}

      {/* Active Spatial Profile Polygon */}
      <polygon
        points={toPolygon(scores)}
        fill="#1D4ED8"
        fillOpacity="0.16"
        stroke="#1D4ED8"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {DOMAIN_ORDER.map((id, idx) => {
        const p = vertexAt(idx, Math.max(0.05, (scores[id] ?? 0) / 100));
        return (
          <circle
            key={id}
            cx={p.x}
            cy={p.y}
            r="3.2"
            fill="#1D4ED8"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        );
      })}
    </svg>
  );
};

// =========================================================================
// 2. Shepard-Metzler RT vs Angular Disparity Scatter & Regression
// =========================================================================
export const RotationRegressionChart: React.FC<{
  data: RotationRegressionResult;
}> = ({ data }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const W = 380;
  const H = 225;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxRt = Math.max(
    12,
    ...data.points.map((p) => Math.ceil(p.rtSec / 5) * 5 + 2),
  );
  const mapX = (deg: number) => padL + (deg / 180) * plotW;
  const mapY = (sec: number) => padT + plotH - (Math.min(maxRt, sec) / maxRt) * plotH;

  if (data.points.length === 0) {
    return (
      <div className="h-[225px] flex items-center justify-center border border-rule bg-paper text-xs font-mono text-ink-muted px-4 text-center">
        Complete 3D Mental Rotation trials to plot response latency against angular disparity.
      </div>
    );
  }

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[225px]"
        role="img"
        aria-label="Mental rotation latency versus angular disparity scatter plot"
      >
        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const val = Math.round(maxRt * frac);
          const y = mapY(val);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="#E5E2D9"
                strokeWidth="0.9"
              />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-ink-muted text-[9.5px] font-mono tabular-nums"
              >
                {val}s
              </text>
            </g>
          );
        })}

        {/* Vertical angle ticks */}
        {[0, 45, 90, 135, 180].map((deg) => {
          const x = mapX(deg);
          return (
            <g key={deg}>
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={padT + plotH}
                stroke="#E5E2D9"
                strokeWidth="0.9"
              />
              <text
                x={x}
                y={H - 12}
                textAnchor="middle"
                className="fill-ink-muted text-[9.5px] font-mono tabular-nums"
              >
                {deg}°
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line
          x1={padL}
          y1={padT + plotH}
          x2={W - padR}
          y2={padT + plotH}
          stroke="#14171A"
          strokeWidth="1.2"
        />
        <line
          x1={padL}
          y1={padT}
          x2={padL}
          y2={padT + plotH}
          stroke="#14171A"
          strokeWidth="1.2"
        />

        {/* Fitted linear regression line */}
        {data.slopeSecPerDeg !== null && data.interceptSec !== null && (
          <line
            x1={mapX(30)}
            y1={mapY(Math.max(0, data.interceptSec + data.slopeSecPerDeg * 30))}
            x2={mapX(180)}
            y2={mapY(Math.max(0, data.interceptSec + data.slopeSecPerDeg * 180))}
            stroke="#1D4ED8"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
        )}

        {/* Trial scatter points */}
        {data.points.map((pt, idx) => (
          <circle
            key={idx}
            cx={mapX(pt.angleDeg)}
            cy={mapY(pt.rtSec)}
            r={hoverIdx === idx ? 5.5 : 4}
            fill={pt.correct ? '#1D4ED8' : '#B91C1C'}
            fillOpacity={pt.correct ? 0.85 : 0.7}
            stroke="#FFFFFF"
            strokeWidth="1.2"
            className="cursor-crosshair"
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
          />
        ))}
      </svg>

      {hoverIdx !== null && data.points[hoverIdx] && (
        <div className="absolute top-2 right-3 bg-white border border-rule px-2.5 py-1 text-[11px] font-mono text-ink tabular-nums">
          {data.points[hoverIdx].angleDeg}° · {data.points[hoverIdx].rtSec}s ·{' '}
          {data.points[hoverIdx].correct ? 'Correct' : 'Miss'}
        </div>
      )}
    </div>
  );
};

// =========================================================================
// 3. Metacognitive Calibration Curve (Vividness Rating vs Objective Accuracy)
// =========================================================================
export const CalibrationCurveChart: React.FC<{
  bins: CalibrationBin[];
  totalRated: number;
}> = ({ bins, totalRated }) => {
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const W = 380;
  const H = 225;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const mapX = (rating: number) => padL + ((rating - 1) / 4) * plotW;
  const mapY = (acc: number) => padT + plotH - acc * plotH;

  if (totalRated === 0) {
    return (
      <div className="h-[225px] flex items-center justify-center border border-rule bg-paper text-xs font-mono text-ink-muted px-4 text-center">
        Enable the optional 1–5 Vividness Rating during benchmarks or drills to calibrate subjective clarity against accuracy.
      </div>
    );
  }

  const activeBins = bins.filter((b) => b.actualAccuracy !== null);
  const polyLine = activeBins
    .map((b) => `${mapX(b.rating).toFixed(1)},${mapY(b.actualAccuracy!).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-[225px]"
      role="img"
      aria-label="Metacognitive calibration curve comparing subjective vividness to accuracy"
    >
      {/* Grid */}
      {[0, 0.25, 0.5, 0.75, 1].map((acc) => {
        const y = mapY(acc);
        return (
          <g key={acc}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E5E2D9" strokeWidth="0.9" />
            <text
              x={padL - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-ink-muted text-[9.5px] font-mono tabular-nums"
            >
              {Math.round(acc * 100)}%
            </text>
          </g>
        );
      })}

      {[1, 2, 3, 4, 5].map((r) => {
        const x = mapX(r);
        return (
          <g key={r}>
            <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#E5E2D9" strokeWidth="0.9" />
            <text
              x={x}
              y={H - 12}
              textAnchor="middle"
              className="fill-ink-muted text-[9.5px] font-mono tabular-nums"
            >
              V{r}
            </text>
          </g>
        );
      })}

      {/* Ideal Perfect Calibration diagonal */}
      <line
        x1={mapX(1)}
        y1={mapY(0)}
        x2={mapX(5)}
        y2={mapY(1)}
        stroke="#9CA3AF"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />

      {/* Axes */}
      <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#14171A" strokeWidth="1.2" />
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#14171A" strokeWidth="1.2" />

      {/* Empirical calibration polyline */}
      {activeBins.length >= 2 && (
        <polyline
          points={polyLine}
          fill="none"
          stroke="#047857"
          strokeWidth="2.2"
        />
      )}

      {activeBins.map((b) => (
        <g key={b.rating}>
          <circle
            cx={mapX(b.rating)}
            cy={mapY(b.actualAccuracy!)}
            r="4.5"
            fill="#047857"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          <text
            x={mapX(b.rating)}
            y={mapY(b.actualAccuracy!) - 9}
            textAnchor="middle"
            className="fill-ink text-[9px] font-mono tabular-nums"
          >
            n={b.count}
          </text>
        </g>
      ))}
    </svg>
  );
};

// =========================================================================
// 4. Longitudinal Benchmark Trend Chart
// =========================================================================
export const LongitudinalTrendChart: React.FC<{
  benchmarks: BenchmarkSession[];
}> = ({ benchmarks }) => {
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const W = 540;
  const H = 210;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (benchmarks.length === 0) {
    return (
      <div className="h-[210px] flex items-center justify-center border border-rule bg-paper text-xs font-mono text-ink-muted px-4 text-center">
        Complete at least one Formal Timed Benchmark to establish your longitudinal trajectory.
      </div>
    );
  }

  const count = benchmarks.length;
  const mapX = (idx: number) =>
    count === 1 ? padL + plotW / 2 : padL + (idx / (count - 1)) * plotW;
  const mapY = (score: number) => padT + plotH - (score / 100) * plotH;

  const compPts = benchmarks
    .map((b, i) => `${mapX(i).toFixed(1)},${mapY(b.compositeScore).toFixed(1)}`)
    .join(' ');
  const accPts = benchmarks
    .map((b, i) => `${mapX(i).toFixed(1)},${mapY(b.overallAccuracy * 100).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-[210px]"
      role="img"
      aria-label="Longitudinal benchmark composite score trend chart"
    >
      {[0, 25, 50, 75, 100].map((v) => {
        const y = mapY(v);
        return (
          <g key={v}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E5E2D9" strokeWidth="0.9" />
            <text
              x={padL - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-ink-muted text-[9.5px] font-mono tabular-nums"
            >
              {v}
            </text>
          </g>
        );
      })}

      <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#14171A" strokeWidth="1.2" />
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#14171A" strokeWidth="1.2" />

      {count >= 2 && (
        <>
          <polyline
            points={accPts}
            fill="none"
            stroke="#525860"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <polyline
            points={compPts}
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2.4"
          />
        </>
      )}

      {benchmarks.map((b, i) => (
        <g key={b.id}>
          <circle
            cx={mapX(i)}
            cy={mapY(b.compositeScore)}
            r="4.2"
            fill="#1D4ED8"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          <text
            x={mapX(i)}
            y={H - 12}
            textAnchor="middle"
            className="fill-ink-muted text-[9.5px] font-mono tabular-nums"
          >
            Run {i + 1}
          </text>
          <text
            x={mapX(i)}
            y={mapY(b.compositeScore) - 9}
            textAnchor="middle"
            className="fill-ink text-[9.5px] font-mono font-semibold tabular-nums"
          >
            {b.compositeScore}
          </text>
        </g>
      ))}
    </svg>
  );
};
