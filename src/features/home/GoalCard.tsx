import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { GOAL } from '../../lib/calc';
import { addDays, dateFromKey, keyFromDate, startOfWeek, todayKey } from '../../lib/date';
import { fmt1 } from '../../lib/format';
import { rateText, weightProjection, weightTrend } from '../../lib/plan';
import { totalsByDay } from '../../lib/stats';
import type { DayKey } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

const monthName = new Intl.DateTimeFormat('de-DE', { month: 'long' });

/** "Mitte März", im nächsten Jahr mit Jahreszahl */
const roughDate = (k: DayKey) => {
  const d = dateFromKey(k);
  const part = d.getDate() <= 10 ? 'Anfang' : d.getDate() <= 20 ? 'Mitte' : 'Ende';
  const year = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${part} ${monthName.format(d)}${year}`;
};

/** Zielgewicht mit Prognose und wie die Woche läuft */
export function GoalCard() {
  const s = useStore();
  const open = useUI((u) => u.open);
  const p = s.profile!;
  const today = todayKey();
  const proj = weightProjection(p, s.weights, today);
  const trend = proj ? null : weightTrend(s.weights, 28, today);

  const week = useMemo(() => {
    const weekStart = startOfWeek(today);
    // Tage vor der Anmeldung zählen nicht mit
    const joined = keyFromDate(new Date(p.createdAt));
    const start = joined > weekStart ? joined : weekStart;
    const byDay = totalsByDay(s.foods.filter((f) => f.date >= start && f.date <= today));
    const proteinOk = (d: DayKey) => (byDay.get(d)?.protein ?? 0) >= s.goals.protein * 0.9;
    const kcalOk = (d: DayKey) => {
      const t = byDay.get(d);
      if (!t) return false;
      const k = t.kcal / s.goals.kcal;
      return p.goal === 'gain' ? k >= 0.9 : p.goal === 'maintain' ? Math.abs(k - 1) <= 0.1 : k >= 0.7 && k <= 1.08;
    };
    // Abgeschlossene Tage zählen immer, heute erst, wenn das Ziel schon erreicht ist
    const count = (ok: (d: DayKey) => boolean) => {
      let hit = 0;
      let of = 0;
      for (let d = start; d < today; d = addDays(d, 1)) {
        of++;
        if (ok(d)) hit++;
      }
      if (ok(today)) {
        hit++;
        of++;
      }
      return { hit, of };
    };
    const inWeek = (d: DayKey) => d >= weekStart && d <= today;
    const strength = s.strength.filter((w) => inWeek(w.date)).length;
    const all = strength + s.cardio.filter((c) => inWeek(c.date)).length;
    return { protein: count(proteinOk), kcal: count(kcalOk), strength, all };
  }, [s.foods, s.strength, s.cardio, s.goals, p.goal, p.createdAt, today]);

  const strengthFocus = p.goal === 'recomp' || p.goal === 'gain';
  const trainingGoal = strengthFocus ? Math.min(3, s.goals.workoutsPerWeek) : s.goals.workoutsPerWeek;

  let text: string;
  if (proj) {
    const left = `Noch ${fmt1(Math.abs(proj.remaining))} kg.`;
    if (Math.abs(proj.remaining) < 0.3) text = 'Zielgewicht erreicht. Leg in deinem Profil ein neues Ziel fest.';
    else if (proj.wrongWay) text = `${left} Zuletzt ging es in die andere Richtung (${rateText(proj.rate)}). Prüf, ob du alles einträgst.`;
    else if (proj.eta && proj.source === 'trend') text = `${left} Bei deinem Tempo (${rateText(proj.rate)}) etwa ${roughDate(proj.eta)}.`;
    else if (proj.eta) text = `${left} Nach Plan (${rateText(proj.rate)}) etwa ${roughDate(proj.eta)}. Wieg dich ab und zu, dann rechnet die App mit deinem echten Tempo.`;
    else text = left;
  } else if (p.goal === 'recomp') {
    text = 'Beim Straffen zählen Protein und Krafttraining mehr als die Waage.';
  } else if (trend) {
    text = `Dein Gewicht: ${rateText(trend.perWeek)}.`;
  } else {
    text = 'Leg im Profil ein Zielgewicht fest, dann zeigt dir die App, wann du es erreichst.';
  }

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Dein Ziel</h2>
        <button className="section-action" onClick={() => open({ kind: 'profile' })}>
          Anpassen <ChevronRight size={14} style={{ verticalAlign: '-2px' }} />
        </button>
      </div>
      <div className="glass card goal-card">
        <div className="goal-top">
          <span className="goal-name">{GOAL[p.goal].label}</span>
          {proj && (
            <span className="num goal-weights">
              {fmt1(proj.current)} <span className="faint">von {fmt1(proj.target)} kg</span>
            </span>
          )}
        </div>
        {proj && (
          <div className="bar goal-bar" style={{ color: 'var(--weight)' }}>
            <span style={{ width: `${Math.max(2, proj.progress * 100)}%` }} />
          </div>
        )}
        <p className="goal-text">{text}</p>
        <dl className="goal-week">
          <div>
            <dt>Protein-Ziel</dt>
            <DayCount {...week.protein} />
          </div>
          <div>
            <dt>Kalorien im Plan</dt>
            <DayCount {...week.kcal} />
          </div>
          <div>
            <dt>{strengthFocus ? 'Krafttraining' : 'Training'}</dt>
            <dd className="num">
              {strengthFocus ? week.strength : week.all}
              <span className="faint"> von {trainingGoal}</span>
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

/** "3 von 5 Tagen", vor dem ersten vollen Tag "heute offen" */
function DayCount({ hit, of }: { hit: number; of: number }) {
  if (of === 0) {
    return (
      <dd className="num">
        <span className="faint">heute offen</span>
      </dd>
    );
  }
  return (
    <dd className="num">
      {hit}
      <span className="faint"> von {of} {of === 1 ? 'Tag' : 'Tagen'}</span>
    </dd>
  );
}
