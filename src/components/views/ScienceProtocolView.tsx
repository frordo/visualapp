import React from 'react';
import { ArrowRight } from 'lucide-react';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { DomainId } from '../../types/spatial';

interface ScienceProtocolViewProps {
  onStartBenchmark: () => void;
  onStartDrill: (domain: DomainId) => void;
}

const LITERATURE_PILLARS = [
  {
    index: '01',
    citation: 'Uttal et al. (2013) · Psychological Bulletin (217 Studies)',
    title: 'Spatial Skills Are Highly Malleable, Durable & Transferable',
    finding:
      'Meta-analysis across 217 training interventions established a robust average gain of Hedges’s g = 0.47—roughly half a standard deviation—with gains persisting over delays and transferring to untaught STEM and geometric tasks.',
    designLink:
      'Orthogon distributes practice across Uttal’s 2×2 spatial taxonomy (Intrinsic vs. Extrinsic × Static vs. Dynamic) rather than isolating one puzzle type.',
  },
  {
    index: '02',
    citation: 'Shepard & Metzler (1971) · Science',
    title: 'Analog Mental Rotation & Angular Velocity Slope',
    finding:
      'Human response time on chiral 3D polycubes scales linearly with angular disparity (30° to 180°), demonstrating continuous internal spatial transformation rather than symbolic verbal matching.',
    designLink:
      'Module 01 generates verified chiral 3D polycubes at exact calibrated angles and fits an OLS regression slope (°/sec) in Analytics so you track actual rotation speed gains.',
  },
  {
    index: '03',
    citation: 'Sheryl Sorby (2009–2021) · Developing Spatial Thinking',
    title: 'Engineering Graphics & Interactive Error Calibration',
    finding:
      'Decades of engineering cohorts prove that structured progression across isometric/orthographic views, cross-sections, surface folding, and multi-axis rotation dramatically improves PSVT:R scores and STEM retention.',
    designLink:
      'Modules 02, 03, and 04 pair authentic architectural stimuli with live 3D proofs—unfolding nets, separating sliced solids, and snapping cameras into orthographic alignment.',
  },
  {
    index: '04',
    citation: 'Kosslyn, Pearson & Active Mental Whiteboard Protocol',
    title: 'Replacing Passive Daydreaming with Verifiable Imagery Loops',
    finding:
      'Passive visualization tips (staring at an object, holding an afterimage, walking a mental room) stall when the mind receives no objective error signal. Pairing imagery holds with reconstruction and confidence ratings trains both vividness and metacognitive accuracy.',
    designLink:
      'Modules 05 and 06 operationalize afterimage holding and blind spatial updating with exact IoU scoring, trajectory proofs, and optional 1–5 VVIQ vividness calibration.',
  },
];

export const ScienceProtocolView: React.FC<ScienceProtocolViewProps> = ({
  onStartBenchmark,
  onStartDrill,
}) => {
  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-10">
      {/* Header */}
      <section className="border-b border-rule pb-6 space-y-2">
        <p className="text-xs font-mono text-ink-muted">
          Cognitive Science Basis &amp; Training Cadence
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink text-balance">
          Why Active Error-Corrected Visualization Outperforms Passive Practice
        </h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-3xl leading-relaxed">
          Every module in Orthogon translates peer-reviewed spatial cognition paradigms into verifiable mental transformations with immediate 3D visual feedback—closing the gap between subjective mental imagery and physical geometry.
        </p>
      </section>

      {/* Four Evidence Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {LITERATURE_PILLARS.map((item) => (
          <article key={item.index} className="border border-rule bg-white p-6 space-y-3">
            <div className="text-xs font-mono text-ink-muted">
              {item.index} · {item.citation}
            </div>
            <h2 className="text-base font-bold text-ink">{item.title}</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              {item.finding}
            </p>
            <p className="text-xs text-ink pt-3 border-t border-rule leading-relaxed">
              <strong className="font-semibold">Lab implementation:</strong>{' '}
              {item.designLink}
            </p>
          </article>
        ))}
      </section>

      {/* Recommended Weekly Protocol */}
      <section className="border border-rule bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
          <h2 className="text-lg font-bold text-ink">
            Recommended Weekly Training Protocol
          </h2>
          <span className="text-xs font-mono text-ink-muted">
            Desirable Difficulty Target: 75–80% Accuracy
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-paper border border-rule p-4 space-y-1.5">
            <div className="text-xs font-mono text-blueprint font-semibold">
              Weekly Anchor · 8 Minutes
            </div>
            <h3 className="text-sm font-bold text-ink">
              1. Formal Timed Benchmark
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Run one standardized 18-item timed assessment per week under consistent conditions. Inspect your 6-axis radar and rotation velocity slope to identify your lowest-scoring domain.
            </p>
          </div>

          <div className="bg-paper border border-rule p-4 space-y-1.5">
            <div className="text-xs font-mono text-blueprint font-semibold">
              Daily Habit · 5 Minutes
            </div>
            <h3 className="text-sm font-bold text-ink">
              2. Adaptive Targeted Drills
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Short daily sessions outperform weekly marathons for visual working memory consolidation. Spend 5 focused minutes on your weakest module in Adaptive mode, rotating through all six over the week.
            </p>
          </div>

          <div className="bg-paper border border-rule p-4 space-y-1.5">
            <div className="text-xs font-mono text-blueprint font-semibold">
              After Every Miss · 15 Seconds
            </div>
            <h3 className="text-sm font-bold text-ink">
              3. Interactive 3D Proof Inspection
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Do not rush past errors. Scrub the 3D rotation alignment, drag the cube-net folding hinge, or split the cross-section solid slowly while consciously re-running the motion in your mind&rsquo;s eye.
            </p>
          </div>
        </div>
      </section>

      {/* Domain Taxonomy Quick Reference */}
      <section className="border border-rule bg-white">
        <div className="px-6 py-4 border-b border-rule flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink">
            Module Mapping to Cognitive Taxonomy
          </h2>
          <button
            type="button"
            onClick={onStartBenchmark}
            className="text-xs font-semibold text-blueprint hover:underline whitespace-nowrap"
          >
            Start Benchmark →
          </button>
        </div>
        <div className="divide-y divide-rule">
          {DOMAIN_ORDER.map((id) => {
            const d = DOMAINS[id];
            return (
              <div
                key={id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-ink-muted">
                    <span className="text-ink font-semibold">{d.index}</span>
                    <span>·</span>
                    <span>{d.uttalCategory}</span>
                    <span>·</span>
                    <span>{d.sourceRef}</span>
                  </div>
                  <div className="text-sm font-bold text-ink">{d.title}</div>
                  <p className="text-xs text-ink-muted">{d.protocolNote}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartDrill(id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors shrink-0 whitespace-nowrap"
                >
                  Open Drill
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
