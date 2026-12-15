import { EXTRA, extraText } from '../lib/nutrients';
import type { ExtraNutrient, FoodEntry, Goals } from '../lib/types';
import { isPending, type Totals } from '../lib/stats';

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
  variant,
  foods
}: {
  list: ExtraNutrient[];
  totals: Totals;
  goals: Goals;
  variant: 'compact' | 'rows';
  /** Einträge des Tages, um fehlende Angaben zu nennen */
  foods?: FoodEntry[];
}) {
  if (!list.length) return null;
  // Nicht jede Packung nennt alle Werte, dann ist die Summe zu niedrig
  const missing = foods?.length
    ? list.map((n) => ({ n, count: foods.filter((f) => f[n] === undefined).length })).filter((m) => m.count > 0)
    : [];
  // Zucker aus Obst, Gemüse und Milch zählt nicht mit, das soll man sehen
  const naturalSugar =
    variant === 'rows' && list.includes('sugar') && foods
      ? foods.filter((f) => f.naturalSugar && !isPending(f)).reduce((s, f) => s + (f.sugar ?? 0), 0)
      : 0;
  return (
    <>
    <div className={variant === 'compact' ? 'extra-compact' : 'macro-rows extra-rows'}>
      {list.map((n) => {
        const m = EXTRA[n];
        const value = totals[n];
        const goal = goals[n];
        const over = m.kind === 'max' && value > goal;
        const color = over ? 'var(--bad)' : m.color;
        const goalText = `${m.kind === 'max' ? 'max. ' : ''}${extraText(n, goal)}`;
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
    {naturalSugar >= 1 && (
      <p className="hint-text extra-missing">
        Dazu {fmt(naturalSugar, 0)} g Zucker aus Obst, Gemüse und Milch. Der zählt nicht mit, nur zugesetzter Zucker, Saft und Honig.
      </p>
    )}
    {missing.length > 0 && (
      <p className="hint-text extra-missing">
        Ohne Angabe: {missing.map((m) => `${EXTRA[m.n].label} bei ${m.count} von ${foods!.length} ${foods!.length === 1 ? 'Eintrag' : 'Einträgen'}`).join(', ')}.
        Die Summe ist dann etwas zu niedrig.
      </p>
    )}
    </>
  );
}
