import React from 'react';
import { VIVIDNESS_LABELS } from '../../data/domains';

interface VividnessSelectorProps {
  value: number | null;
  onChange: (rating: number) => void;
  disabled?: boolean;
}

export const VividnessSelector: React.FC<VividnessSelectorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="border border-rule bg-white px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
        <span className="text-xs font-semibold text-ink">
          Mental Image Vividness (Optional Calibration)
        </span>
        <span className="text-xs text-ink-muted">
          {value ? VIVIDNESS_LABELS[value].desc : 'Rate how clearly you saw the geometry in your mind'}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((score) => {
          const active = value === score;
          return (
            <button
              key={score}
              type="button"
              disabled={disabled}
              onClick={() => onChange(score)}
              className={`px-2 py-2 text-xs font-mono tabular-nums border transition-colors whitespace-nowrap ${
                active
                  ? 'border-blueprint bg-blueprint text-white font-medium'
                  : 'border-rule bg-paper text-ink hover:border-rule-strong hover:bg-parchment'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {VIVIDNESS_LABELS[score].short}
            </button>
          );
        })}
      </div>
    </div>
  );
};
