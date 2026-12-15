import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { NATURAL_SUGAR } from '../lib/basics';
import { calcGoals, completeGoals, nutrientGoals, roundTo } from '../lib/calc';
import { nowTime, todayKey, uid } from '../lib/date';
import { DEFAULT_NUTRIENTS } from '../lib/nutrients';
import type {
  CardioEntry,
  DayKey,
  ExtraNutrient,
  FoodEntry,
  FoodItem,
  Goals,
  MealType,
  Profile,
  Settings,
  SleepEntry,
  StepsEntry,
  StrengthWorkout,
  WeightEntry
} from '../lib/types';

export interface DataState {
  profile: Profile | null;
  goals: Goals;
  autoGoals: boolean;
  foods: FoodEntry[];
  library: FoodItem[];
  cardio: CardioEntry[];
  strength: StrengthWorkout[];
  customExercises: string[];
  sleep: SleepEntry[];
  water: Record<DayKey, number>;
  steps: Record<DayKey, StepsEntry>;
  /** Was sich der KI-Coach über dich gemerkt hat (Vorlieben, Tagesablauf …) */
  coachNotes: string[];
  weights: WeightEntry[];
  unlocked: Record<string, string>;
  settings: Settings;
}

interface Actions {
  completeOnboarding: (p: Profile, opts?: { workoutsPerWeek?: number; nutrients?: ExtraNutrient[] }) => void;
  updateProfile: (p: Partial<Profile>) => void;
  setGoals: (g: Partial<Goals>, manual?: boolean) => void;
  resetGoalsToAuto: () => void;

