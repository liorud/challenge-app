import type { ActivityLevel, CardioType, Goals, GoalType, Profile } from './types';

export const ACTIVITY: Record<ActivityLevel, { factor: number; label: string; hint: string }> = {
  sedentary: { factor: 1.2, label: 'Kaum aktiv', hint: 'Sitzender Alltag, kaum oder kein Training' },
  light: { factor: 1.375, label: 'Leicht aktiv', hint: '1–2 Trainings pro Woche oder viel zu Fuß unterwegs' },
  moderate: { factor: 1.55, label: 'Aktiv', hint: '3–4 Trainings pro Woche oder Job im Stehen' },
  active: { factor: 1.725, label: 'Sehr aktiv', hint: '5–6 Trainings pro Woche' },
  very_active: { factor: 1.9, label: 'Extrem aktiv', hint: 'Tägliches hartes Training oder körperliche Arbeit' }
};

export const GOAL: Record<GoalType, { label: string; hint: string }> = {
  lose: { label: 'Abnehmen', hint: 'Fett verlieren, Muskeln halten' },
  maintain: { label: 'Gewicht halten', hint: 'Fitter werden bei gleichem Gewicht' },
  gain: { label: 'Muskeln aufbauen', hint: 'Langsam und sauber zunehmen' }
};

/** Grundumsatz nach Mifflin-St Jeor */
export const bmr = (p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>) =>
  10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);

export const tdee = (p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity'>) =>
  bmr(p) * ACTIVITY[p.activity].factor;

export const bmi = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;

export const bmiLabel = (v: number) => {
  if (v < 18.5) return 'Untergewicht';
  if (v < 25) return 'Normalgewicht';
  if (v < 30) return 'Übergewicht';
  return 'Adipositas';
};

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** Tägliche Kalorienanpassung aus dem Tempo (kg/Woche); 1 kg Fett ≈ 7700 kcal */
export const dailyDelta = (goal: GoalType, pace: number) => {
  if (goal === 'maintain') return 0;
  const delta = (pace * 7700) / 7;
  return goal === 'lose' ? -delta : delta;
};

export function calcGoals(p: Profile, prev?: Partial<Goals>): Goals {
  const base = tdee(p);
  const minKcal = Math.max(bmr(p), p.sex === 'male' ? 1500 : 1200);
  let kcal = base + dailyDelta(p.goal, p.pace);
  if (p.goal === 'lose') kcal = Math.max(kcal, minKcal);
  kcal = roundTo(kcal, 10);

  // Bei hohem BMI Protein am Gewicht bei BMI 25 ausrichten
  const refWeight = bmi(p.weightKg, p.heightCm) > 28 ? 25 * (p.heightCm / 100) ** 2 : p.weightKg;
  const proteinPerKg = p.goal === 'lose' ? 2.0 : p.goal === 'gain' ? 1.8 : 1.6;
  const protein = roundTo(refWeight * proteinPerKg, 5);
  const fat = roundTo(Math.max((kcal * 0.27) / 9, p.weightKg * 0.6), 5);
  const carbs = Math.max(0, roundTo((kcal - protein * 4 - fat * 9) / 4, 5));
  const waterMl = roundTo(p.weightKg * 35, 100);

  return {
    kcal,
    protein,
    carbs,
    fat,
    waterMl,
    sleepHours: prev?.sleepHours ?? 8,
    workoutsPerWeek: prev?.workoutsPerWeek ?? defaultWorkouts(p.activity)
  };
}

const defaultWorkouts = (a: ActivityLevel) =>
  ({ sedentary: 2, light: 3, moderate: 4, active: 5, very_active: 6 })[a];

export const CARDIO: Record<CardioType, { label: string; verb: string; hasDistance: boolean }> = {
  run: { label: 'Laufen', verb: 'Lauf', hasDistance: true },
  walk: { label: 'Gehen', verb: 'Spaziergang', hasDistance: true },
  hike: { label: 'Wandern', verb: 'Wanderung', hasDistance: true },
  bike: { label: 'Radfahren', verb: 'Radtour', hasDistance: true },
  swim: { label: 'Schwimmen', verb: 'Schwimmen', hasDistance: true },
  other: { label: 'Sonstiges', verb: 'Cardio', hasDistance: false }
};

/** Grobe Schätzung des Kalorienverbrauchs */
export function cardioKcal(type: CardioType, km: number | undefined, durationMin: number, weightKg: number) {
  const h = durationMin / 60;
  const speed = km && h ? km / h : 0;
  switch (type) {
    case 'run':
      return km ? 1.0 * weightKg * km : 9.8 * weightKg * h;
    case 'walk':
      return km ? 0.5 * weightKg * km : 3.5 * weightKg * h;
    case 'hike':
      return 6 * weightKg * h;
    case 'bike': {
      const met = !speed ? 7 : speed < 16 ? 4 : speed < 19 ? 6.8 : speed < 22 ? 8 : speed < 25 ? 10 : 12;
      return met * weightKg * h;
    }
    case 'swim':
      return 7 * weightKg * h;
    default:
      return 6 * weightKg * h;
  }
}

export const strengthKcal = (durationMin: number, weightKg: number) => 5 * weightKg * (durationMin / 60);

/** Geschätztes 1RM nach Epley */
export const oneRepMax = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));

export const sleepHours = (bedtime: string, wake: string) => {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wake.split(':').map(Number);
  let diff = wh * 60 + wm - (bh * 60 + bm);
  if (diff <= 0) diff += 1440;
  return Math.round((diff / 60) * 100) / 100;
};
