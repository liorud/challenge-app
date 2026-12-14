import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { calcGoals } from '../lib/calc';
import { todayKey, uid } from '../lib/date';
import type {
  CardioEntry,
  DayKey,
  FoodEntry,
  FoodItem,
  Goals,
  Profile,
  Settings,
  SleepEntry,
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
  weights: WeightEntry[];
  unlocked: Record<string, string>;
  settings: Settings;
}

interface Actions {
  completeOnboarding: (p: Profile) => void;
  updateProfile: (p: Partial<Profile>) => void;
  setGoals: (g: Partial<Goals>, manual?: boolean) => void;
  resetGoalsToAuto: () => void;

  addFood: (e: Omit<FoodEntry, 'id' | 'createdAt'>) => void;
  updateFood: (id: string, e: Partial<FoodEntry>) => void;
  removeFood: (id: string) => void;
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
  logWeight: (date: DayKey, kg: number) => void;
  removeWeight: (date: DayKey) => void;

  markUnlocked: (ids: string[]) => void;
  setSettings: (s: Partial<Settings>) => void;
  importData: (d: Partial<DataState>) => void;
  resetAll: () => void;
}

const initial: DataState = {
  profile: null,
  goals: { kcal: 2200, protein: 140, carbs: 240, fat: 70, waterMl: 2500, sleepHours: 8, workoutsPerWeek: 3 },
  autoGoals: true,
  foods: [],
  library: [],
  cardio: [],
  strength: [],
  customExercises: [],
  sleep: [],
  water: {},
  weights: [],
  unlocked: {},
  settings: { theme: 'system', addExerciseKcal: false, forceMotion: true }
};

const sortByDate = <T extends { date: string; time?: string }>(arr: T[]) =>
  [...arr].sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')));

export const useStore = create<DataState & Actions>()(
  persist(
    (set, get) => ({
      ...initial,

      completeOnboarding: (p) =>
        set((s) => ({
          profile: p,
          goals: calcGoals(p, s.goals),
          autoGoals: true,
          weights: [{ date: todayKey(), kg: p.weightKg }]
        })),

      updateProfile: (patch) =>
        set((s) => {
          if (!s.profile) return {};
          const profile = { ...s.profile, ...patch };
          return { profile, goals: s.autoGoals ? calcGoals(profile, s.goals) : s.goals };
        }),

      setGoals: (g, manual = true) =>
        set((s) => {
          const nutritionTouched = ['kcal', 'protein', 'carbs', 'fat', 'waterMl'].some((k) => k in g);
          return { goals: { ...s.goals, ...g }, autoGoals: manual && nutritionTouched ? false : s.autoGoals };
        }),

      resetGoalsToAuto: () =>
        set((s) => (s.profile ? { autoGoals: true, goals: calcGoals(s.profile, s.goals) } : {})),

      addFood: (e) =>
        set((s) => ({ foods: sortByDate([...s.foods, { ...e, id: uid(), createdAt: new Date().toISOString() }]) })),
      updateFood: (id, e) => set((s) => ({ foods: sortByDate(s.foods.map((f) => (f.id === id ? { ...f, ...e } : f))) })),
      removeFood: (id) => set((s) => ({ foods: s.foods.filter((f) => f.id !== id) })),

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

      importData: (d) => set(() => ({ ...initial, ...d, settings: { ...initial.settings, ...(d.settings ?? {}) } })),

      resetAll: () => set(() => ({ ...initial }))
    }),
    {
      name: 'challenge-app-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (s) => {
        const { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, weights, unlocked, settings } = s;
        return { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, weights, unlocked, settings };
      }
    }
  )
);

export const exportableState = (): DataState => {
  const s = useStore.getState();
  const { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, weights, unlocked, settings } = s;
  return { profile, goals, autoGoals, foods, library, cardio, strength, customExercises, sleep, water, weights, unlocked, settings };
};