  addFood: (e: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
  updateFood: (id: string, e: Partial<FoodEntry>) => void;
  removeFood: (id: string) => void;
  /** Einträge (z. B. das Frühstück von gestern) auf einen anderen Tag übernehmen */
  copyFoods: (entries: FoodEntry[], date: DayKey, meal: MealType) => void;
  saveLibraryItem: (item: Omit<FoodItem, 'id' | 'uses' | 'lastUsed'> & { id?: string }) => FoodItem;
  removeLibraryItem: (id: string) => void;

  saveCardio: (e: Omit<CardioEntry, 'id'> & { id?: string }) => void;
  removeCardio: (id: string) => void;
  saveStrength: (w: Omit<StrengthWorkout, 'id'> & { id?: string }) => void;
  removeStrength: (id: string) => void;
  addCustomExercise: (name: string) => void;

  saveSleep: (e: SleepEntry) => void;
  removeSleep: (date: DayKey) => void;
  addWater: (date: DayKey, ml: number) => void;
  /** null löscht den Eintrag */
  setSteps: (date: DayKey, n: number | null) => void;
  addCoachNote: (text: string) => void;
  removeCoachNote: (index: number) => void;
  logWeight: (date: DayKey, kg: number) => void;
  removeWeight: (date: DayKey) => void;

  markUnlocked: (ids: string[]) => void;
  setSettings: (s: Partial<Settings>) => void;
  importData: (d: Partial<DataState>) => void;
  resetAll: () => void;
}

const initial: DataState = {
  profile: null,
  goals: completeGoals({ kcal: 2200, protein: 140, carbs: 240, fat: 70, waterMl: 2500, sleepHours: 8, workoutsPerWeek: 3 }),
  autoGoals: true,
  foods: [],
  library: [],
  cardio: [],
  strength: [],
  customExercises: [],
  sleep: [],
  water: {},
  steps: {},
  coachNotes: [],
  weights: [],
  unlocked: {},
  settings: { theme: 'system', addExerciseKcal: false, forceMotion: true }
};

/** Ergänzt Felder, die ältere Daten oder Backups noch nicht haben */
const upgrade = (s: DataState): DataState => ({ ...s, steps: s.steps ?? {}, coachNotes: s.coachNotes ?? [], goals: completeGoals(s.goals ?? initial.goals) });

const sortByDate = <T extends { date: string; time?: string }>(arr: T[]) =>
  [...arr].sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')));

export const useStore = create<DataState & Actions>()(
  persist(
    (set, get) => ({
      ...initial,

      completeOnboarding: (p, opts) =>
        set((s) => {
          const goals = calcGoals(p);
          return {
            profile: p,
            goals: { ...goals, sleepHours: s.goals.sleepHours, workoutsPerWeek: opts?.workoutsPerWeek ?? goals.workoutsPerWeek },
            autoGoals: true,
            weights: [{ date: todayKey(), kg: p.weightKg }],
            settings: opts?.nutrients ? { ...s.settings, nutrients: opts.nutrients } : s.settings
          };
        }),

      updateProfile: (patch) =>
        set((s) => {
          if (!s.profile) return {};
          const profile = { ...s.profile, ...patch };
          return { profile, goals: s.autoGoals ? calcGoals(profile, s.goals) : s.goals };
        }),

      setGoals: (g, manual = true) =>
        set((s) => {
          const nutritionTouched = ['kcal', 'protein', 'carbs', 'fat', 'waterMl', 'fiber', 'sugar', 'satFat', 'salt', 'potassium'].some((k) => k in g);
          return { goals: { ...s.goals, ...g }, autoGoals: manual && nutritionTouched ? false : s.autoGoals };
        }),

      resetGoalsToAuto: () =>
        set((s) => (s.profile ? { autoGoals: true, goals: calcGoals(s.profile, s.goals) } : {})),

      addFood: (e) =>
        set((s) => ({ foods: sortByDate([...s.foods, { ...e, id: uid(), createdAt: new Date().toISOString() }]) })),
      updateFood: (id, e) => set((s) => ({ foods: sortByDate(s.foods.map((f) => (f.id === id ? { ...f, ...e } : f))) })),
      removeFood: (id) => set((s) => ({ foods: s.foods.filter((f) => f.id !== id) })),
      copyFoods: (entries, date, meal) =>
        set((s) => {
          const now = new Date().toISOString();
          const time = date === todayKey() ? nowTime() : undefined;
          const copies = entries.map(({ id: _id, createdAt: _c, scanned: _s, planned: _p, ...e }) => ({
            ...e,
            id: uid(),
            date,
            meal,
            time: time ?? e.time,
            createdAt: now
          }));
          return { foods: sortByDate([...s.foods, ...copies]) };
        }),

      saveLibraryItem: (item) => {
        const lib = get().library;
        const existing = lib.find(
          (l) =>
            (item.id && l.id === item.id) ||
            (item.barcode && l.barcode === item.barcode) ||
            (!item.barcode && !l.barcode && l.name.toLowerCase() === item.name.toLowerCase())
        );
        const saved: FoodItem = {
          ...existing,
          ...item,
          id: existing?.id ?? item.id ?? uid(),
          uses: (existing?.uses ?? 0) + 1,
          lastUsed: new Date().toISOString()
        };
        set({ library: [saved, ...lib.filter((l) => l.id !== saved.id)] });
        return saved;
      },
      removeLibraryItem: (id) => set((s) => ({ library: s.library.filter((l) => l.id !== id) })),

      saveCardio: (e) =>
        set((s) => {
          const entry = { ...e, id: e.id ?? uid() } as CardioEntry;
          return { cardio: sortByDate([...s.cardio.filter((c) => c.id !== entry.id), entry]) };
        }),
      removeCardio: (id) => set((s) => ({ cardio: s.cardio.filter((c) => c.id !== id) })),

      saveStrength: (w) =>
        set((s) => {
          const entry = { ...w, id: w.id ?? uid() } as StrengthWorkout;
          return { strength: sortByDate([...s.strength.filter((c) => c.id !== entry.id), entry]) };
        }),
      removeStrength: (id) => set((s) => ({ strength: s.strength.filter((c) => c.id !== id) })),
      addCustomExercise: (name) =>
        set((s) => (s.customExercises.includes(name) ? {} : { customExercises: [...s.customExercises, name] })),

      saveSleep: (e) => set((s) => ({ sleep: sortByDate([...s.sleep.filter((x) => x.date !== e.date), e]) })),
      removeSleep: (date) => set((s) => ({ sleep: s.sleep.filter((x) => x.date !== date) })),

      addWater: (date, ml) =>
        set((s) => ({ water: { ...s.water, [date]: Math.max(0, (s.water[date] ?? 0) + ml) } })),
      setSteps: (date, n) =>
        set((s) => {
          const steps = { ...s.steps };
          if (n === null) delete steps[date];
          else steps[date] = { n, time: date === todayKey() ? nowTime() : '23:59' };
          return { steps };
        }),

      addCoachNote: (text) =>
        set((s) => (s.coachNotes.includes(text) ? {} : { coachNotes: [...s.coachNotes, text].slice(-40) })),
      removeCoachNote: (index) => set((s) => ({ coachNotes: s.coachNotes.filter((_, i) => i !== index) })),

      logWeight: (date, kg) =>
        set((s) => {
          const weights = sortByDate([...s.weights.filter((w) => w.date !== date), { date, kg }]);
          const latest = weights[0];
          if (!s.profile) return { weights };
          const profile = { ...s.profile, weightKg: latest.kg };
          return { weights, profile, goals: s.autoGoals ? calcGoals(profile, s.goals) : s.goals };
        }),
      removeWeight: (date) =>
        set((s) => {
          const weights = s.weights.filter((w) => w.date !== date);
          if (!s.profile || !weights.length) return { weights };
          const profile = { ...s.profile, weightKg: weights[0].kg };
          return { weights, profile, goals: s.autoGoals ? calcGoals(profile, s.goals) : s.goals };
        }),

      markUnlocked: (ids) =>
        set((s) => {
          const now = new Date().toISOString();
          const unlocked = { ...s.unlocked };
          ids.forEach((id) => (unlocked[id] = unlocked[id] ?? now));
          return { unlocked };
        }),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      importData: (d) => set(() => upgrade({ ...initial, ...d, settings: { ...initial.settings, ...(d.settings ?? {}) } })),

      resetAll: () => set(() => ({ ...initial }))
    }),
    {
      name: 'challenge-app-v1',
      storage: createJSONStorage(() => localStorage),
      version: 4,
      migrate: (persisted, version) => {
        let s = upgrade(persisted as DataState);
        // Version 2: Ziele für Ballaststoffe, Zucker, gesättigte Fette und Salz.
        // Automatische Ziele werden mit den neuen, persönlicheren Formeln neu berechnet.
        if (version < 2 && s.autoGoals && s.profile) s = { ...s, goals: calcGoals(s.profile, s.goals) };
        // Version 3: Kalium, wird für bestehende Nutzer gleich mitgezählt
        if (version < 3) {
          const settings = s.settings ?? initial.settings;
          const list = settings.nutrients ?? DEFAULT_NUTRIENTS;
          s = { ...s, settings: { ...settings, nutrients: list.includes('potassium') ? list : [...list, 'potassium'] } };
        }
        // Version 4: Zucker zählt nur noch freien Zucker (WHO, höchstens 50 g). Ein selbst gesetztes
        // Ziel bleibt, das alte automatische (EU-Referenz für Gesamtzucker) wird ersetzt.
        if (version < 4) {
          const g = s.goals;
          if (s.autoGoals || g.sugar === roundTo((90 * g.kcal) / 2000, 5)) s = { ...s, goals: { ...g, sugar: nutrientGoals(g.kcal).sugar } };
          const natural = (id?: string) => !!id && id.startsWith('basic-') && NATURAL_SUGAR.has(id.slice(6));
          s = {
            ...s,
            library: s.library.map((l) => (natural(l.id) ? { ...l, naturalSugar: true } : l)),
            foods: s.foods.map((f) => (natural(f.itemId) ? { ...f, naturalSugar: true } : f))
          };
        }
        return s;
      },
      partialize: (s) => {
        const { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, steps, coachNotes, weights, unlocked, settings } = s;
        return { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, steps, coachNotes, weights, unlocked, settings };
      }
    }
  )
);

export const exportableState = (): DataState => {
  const s = useStore.getState();
  const { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, steps, coachNotes, weights, unlocked, settings } = s;
  return { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, steps, coachNotes, weights, unlocked, settings };
};
