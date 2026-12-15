import { create } from 'zustand';
import { uid } from '../lib/date';
import type {
  CardioEntry,
  CardioType,
  DayKey,
  FoodEntry,
  FoodItem,
  MealType,
  StrengthWorkout
} from '../lib/types';

export type Tab = 'home' | 'fitness' | 'nutrition' | 'achievements' | 'settings';

export type SheetSpec =
  | { kind: 'food-add'; date: DayKey; meal: MealType }
  | { kind: 'scanner'; date: DayKey; meal: MealType }
  | { kind: 'product'; item: FoodItem; date: DayKey; meal: MealType; entry?: FoodEntry; scanned?: boolean }
  | { kind: 'food-manual'; date: DayKey; meal: MealType; entry?: FoodEntry; barcode?: string; name?: string }
  | { kind: 'fitness-add' }
  | { kind: 'cardio'; entry?: CardioEntry; type?: CardioType }
  | { kind: 'strength'; workout?: StrengthWorkout; template?: StrengthWorkout }
  | { kind: 'sleep'; date?: DayKey }
  | { kind: 'weight' }
  | { kind: 'steps' }
  | { kind: 'profile' }
  | { kind: 'goals' }
  | { kind: 'coach' };

export type OpenSheet = SheetSpec & { key: string };

export interface Toast {
  id: string;
  title: string;
  body?: string;
  tone?: 'success' | 'trophy' | 'error';
}

interface UIState {
  tab: Tab;
  setTab: (t: Tab) => void;
  sheets: OpenSheet[];
  open: (s: SheetSpec) => void;
  /** Ersetzt das oberste Sheet */
  replace: (s: SheetSpec) => void;
  close: () => void;
  closeAll: () => void;
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

/** Scroll-Position je Tab, damit jeder Tab dort weitermacht, wo du warst (wie bei iOS) */
export const tabScroll: Partial<Record<Tab, number>> = {};

export const useUI = create<UIState>()((set, get) => ({
  tab: 'home',
  setTab: (tab) =>
    set((s) => {
      if (s.tab !== tab) tabScroll[s.tab] = window.scrollY;
      return { tab };
    }),
  sheets: [],
  open: (s) => set((st) => ({ sheets: [...st.sheets, { ...s, key: uid() }] })),
  replace: (s) => set((st) => ({ sheets: [...st.sheets.slice(0, -1), { ...s, key: uid() }] })),
  close: () => set((st) => ({ sheets: st.sheets.slice(0, -1) })),
  closeAll: () => set({ sheets: [] }),
  toasts: [],
  toast: (t) => {
    const id = uid();
    set((st) => ({ toasts: [...st.toasts.slice(-2), { ...t, id }] }));
    setTimeout(() => get().dismissToast(id), t.tone === 'trophy' ? 4200 : 2600);
  },
  dismissToast: (id) => set((st) => ({ toasts: st.toasts.filter((x) => x.id !== id) }))
}));
