import { EXTRA } from '../lib/nutrients';
import type { ExtraNutrient, Goals } from '../lib/types';
import type { Totals } from '../lib/stats';

const fmt = (v: number, decimals: number) =>
  v.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: decimals });

/**
 * Ballaststoffe, Zucker usw. für einen Tag.
 * compact: kleine Werte unter den Makros (Home), rows: Zeilen mit Balken (Ernährung).
 */
export function ExtraNutrients({
  list,
  totals,
  goals,
  variant
}: {
  list: ExtraNutrient[];
  totals: Totals;
  goals: Goals;
  variant: 'compact' | 'rows';
}) {
  if (!list.length) return null;
  return (
    <div className={variant === 'compact' ? 'extra-compact' : 'macro-rows extra-rows'}>
      {list.map((n) => {
        const m = EXTRA[n];
        const value = totals[n];
        const goal = goals[n];
        const over = m.kind === 'max' && value > goal;
        const color = over ? 'var(--bad)' : m.color;
        const goalText = `${m.kind === 'max' ? 'max. ' : ''}${fmt(goal, m.decimals)} g`;
        if (variant === 'compact') {
          return (
            <div key={n} className="extra-stat">
              <span className="macro-stat-label">
                <i className="dot" style={{ color: m.color }} />
                {m.short}
              </span>
              <span className={`num macro-stat-value ${over ? 'over' : ''}`}>
                {fmt(value, m.decimals)}
                <span className="faint"> / {goalText}</span>
              </span>
            </div>
          );
        }
        return (
          <div key={n} className="macro-row">
            <div className="macro-row-top">
              <span>
                <i className="dot" style={{ color: m.color }} /> {m.label}
              </span>
              <span className={`num ${over ? 'over' : ''}`}>
                {fmt(value, m.decimals)}
                <span className="faint"> / {goalText}</span>
              </span>
            </div>
            <div className={`bar ${m.kind === 'max' ? 'bar-limit' : ''}`} style={{ color }}>
              <span style={{ width: `${Math.min(100, goal ? (value / goal) * 100 : 0)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
