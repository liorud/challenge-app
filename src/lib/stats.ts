import { addDays, daysBetween, keyFromDate, startOfWeek, todayKey } from './date';
import { oneRepMax } from './calc';
import type { CardioEntry, DayKey, FoodEntry, Goals, StrengthWorkout } from './types';
import type { DataState } from '../store/useStore';

export interface Totals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  satFat: number;
  salt: number;
  /** mg */
  potassium: number;
}

export const emptyTotals = (): Totals => ({ kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, satFat: 0, salt: 0, potassium: 0 });

const addTo = (t: Totals, f: FoodEntry) => {
  t.kcal += f.kcal;
  t.protein += f.protein;
  t.carbs += f.carbs;
  t.fat += f.fat;
  t.fiber += f.fiber ?? 0;
  // Zucker aus Obst, Gemüse und Milch zählt nicht als freier Zucker
  t.sugar += f.naturalSugar ? 0 : (f.sugar ?? 0);
  t.satFat += f.satFat ?? 0;
  t.salt += f.salt ?? 0;
  t.potassium += f.potassium ?? 0;
  return t;
};

/**
 * Vorgemerkt und die Uhrzeit ist noch nicht erreicht: zählt noch nicht.
 * Danach zählt es, auch wenn du es noch nicht bestätigt hast.
 */
export const isPending = (f: FoodEntry, now = new Date()) => {
  if (!f.planned) return false;
  const today = keyFromDate(now);
  if (f.date !== today) return f.date > today;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return f.time > hhmm;
};

/** Summe ohne vorgemerkte Einträge, deren Zeit noch nicht da ist */
export const sumFoods = (foods: FoodEntry[]): Totals => {
  const now = new Date();
  return foods.reduce((t, f) => (isPending(f, now) ? t : addTo(t, f)), emptyTotals());
};

export const foodsOn = (foods: FoodEntry[], date: DayKey) => foods.filter((f) => f.date === date);

export const totalsByDay = (foods: FoodEntry[]) => {
  const map = new Map<DayKey, Totals>();
  const now = new Date();
  for (const f of foods) {
    if (isPending(f, now)) continue;
    map.set(f.date, addTo(map.get(f.date) ?? emptyTotals(), f));
  }
  return map;
};

export const burnedOn = (date: DayKey, cardio: CardioEntry[], strength: StrengthWorkout[]) =>
  cardio.filter((c) => c.date === date).reduce((s, c) => s + c.kcal, 0) +
  strength.filter((w) => w.date === date).reduce((s, w) => s + w.kcal, 0);

/** Ein Tag zählt als aktiv, wenn du Essen eingetragen oder trainiert hast. */
export const activeDays = (s: Pick<DataState, 'foods' | 'cardio' | 'strength'>) => {
  const set = new Set<DayKey>();
  s.foods.forEach((f) => set.add(f.date));
  s.cardio.forEach((c) => set.add(c.date));
  s.strength.forEach((w) => set.add(w.date));
  return set;
};

export const currentStreak = (days: Set<DayKey>, today = todayKey()) => {
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
};

export const longestStreak = (days: Set<DayKey>) => {
  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let prev: DayKey | null = null;
  for (const d of sorted) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
};

export const workoutDates = (s: Pick<DataState, 'cardio' | 'strength'>) => [
  ...s.cardio.map((c) => c.date),
  ...s.strength.map((w) => w.date)
];

export const workoutsInWeek = (s: Pick<DataState, 'cardio' | 'strength'>, weekStart: DayKey) => {
  const end = addDays(weekStart, 7);
  return workoutDates(s).filter((d) => d >= weekStart && d < end).length;
};

export const thisWeekStart = () => startOfWeek(todayKey());

export const strengthVolume = (w: StrengthWorkout) =>
  w.exercises.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + (set.done ? set.reps * set.weight : 0), 0), 0);

export const doneSets = (w: StrengthWorkout) => w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

/** Beste Leistung pro Übung (geschätztes 1RM) */
export const exerciseRecords = (workouts: StrengthWorkout[]) => {
  const map = new Map<string, { name: string; weight: number; reps: number; orm: number; date: DayKey }>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      for (const s of e.sets) {
        if (!s.done || s.weight <= 0) continue;
        const orm = oneRepMax(s.weight, s.reps);
        const cur = map.get(e.name);
        if (!cur || orm > cur.orm) map.set(e.name, { name: e.name, weight: s.weight, reps: s.reps, orm, date: w.date });
      }
    }
  }
  return [...map.values()].sort((a, b) => b.orm - a.orm);
};

/** Letzter Eintrag einer Übung vor einem Datum (für "Letztes Mal") */
export const lastExercise = (workouts: StrengthWorkout[], name: string, excludeId?: string) => {
  for (const w of workouts) {
    if (w.id === excludeId) continue;
    const e = w.exercises.find((x) => x.name === name);
    if (e && e.sets.some((s) => s.done)) return { date: w.date, sets: e.sets.filter((s) => s.done) };
  }
  return null;
};

export const withinGoal = (kcal: number, goals: Goals, tolerance = 0.1) =>
  kcal > 0 && Math.abs(kcal - goals.kcal) <= goals.kcal * tolerance;

/** Längste Folge von Tagen, an denen eine Bedingung erfüllt war */
export const longestRun = (dates: DayKey[]) => longestStreak(new Set(dates));
