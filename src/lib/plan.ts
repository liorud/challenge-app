import { baseTdee, enduranceFocus, expectedWeeklyChange, losesWeight } from './calc';
import { addDays, daysBetween, todayKey } from './date';
import { fmt1, fmtInt } from './format';
import type { DayKey, FoodEntry, Goals, Profile, WeightEntry } from './types';

/** Drei Punkte, worauf es bei diesem Ziel ankommt, mit den Zahlen der Person */
export function planPoints(p: Profile, g: Goals, workoutsPerWeek = g.workoutsPerWeek): string[] {
  const protein = `Iss jeden Tag etwa ${fmtInt(g.protein)} g Protein, verteilt auf mehrere Mahlzeiten.`;
  const endurance = enduranceFocus(p);
  switch (p.goal) {
    case 'recomp':
      return [
        protein,
        `Trainiere ${workoutsPerWeek}× pro Woche, davon mindestens 3× Kraft. Ohne Krafttraining baut der Körper keine Muskeln auf.`,
        'Die Waage sinkt langsamer als beim reinen Abnehmen. Achte zusätzlich auf deine Kraftwerte und darauf, wie die Kleidung sitzt.'
      ];
    case 'lose':
      return [
        protein,
        `Bleib im Schnitt bei ${fmtInt(g.kcal)} kcal. Ein Tag drüber ist kein Problem, entscheidend ist die Woche.`,
        endurance
          ? `Trainiere ${workoutsPerWeek}× pro Woche. Zwei kurze Krafteinheiten dazu helfen, die Muskeln beim Abnehmen zu halten.`
          : `Trainiere ${workoutsPerWeek}× pro Woche, am besten auch mit Gewichten, damit beim Abnehmen Fett und nicht Muskeln verschwinden.`
      ];
    case 'gain':
      return [
        protein,
        `Iss jeden Tag etwa ${fmtInt(g.kcal)} kcal, also etwas mehr als du verbrauchst.`,
        `Trainiere ${workoutsPerWeek}× pro Woche Kraft und steigere Gewicht oder Wiederholungen. Die App schlägt dir die nächste Steigerung vor.`
      ];
    default:
      return [
        protein,
        `Iss etwa ${fmtInt(g.kcal)} kcal pro Tag, dann bleibt dein Gewicht stabil.`,
        `Trainiere ${workoutsPerWeek}× pro Woche${endurance ? '' : ', eine Mischung aus Kraft und Ausdauer ist ideal'}.`
      ];
  }
}

/**
 * Gewichtstrend als Gerade durch die Wiegungen der letzten Wochen.
 * Braucht mindestens zwei Wiegungen mit einer Woche Abstand.
 */
export function weightTrend(weights: WeightEntry[], days = 28, today = todayKey()) {
  const from = addDays(today, -days);
  const pts = weights.filter((w) => w.date >= from && w.date <= today);
  if (pts.length < 2) return null;
  const span = daysBetween(pts[pts.length - 1].date, pts[0].date);
  if (span < 7) return null;
  const xs = pts.map((w) => daysBetween(from, w.date));
  const ys = pts.map((w) => w.kg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (ys[i] - my);
    den += (x - mx) ** 2;
  });
  if (!den) return null;
  const perDay = num / den;
  return { perWeek: perDay * 7, perDay, span, count: pts.length, from };
}

export interface Projection {
  start: number;
  current: number;
  target: number;
  /** 0 bis 1 */
  progress: number;
  remaining: number;
  /** kg pro Woche, mit Vorzeichen */
  rate: number;
  source: 'trend' | 'plan';
  eta: DayKey | null;
  /** Der Trend geht in die falsche Richtung */
  wrongWay: boolean;
}

/** Wie weit ist das Zielgewicht weg, und wann ist es bei diesem Tempo erreicht? */
export function weightProjection(p: Profile, weights: WeightEntry[], today = todayKey()): Projection | null {
  const target = p.targetWeightKg;
  if (!target) return null;
  const current = p.weightKg;
  const start = p.startWeightKg;
  const total = target - start;
  const progress = total ? Math.max(0, Math.min(1, (current - start) / total)) : 1;
  const remaining = target - current;
  const trend = weightTrend(weights, 28, today);
  const rate = trend ? trend.perWeek : expectedWeeklyChange(p);
  const towards = remaining !== 0 && Math.sign(rate) === Math.sign(remaining) && Math.abs(rate) > 0.02;
  const weeks = towards ? remaining / rate : null;
  const eta = weeks !== null && weeks < 260 ? addDays(today, Math.round(weeks * 7)) : null;
  return {
    start,
    current,
    target,
    progress,
    remaining,
    rate,
    source: trend ? 'trend' : 'plan',
    eta,
    wrongWay: Boolean(trend && remaining !== 0 && Math.abs(rate) > 0.05 && Math.sign(rate) !== Math.sign(remaining))
  };
}

/**
 * Lernt den tatsächlichen Verbrauch aus Essen und Gewichtsverlauf:
 * Verbrauch = durchschnittlich gegessen − Gewichtsänderung × 7.700 kcal.
 * Zählt nur Tage, an denen erkennbar vollständig eingetragen wurde (mindestens 800 kcal).
 */
export function learnedTdee(foods: FoodEntry[], weights: WeightEntry[], today = todayKey()) {
  const trend = weightTrend(weights, 28, today);
  if (!trend || trend.span < 14 || trend.count < 3) return null;
  const kcalByDay = new Map<DayKey, number>();
  for (const f of foods) {
    if (f.date < trend.from || f.date >= today) continue;
    kcalByDay.set(f.date, (kcalByDay.get(f.date) ?? 0) + f.kcal);
  }
  const full = [...kcalByDay.values()].filter((k) => k >= 800);
  if (full.length < 10 || full.length < trend.span * 0.6) return null;
  const avg = full.reduce((a, b) => a + b, 0) / full.length;
  const estimate = avg - trend.perDay * 7700;
  if (estimate < 1200 || estimate > 5000) return null;
  return { tdee: Math.round(estimate / 10) * 10, days: full.length, avgIntake: avg, perWeek: trend.perWeek };
}

/** Lohnt sich der Hinweis? Erst ab 150 kcal Unterschied zur aktuellen Rechnung. */
export const tdeeSuggestion = (p: Profile, foods: FoodEntry[], weights: WeightEntry[]) => {
  const learned = learnedTdee(foods, weights);
  if (!learned) return null;
  const current = baseTdee(p);
  return Math.abs(learned.tdee - current) >= 150 ? { ...learned, current } : null;
};

/** Text wie "−0,4 kg pro Woche" */
export const rateText = (kgPerWeek: number) =>
  `${kgPerWeek > 0 ? '+' : kgPerWeek < 0 ? '−' : '±'}${fmt1(Math.abs(kgPerWeek))} kg pro Woche`;

export const goalDirectionWord = (p: Profile) => (losesWeight(p.goal) ? 'abnehmen' : p.goal === 'gain' ? 'zunehmen' : 'halten');
