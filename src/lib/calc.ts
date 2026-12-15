import type { ActivityLevel, CardioType, Diet, Experience, Goals, GoalType, Profile, TrainingKind } from './types';

export const ACTIVITY: Record<ActivityLevel, { factor: number; label: string; hint: string }> = {
  sedentary: { factor: 1.2, label: 'Kaum aktiv', hint: 'Sitzender Alltag, kaum oder kein Training' },
  light: { factor: 1.375, label: 'Leicht aktiv', hint: '1–2 Trainings pro Woche oder viel zu Fuß unterwegs' },
  moderate: { factor: 1.55, label: 'Aktiv', hint: '3–4 Trainings pro Woche oder Job im Stehen' },
  active: { factor: 1.725, label: 'Sehr aktiv', hint: '5–6 Trainings pro Woche' },
  very_active: { factor: 1.9, label: 'Extrem aktiv', hint: 'Tägliches hartes Training oder körperliche Arbeit' }
};

export const GOAL: Record<GoalType, { label: string; short: string; hint: string }> = {
  lose: { label: 'Abnehmen', short: 'Abnehmen', hint: 'Fett verlieren, Muskeln halten' },
  recomp: {
    label: 'Muskeln aufbauen und abnehmen',
    short: 'Aufbauen und abnehmen',
    hint: 'Leicht weniger essen, viel Protein und Krafttraining. Die Waage sinkt langsamer, dafür wirst du straffer.'
  },
  maintain: { label: 'Gewicht halten', short: 'Halten', hint: 'Fitter werden bei gleichem Gewicht' },
  gain: { label: 'Muskeln aufbauen', short: 'Aufbauen', hint: 'Langsam und sauber zunehmen' }
};

export const EXPERIENCE: Record<Experience, { label: string; hint: string }> = {
  beginner: { label: 'Einsteiger', hint: 'Weniger als ein Jahr regelmäßiges Training' },
  intermediate: { label: 'Fortgeschritten', hint: 'Ein bis drei Jahre regelmäßiges Training' },
  advanced: { label: 'Erfahren', hint: 'Mehr als drei Jahre, du kennst deine Kraftwerte' }
};

export const DIET: Record<Diet, string> = { omnivore: 'Alles', vegetarian: 'Vegetarisch', vegan: 'Vegan' };

export const TRAINING_LABEL: Record<TrainingKind, string> = {
  strength: 'Krafttraining',
  run: 'Laufen',
  walk: 'Gehen',
  hike: 'Wandern',
  bike: 'Radfahren',
  swim: 'Schwimmen',
  other: 'Anderes'
};

/** Auswahl für Lieblingstrainings in Onboarding und Profil */
export const FAVORITE_OPTIONS: TrainingKind[] = ['strength', 'run', 'bike', 'swim', 'walk', 'hike'];

/** Eintrag zu einer Liste hinzufügen oder entfernen (Mehrfachauswahl) */
export const toggleIn = <T>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Zielgewicht: beim Abnehmen und Straffen darunter, beim Aufbauen darüber */
export const targetOk = (goal: GoalType, weight: number | undefined, target: number | undefined) =>
  target === undefined ||
  goal === 'maintain' ||
  (weight !== undefined && (goal === 'gain' ? target > weight && target <= 300 : target < weight && target >= 30));

/** Hat Gewicht ab, abnehmen und straffen zählen beide dazu */
export const losesWeight = (g: GoalType) => g === 'lose' || g === 'recomp';

/** Magermasse in kg, wenn der Körperfettanteil bekannt ist */
export const leanMass = (p: Pick<Profile, 'weightKg' | 'bodyFatPct'>) =>
  p.bodyFatPct ? p.weightKg * (1 - p.bodyFatPct / 100) : undefined;

/** Grundumsatz: mit Körperfett nach Katch-McArdle, sonst nach Mifflin-St Jeor */
export const bmr = (p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'bodyFatPct'>) => {
  const lbm = leanMass(p);
  if (lbm) return 370 + 21.6 * lbm;
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
};

export const bmrFormula = (p: Pick<Profile, 'bodyFatPct'>) => (p.bodyFatPct ? 'Katch-McArdle' : 'Mifflin-St Jeor');

