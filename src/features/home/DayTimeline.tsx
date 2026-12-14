import { timeToMinutes } from '../../lib/date';
import { fmtHoursMin, fmtInt, fmtMinutes } from '../../lib/format';
import type { CardioEntry, FoodEntry, MealType, SleepEntry, StrengthWorkout } from '../../lib/types';

const MEAL_LABEL: Record<MealType, string> = {
  breakfast: 'Frühstück',
  lunch: 'Mittagessen',
  dinner: 'Abendessen',
  snack: 'Snack'
};

interface Props {
  sleep?: SleepEntry;
  foods: FoodEntry[];
  cardio: CardioEntry[];
  strength: StrengthWorkout[];
  isToday: boolean;
}

const pct = (min: number) => `${(Math.max(0, Math.min(1440, min)) / 1440) * 100}%`;

/** 24-Stunden-Leiste: wann du geschlafen, gegessen und trainiert hast */
export function DayTimeline({ sleep, foods, cardio, strength, isToday }: Props) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // Schlaf: vom Einschlafen (falls nach Mitternacht) bis zum Aufwachen
  let sleepSeg: [number, number] | null = null;
  if (sleep) {
    const wake = timeToMinutes(sleep.wake);
    const bed = timeToMinutes(sleep.bedtime);
    sleepSeg = [bed < wake ? bed : 0, wake];
  }

  // Mahlzeiten zusammenfassen: eine Markierung pro Mahlzeit
  const meals = new Map<MealType, { min: number; kcal: number }>();
  foods.forEach((f) => {
    const m = timeToMinutes(f.time);
    const cur = meals.get(f.meal);
    meals.set(f.meal, { min: cur ? Math.min(cur.min, m) : m, kcal: (cur?.kcal ?? 0) + f.kcal });
  });

  const workouts = [
    ...cardio.map((c) => ({ id: c.id, start: timeToMinutes(c.time), dur: c.durationMin })),
    ...strength.map((w) => ({ id: w.id, start: timeToMinutes(w.time), dur: w.durationMin }))
  ];
  const trainMin = workouts.reduce((s, w) => s + w.dur, 0);

  return (
    <div className="timeline">
      <div className="timeline-track" role="img" aria-label="Tagesverlauf">
        {[6, 12, 18].map((h) => (
          <i key={h} className="timeline-grid" style={{ left: pct(h * 60) }} />
        ))}
        {sleepSeg && (
          <span className="timeline-sleep" style={{ left: pct(sleepSeg[0]), width: pct(sleepSeg[1] - sleepSeg[0]) }} />
        )}
        {workouts.map((w) => (
          <span key={w.id} className="timeline-workout" style={{ left: pct(w.start), width: `max(6px, ${pct(w.dur)})` }} />
        ))}
        {[...meals.entries()].map(([meal, v]) => (
          <span key={meal} className="timeline-meal" style={{ left: pct(v.min) }} title={`${MEAL_LABEL[meal]}, ${fmtInt(v.kcal)} kcal`} />
        ))}
        {isToday && <span className="timeline-now" style={{ left: pct(nowMin) }} />}
      </div>
      <div className="timeline-axis" aria-hidden="true">
        <span>0</span>
        <span>6</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>
      <div className="timeline-legend">
        <span>
          <i className="dot" style={{ color: 'var(--sleep)' }} />
          {sleep ? fmtHoursMin(sleep.hours) : 'Kein Schlaf eingetragen'}
        </span>
        <span>
          <i className="dot" style={{ color: 'var(--kcal)' }} />
          {meals.size === 1 ? '1 Mahlzeit' : `${meals.size} Mahlzeiten`}
        </span>
        <span>
          <i className="dot" style={{ color: 'var(--move)' }} />
          {workouts.length ? `${fmtMinutes(trainMin)} Training` : 'Kein Training'}
        </span>
      </div>
    </div>
  );
}
