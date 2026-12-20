import React, { useState } from 'react';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { RotationRegressionResult } from '../../engine/psychometrics';
import { BenchmarkSession, DomainId } from '../../types/spatial';

// =========================================================================
// 1. Category Radar Chart
// =========================================================================
export const SpatialRadarChart: React.FC<{
  scores: Record<DomainId, number>;
  baselineScores?: Record<DomainId, number> | null;
}> = ({ scores, baselineScores }) => {
  const cx = 215;
  const cy = 166;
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
      viewBox="0 0 430 332"
      className="w-full h-[278px]"
      role="img"
      aria-label="Scores by puzzle category radar chart"
    >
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

      {DOMAIN_ORDER.map((id, idx) => {
        const end = vertexAt(idx, 1);
        const labelPt = vertexAt(idx, 1.32);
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
              y={labelPt.y - 3}
              textAnchor="middle"
              className="fill-ink text-[9.5px] font-sans font-medium"
            >
              {DOMAINS[id].shortTitle}
            </text>
            <text
              x={labelPt.x}
              y={labelPt.y + 9}
              textAnchor="middle"
              className="fill-ink-muted text-[9.5px] font-sans tabular-nums"
            >
              {val}
            </text>
          </g>
        );
      })}

      {baselineScores && (
        <polygon
          points={toPolygon(baselineScores)}
          fill="none"
          stroke="#525860"
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
      )}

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
// 2. Block Rotation Time vs Turn Angle Scatter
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
      <div className="h-[225px] flex items-center justify-center border border-rule bg-paper text-xs text-ink-muted px-4 text-center">
        Solve a few 3D block rotation puzzles to plot solve time against turn angle.
      </div>
    );
  }

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[225px]"
        role="img"
        aria-label="3D block rotation solve time versus turn angle chart"
      >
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
                className="fill-ink-muted text-[9.5px] font-sans tabular-nums"
              >
                {val}s
              </text>
            </g>
          );
        })}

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
                className="fill-ink-muted text-[9.5px] font-sans tabular-nums"
              >
                {deg}°
              </text>
            </g>
          );
        })}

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
        <div className="absolute top-2 right-3 bg-white border border-rule px-2.5 py-1 text-xs text-ink tabular-nums">
          {data.points[hoverIdx].angleDeg}° · {data.points[hoverIdx].rtSec}s ·{' '}
          {data.points[hoverIdx].correct ? 'Right' : 'Miss'}
        </div>
      )}
    </div>
  );
};

// =========================================================================
// 3. Score History Across Mixed Sets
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
      <div className="h-[210px] flex items-center justify-center border border-rule bg-paper text-xs text-ink-muted px-4 text-center">
        Finish at least one mixed set to track your scores over time.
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
      aria-label="Mixed set score history chart"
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
              className="fill-ink-muted text-[9.5px] font-sans tabular-nums"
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
            className="fill-ink-muted text-[9.5px] font-sans tabular-nums"
          >
            Set {i + 1}
          </text>
          <text
            x={mapX(i)}
            y={mapY(b.compositeScore) - 9}
            textAnchor="middle"
            className="fill-ink text-[9.5px] font-sans font-medium tabular-nums"
          >
            {b.compositeScore}
          </text>
        </g>
      ))}
    </svg>
  );
};