/** Gesamtumsatz nach Formel */
export const tdee = (p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity' | 'bodyFatPct'>) =>
  bmr(p) * ACTIVITY[p.activity].factor;

/** Gesamtumsatz, mit dem gerechnet wird: der aus deinen Daten gelernte, sonst die Formel */
export const baseTdee = (p: Profile) => p.tdeeMeasured ?? tdee(p);

export const bmi = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;

export const bmiLabel = (v: number) => {
  if (v < 18.5) return 'Untergewicht';
  if (v < 25) return 'Normalgewicht';
  if (v < 30) return 'Übergewicht';
  return 'Adipositas';
};

export const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** Defizit beim Straffen: 15 % unter dem Verbrauch, höchstens 450 kcal */
const recompDeficit = (base: number) => Math.min(base * 0.15, 450);

/** Tägliche Kalorienanpassung; 1 kg Fett ≈ 7700 kcal */
export const dailyDelta = (p: Pick<Profile, 'goal' | 'pace'> & Partial<Profile>, base: number) => {
  if (p.goal === 'maintain') return 0;
  if (p.goal === 'recomp') return -recompDeficit(base);
  const delta = (p.pace * 7700) / 7;
  return p.goal === 'lose' ? -delta : delta;
};

/** Erwartete Gewichtsänderung in kg pro Woche (negativ = abnehmen) */
export const expectedWeeklyChange = (p: Profile) => (dailyDelta(p, baseTdee(p)) * 7) / 7700;

/** Ausdauer im Vordergrund, wenn die Lieblingstrainings nur Cardio sind */
export const enduranceFocus = (p: Pick<Profile, 'favorites'>) =>
  Boolean(p.favorites?.length && !p.favorites.includes('strength'));

/** Ballaststoffe mindestens 30 g (DGE), bei mehr Kalorien 14 g je 1.000 kcal.
    Freier Zucker nach der WHO: unter 10 % der Kalorien und höchstens 50 g, ideal unter 25 g.
    Gesättigte Fette und Salz höchstens nach den EU-Referenzmengen (20 g, 6 g bei 2.000 kcal).
    Kalium mindestens 4.000 mg (DGE-Schätzwert für Erwachsene). */
export const nutrientGoals = (kcal: number) => ({
  fiber: Math.round(Math.max(30, (kcal / 1000) * 14)),
  sugar: roundTo(Math.min(50, (kcal * 0.1) / 4), 5),
  satFat: Math.round((20 * kcal) / 2000),
  salt: 6,
  potassium: 4000
});

export function calcGoals(p: Profile, prev?: Partial<Goals>): Goals {
  const base = baseTdee(p);
  const minKcal = Math.max(bmr(p), p.sex === 'male' ? 1500 : 1200);
  let kcal = base + dailyDelta(p, base);
  if (losesWeight(p.goal)) kcal = Math.max(kcal, minKcal);
  kcal = roundTo(kcal, 10);

  // Protein: mit Körperfett je kg Magermasse, sonst je kg Körpergewicht.
  // Bei hohem BMI zählt das Gewicht bei BMI 25, sonst wird es unnötig viel.
  const lbm = leanMass(p);
  const perLbm = { lose: 2.6, recomp: 2.6, gain: 2.3, maintain: 2.1 }[p.goal];
  const perKg = { lose: 2.0, recomp: 2.2, gain: 1.8, maintain: 1.6 }[p.goal];
  const refWeight = bmi(p.weightKg, p.heightCm) > 28 ? 25 * (p.heightCm / 100) ** 2 : p.weightKg;
  const protein = roundTo(lbm ? lbm * perLbm : refWeight * perKg, 5);
  // Wer vor allem Ausdauer trainiert, braucht mehr Kohlenhydrate und etwas weniger Fett
  const fatShare = enduranceFocus(p) ? 0.25 : 0.28;
  const fat = roundTo(Math.max((kcal * fatShare) / 9, p.weightKg * 0.6), 5);
  const carbs = Math.max(0, roundTo((kcal - protein * 4 - fat * 9) / 4, 5));
  const waterMl = roundTo(p.weightKg * 35, 100);

  return {
    kcal,
    protein,
    carbs,
    fat,
    waterMl,
    sleepHours: prev?.sleepHours ?? 8,
    workoutsPerWeek: prev?.workoutsPerWeek ?? defaultWorkouts(p),
    ...nutrientGoals(kcal)
  };
}

/** Vorschlag für Trainings pro Woche: aus der Aktivität, beim Aufbauen mindestens drei */
export const defaultWorkouts = (p: Pick<Profile, 'activity' | 'goal'>) => {
  const n = ({ sedentary: 2, light: 3, moderate: 4, active: 5, very_active: 6 } as Record<ActivityLevel, number>)[p.activity];
  return p.goal === 'recomp' || p.goal === 'gain' ? Math.max(3, n) : n;
};

/** Ältere Ziele ohne Nährwert-Grenzen ergänzen */
export const completeGoals = (g: Partial<Goals> & Pick<Goals, 'kcal'>): Goals =>
  ({ ...nutrientGoals(g.kcal), ...g }) as Goals;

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
