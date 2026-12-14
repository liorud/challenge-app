import { useMemo, useState, type ReactNode } from 'react';
import { fmtInt } from '../lib/format';

/* ── Gestapelter Makro-Balken: zeigt, woraus die gegessenen Kalorien bestehen ── */
export function MacroBar({
  protein,
  carbs,
  fat,
  goalKcal
}: {
  protein: number;
  carbs: number;
  fat: number;
  goalKcal: number;
}) {
  const parts = [
    { key: 'protein', kcal: protein * 4, color: 'var(--protein)' },
    { key: 'carbs', kcal: carbs * 4, color: 'var(--carbs)' },
    { key: 'fat', kcal: fat * 9, color: 'var(--fat)' }
  ];
  const total = parts.reduce((s, p) => s + p.kcal, 0);
  const scale = Math.max(goalKcal, total) || 1;
  const over = total > goalKcal;
  return (
    <div className="macrobar" role="img" aria-label={`${fmtInt(total)} von ${fmtInt(goalKcal)} kcal`}>
      <div className="macrobar-track">
        {parts.map((p) =>
          p.kcal > 0 ? (
            <span key={p.key} style={{ width: `${(p.kcal / scale) * 100}%`, background: p.color }} />
          ) : null
        )}
      </div>
      {over && <i className="macrobar-goal" style={{ left: `${(goalKcal / scale) * 100}%` }} />}
    </div>
  );
}

/* ── Balken pro Tag mit Ziel-Linie; antippen zeigt den Wert ── */
export interface BarDatum {
  key: string;
  label: string;
  value: number;
  highlight?: boolean;
}

export function DayBars({
  data,
  goal,
  color,
  format = (v) => fmtInt(v),
  height = 120,
  goalLabel
}: {
  data: BarDatum[];
  goal?: number;
  color: string;
  format?: (v: number) => ReactNode;
  height?: number;
  goalLabel?: string;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value)) * 1.08 || 1;
  const selected = sel !== null ? data[sel] : null;
  return (
    <div className="daybars">
      <div className="daybars-readout" aria-live="polite">
        {selected ? (
          <>
            <span className="num">{format(selected.value)}</span>
            <span className="faint">{selected.label}</span>
          </>
        ) : (
          <span className="faint">{goalLabel ?? 'Tippe auf einen Balken'}</span>
        )}
      </div>
      <div className="daybars-plot" style={{ height }}>
        {goal ? <i className="daybars-goal" style={{ bottom: `${(goal / max) * 100}%` }} /> : null}
        {data.map((d, i) => (
          <button
            key={d.key}
            className={`daybars-col ${sel === i ? 'sel' : ''}`}
            onClick={() => setSel(sel === i ? null : i)}
            aria-label={`${d.label}: ${typeof format(d.value) === 'string' ? format(d.value) : fmtInt(d.value)}`}
          >
            <span
              className="daybars-bar"
              style={{
                height: d.value > 0 ? `max(4px, ${(d.value / max) * 100}%)` : 0,
                background: color,
                opacity: sel === null || sel === i ? 1 : 0.4
              }}
            />
          </button>
        ))}
      </div>
      <div className="daybars-axis">
        {data.map((d) => (
          <span key={d.key} className={d.highlight ? 'today' : ''}>
            {d.label.split(' ')[0]}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Linie für Verläufe (z. B. Gewicht) ── */
export function Sparkline({
  values,
  color,
  height = 44,
  width = 140,
  showDot = true
}: {
  values: number[];
  color: string;
  height?: number;
  width?: number;
  showDot?: boolean;
}) {
  const path = useMemo(() => {
    if (values.length < 2) return null;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const pad = 4;
    const pts = values.map((v, i) => [
      pad + (i / (values.length - 1)) * (width - pad * 2),
      pad + (1 - (v - min) / span) * (height - pad * 2)
    ]);
    return { d: pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '), last: pts[pts.length - 1] };
  }, [values, width, height]);

  if (!path) return <div style={{ height }} />;
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <path d={path.d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {showDot && <circle cx={path.last[0]} cy={path.last[1]} r={3.5} fill={color} stroke="var(--bg)" strokeWidth={2} />}
    </svg>
  );
}

/* ── Fortschrittsring ── */
export function Ring({
  value,
  size = 56,
  stroke = 6,
  color,
  children
}: {
  value: number;
  size?: number;
  stroke?: number;
  color: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      {children && <div className="ring-center">{children}</div>}
    </div>
  );
}

/* ── Aktivitätskalender: Wochen als Spalten, Mo–So als Zeilen ── */
export function Heatmap({
  days,
  level,
  today
}: {
  days: string[];
  level: (d: string) => 0 | 1 | 2;
  today: string;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const cols: string[][] = [];
  days.forEach((d, i) => {
    if (i % 7 === 0) cols.push([]);
    cols[cols.length - 1].push(d);
  });
  return (
    <div className="heatmap-wrap">
      <div className="heatmap" role="grid" aria-label="Aktive Tage">
        {cols.map((col, ci) => (
          <div key={ci} className="heatmap-col" role="row">
            {col.map((d) => {
              const l = d > today ? -1 : level(d);
              return (
                <button
                  key={d}
                  role="gridcell"
                  className={`heat l${l} ${d === today ? 'today' : ''} ${sel === d ? 'sel' : ''}`}
                  disabled={l < 0}
                  aria-label={`${d}: ${l === 2 ? 'gegessen und trainiert' : l === 1 ? 'aktiv' : 'nicht aktiv'}`}
                  onClick={() => setSel(sel === d ? null : d)}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="heatmap-legend">
        <span className="faint">{sel ? new Date(sel + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Letzte 16 Wochen'}</span>
        <span className="heatmap-key">
          <i className="heat l0" /> nichts
          <i className="heat l1" /> eingetragen
          <i className="heat l2" /> mit Training
        </span>
      </div>
    </div>
  );
}
