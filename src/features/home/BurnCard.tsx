import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { burnToday } from '../../lib/burn';
import { todayKey } from '../../lib/date';
import { fmtInt } from '../../lib/format';
import { foodsOn, sumFoods } from '../../lib/stats';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

/** Verbrauch heute, geschätzt und ohne Eintippen. Läuft jede Minute mit. */
export function BurnCard() {
  const s = useStore();
  const open = useUI((u) => u.open);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const today = todayKey();
  const burn = burnToday({
    profile: s.profile!,
    goals: s.goals,
    settings: s.settings,
    sleep: s.sleep,
    cardio: s.cardio,
    strength: s.strength,
    steps: s.steps[today],
    today,
    now
  });
  const eaten = sumFoods(foodsOn(s.foods, today)).kcal;
  const balance = Math.round(eaten - burn.total);

  const parts = [
    { key: 'sleep', label: 'Schlaf', value: burn.sleep, color: 'var(--burn-sleep)' },
    { key: 'rest', label: 'Grundumsatz', value: burn.rest, color: 'var(--burn-rest)' },
    { key: 'daily', label: 'Alltag', value: burn.daily, color: 'var(--burn-daily)' },
    { key: 'training', label: 'Training', value: burn.training, color: 'var(--burn-training)' }
  ];
  const scale = Math.max(burn.projected, burn.total, 1);

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Verbrauch heute</h2>
        <span className="muted">geschätzt</span>
      </div>
      <div className="glass card burn-card">
        <div className="burn-top">
          <p className="burn-main">
            <span className="num burn-total">{fmtInt(burn.total)}</span>
            <span className="muted"> kcal bis jetzt</span>
          </p>
          <p className="burn-projected">
            <span className="num">{fmtInt(burn.projected)}</span>
            <span className="faint"> am ganzen Tag</span>
          </p>
        </div>

        {/* Gefüllt ist, was schon verbraucht ist, die Spur zeigt den Rest des Tages */}
        <div className="burn-bar" role="img" aria-label={`${fmtInt(burn.total)} von etwa ${fmtInt(burn.projected)} kcal verbraucht`}>
          {parts
            .filter((p) => p.value > 0)
            .map((p) => (
              <span key={p.key} style={{ width: `${(p.value / scale) * 100}%`, background: p.color }} />
            ))}
        </div>

        <dl className="burn-legend">
          {parts.map((p) => (
            <div key={p.key}>
              <dt>
                <i className="dot" style={{ color: p.color }} />
                {p.label}
              </dt>
              <dd className="num">{fmtInt(p.value)}</dd>
            </div>
          ))}
        </dl>

        <button className="burn-steps" onClick={() => open({ kind: 'steps' })}>
          <Icon name="footprint" size={18} />
          <span className="burn-steps-main">
            {burn.steps ? (
              <>
                <span className="num">{fmtInt(burn.steps.n)}</span> Schritte, etwa <span className="num">{fmtInt(burn.steps.kcal)}</span> kcal
              </>
            ) : (
              'Schritte eintragen'
            )}
          </span>
          <span className="faint burn-steps-hint">{burn.steps ? `um ${s.steps[today].time}` : 'macht es genauer'}</span>
          <ChevronRight size={16} className="faint" />
        </button>

        <p className="burn-note">
          {eaten > 0 &&
            (balance <= 0
              ? `Bisher ${fmtInt(eaten)} kcal gegessen, ${fmtInt(-balance)} weniger als verbraucht. `
              : `Bisher ${fmtInt(eaten)} kcal gegessen, ${fmtInt(balance)} mehr als verbraucht. `)}
          {burn.lastNight
            ? `Letzte Nacht hast du im Schlaf etwa ${fmtInt(burn.lastNight.kcal)} kcal verbrannt.`
            : 'Trag deinen Schlaf ein, dann wird die Nacht genauer.'}
        </p>
      </div>
    </section>
  );
}
