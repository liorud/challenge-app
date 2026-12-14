import type { IconName } from '../components/Icon';
import { addDays, daysBetween, startOfWeek } from './date';
import {
  activeDays,
  currentStreak,
  longestRun,
  longestStreak,
  strengthVolume,
  totalsByDay,
  withinGoal
} from './stats';
import type { DataState } from '../store/useStore';
import type { GoalType } from './types';

export type AchievementCategory = 'streak' | 'nutrition' | 'training' | 'body';

export const CATEGORY_LABEL: Record<AchievementCategory, string> = {
  streak: 'Durchhalten',
  nutrition: 'Ernährung',
  training: 'Training',
  body: 'Körper und Schlaf'
};

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  icon: IconName;
  target: number;
  unit?: string;
  progress: (c: Ctx) => number;
  /** Nur anzeigen, wenn relevant (z. B. Abnehm-Ziel) */
  visible?: (c: Ctx) => boolean;
}

export interface Ctx {
  current: number;
  longest: number;
  activeCount: number;
  foodCount: number;
  scanCount: number;
  kcalRun: number;
  kcalDays: number;
  proteinDays: number;
  waterRun: number;
  workouts: number;
  longestRunKm: number;
  runKm: number;
  cardioKm: number;
  strengthCount: number;
  volume: number;
  weekRun: number;
  sleepRun: number;
  weightLogs: number;
  lost: number;
  goal: GoalType | null;
  targetProgress: number;
  hasTarget: boolean;
}

export function buildContext(s: DataState): Ctx {
  const days = activeDays(s);
  const byDay = totalsByDay(s.foods);
  const kcalDates: string[] = [];
  let proteinDays = 0;
  byDay.forEach((t, d) => {
    if (withinGoal(t.kcal, s.goals)) kcalDates.push(d);
    if (t.protein >= s.goals.protein * 0.95) proteinDays++;
  });
  const waterDates = Object.entries(s.water)
    .filter(([, ml]) => ml >= s.goals.waterMl)
    .map(([d]) => d);
  const sleepDates = s.sleep.filter((x) => x.hours >= s.goals.sleepHours - 0.25).map((x) => x.date);

  // Wochen in Folge mit erreichtem Trainingsziel
  const weekCounts = new Map<string, number>();
  [...s.cardio.map((c) => c.date), ...s.strength.map((w) => w.date)].forEach((d) => {
    const w = startOfWeek(d);
    weekCounts.set(w, (weekCounts.get(w) ?? 0) + 1);
  });
  const goodWeeks = [...weekCounts.entries()]
    .filter(([, n]) => n >= s.goals.workoutsPerWeek)
    .map(([w]) => w)
    .sort();
  let weekRun = 0;
  let run = 0;
  goodWeeks.forEach((w, i) => {
    run = i > 0 && daysBetween(goodWeeks[i - 1], w) === 7 ? run + 1 : 1;
    weekRun = Math.max(weekRun, run);
  });

  const runs = s.cardio.filter((c) => c.type === 'run');
  const p = s.profile;
  const current = p?.weightKg ?? 0;
  const start = p?.startWeightKg ?? current;
  const target = p?.targetWeightKg;
  let targetProgress = 0;
  if (p && target && start !== target) {
    targetProgress = Math.max(0, Math.min(1, (start - current) / (start - target)));
  }

  return {
    current: currentStreak(days),
    longest: longestStreak(days),
    activeCount: days.size,
    foodCount: s.foods.length,
    scanCount: new Set(s.foods.filter((f) => f.scanned && f.barcode).map((f) => f.barcode)).size,
    kcalRun: longestRun(kcalDates),
    kcalDays: kcalDates.length,
    proteinDays,
    waterRun: longestRun(waterDates),
    workouts: s.cardio.length + s.strength.length,
    longestRunKm: Math.max(0, ...runs.map((r) => r.distanceKm ?? 0)),
    runKm: runs.reduce((a, r) => a + (r.distanceKm ?? 0), 0),
    cardioKm: s.cardio.reduce((a, r) => a + (r.distanceKm ?? 0), 0),
    strengthCount: s.strength.length,
    volume: s.strength.reduce((a, w) => a + strengthVolume(w), 0),
    weekRun,
    sleepRun: longestRun(sleepDates),
    weightLogs: s.weights.length,
    lost: p ? Math.max(0, start - current) : 0,
    goal: p?.goal ?? null,
    targetProgress,
    hasTarget: Boolean(p && target && start !== target)
  };
}

const streak = (id: string, n: number, title: string, description: string, icon: IconName = 'fire'): Achievement => ({
  id,
  title,
  description,
  category: 'streak',
  icon,
  target: n,
  unit: 'Tage',
  progress: (c) => c.longest
});

export const ACHIEVEMENTS: Achievement[] = [
  streak('streak-1', 1, 'Erster Tag', 'Trag zum ersten Mal etwas ein.', 'calendar'),
  streak('streak-3', 3, 'Drei am Stück', '3 Tage in Folge aktiv.'),
  streak('streak-7', 7, 'Eine Woche durchgezogen', '7 Tage in Folge aktiv.'),
  streak('streak-14', 14, 'Zwei Wochen stark', '14 Tage in Folge aktiv.'),
  streak('streak-30', 30, '30 Tage durchgezogen', 'Einen ganzen Monat ohne Pause.', 'trophy'),
  streak('streak-66', 66, 'Gewohnheit', '66 Tage in Folge – so lange dauert es im Schnitt, bis etwas sitzt.', 'repeat'),
  streak('streak-100', 100, '100 Tage', 'Dreistellig. Respekt.', 'medal'),
  streak('streak-365', 365, 'Ein ganzes Jahr', '365 Tage in Folge aktiv.', 'crown'),

  { id: 'food-1', title: 'Erste Mahlzeit', description: 'Trag dein erstes Essen ein.', category: 'nutrition', icon: 'cutlery', target: 1, progress: (c) => c.foodCount },
  { id: 'food-250', title: 'Lückenlos', description: '250 Lebensmittel eingetragen.', category: 'nutrition', icon: 'cutlery', target: 250, unit: 'Einträge', progress: (c) => c.foodCount },
  { id: 'scan-1', title: 'Scanner', description: 'Scanne dein erstes Produkt.', category: 'nutrition', icon: 'scanner', target: 1, progress: (c) => c.scanCount },
  { id: 'scan-25', title: 'Etiketten-Leser', description: '25 verschiedene Produkte gescannt.', category: 'nutrition', icon: 'scanner', target: 25, unit: 'Produkte', progress: (c) => c.scanCount },
  { id: 'kcal-7', title: 'Punktlandung', description: '7 Tage in Folge im Kalorienziel (±10 %).', category: 'nutrition', icon: 'target', target: 7, unit: 'Tage', progress: (c) => c.kcalRun },
  { id: 'kcal-30', title: 'Präzise', description: 'An 30 Tagen im Kalorienziel.', category: 'nutrition', icon: 'speedometer', target: 30, unit: 'Tage', progress: (c) => c.kcalDays },
  { id: 'protein-10', title: 'Proteinziel', description: 'An 10 Tagen genug Protein gegessen.', category: 'nutrition', icon: 'flash', target: 10, unit: 'Tage', progress: (c) => c.proteinDays },
  { id: 'water-7', title: 'Gut hydriert', description: '7 Tage in Folge dein Wasserziel erreicht.', category: 'nutrition', icon: 'drop', target: 7, unit: 'Tage', progress: (c) => c.waterRun },

  { id: 'workout-1', title: 'Erstes Training', description: 'Trag dein erstes Training ein.', category: 'training', icon: 'dumbbel', target: 1, progress: (c) => c.workouts },
  { id: 'run-5', title: '5 km am Stück', description: 'Ein Lauf über mindestens 5 km.', category: 'training', icon: 'running', target: 5, unit: 'km', progress: (c) => c.longestRunKm },
  { id: 'run-10', title: '10 km am Stück', description: 'Ein Lauf über mindestens 10 km.', category: 'training', icon: 'running', target: 10, unit: 'km', progress: (c) => c.longestRunKm },
  { id: 'run-21', title: 'Halbmarathon', description: 'Ein Lauf über 21,1 km.', category: 'training', icon: 'mountain', target: 21.1, unit: 'km', progress: (c) => c.longestRunKm },
  { id: 'km-100', title: '100 km gelaufen', description: 'Insgesamt 100 km gelaufen.', category: 'training', icon: 'running', target: 100, unit: 'km', progress: (c) => c.runKm },
  { id: 'cardio-500', title: '500 km unterwegs', description: '500 km Cardio insgesamt, egal wie.', category: 'training', icon: 'footprint', target: 500, unit: 'km', progress: (c) => c.cardioKm },
  { id: 'strength-10', title: 'Routine', description: '10 Krafttrainings eingetragen.', category: 'training', icon: 'dumbbel', target: 10, unit: 'Trainings', progress: (c) => c.strengthCount },
  { id: 'strength-50', title: 'Stammgast', description: '50 Krafttrainings eingetragen.', category: 'training', icon: 'dumbbel', target: 50, unit: 'Trainings', progress: (c) => c.strengthCount },
  { id: 'volume-10', title: '10 Tonnen bewegt', description: 'Gesamtvolumen von 10.000 kg.', category: 'training', icon: 'flash', target: 10000, unit: 'kg', progress: (c) => c.volume },
  { id: 'volume-100', title: '100 Tonnen bewegt', description: 'Gesamtvolumen von 100.000 kg.', category: 'training', icon: 'flash', target: 100000, unit: 'kg', progress: (c) => c.volume },
  { id: 'weeks-4', title: 'Vier starke Wochen', description: '4 Wochen in Folge dein Trainingsziel erreicht.', category: 'training', icon: 'calendar', target: 4, unit: 'Wochen', progress: (c) => c.weekRun },

  { id: 'sleep-7', title: 'Ausgeschlafen', description: '7 Nächte in Folge dein Schlafziel erreicht.', category: 'body', icon: 'bed', target: 7, unit: 'Nächte', progress: (c) => c.sleepRun },
  { id: 'weigh-10', title: 'Im Blick', description: '10-mal Gewicht eingetragen.', category: 'body', icon: 'balance', target: 10, unit: 'Einträge', progress: (c) => c.weightLogs },
  { id: 'lose-5', title: 'Minus 5 kg', description: '5 kg seit dem Start verloren.', category: 'body', icon: 'balance', target: 5, unit: 'kg', progress: (c) => c.lost, visible: (c) => c.goal === 'lose' || c.goal === 'recomp' },
  { id: 'target', title: 'Zielgewicht erreicht', description: 'Du hast dein Zielgewicht erreicht.', category: 'body', icon: 'trophy', target: 1, progress: (c) => c.targetProgress, visible: (c) => c.hasTarget }
];

export const evaluate = (s: DataState) => {
  const ctx = buildContext(s);
  return ACHIEVEMENTS.filter((a) => !a.visible || a.visible(ctx) || s.unlocked[a.id]).map((a) => {
    const value = a.progress(ctx);
    return { ...a, value, done: value >= a.target - 1e-9, ratio: Math.min(1, value / a.target) };
  });
};

export type EvaluatedAchievement = ReturnType<typeof evaluate>[number];

/** Die letzten n Tage als Liste, älteste zuerst */
export const lastDays = (today: string, n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
