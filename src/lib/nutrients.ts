import type { ExtraNutrient, Settings } from './types';

/** Zusätzliche Nährwerte: Ballaststoffe sind ein Mindestziel, der Rest eine Obergrenze */
export const EXTRA: Record<ExtraNutrient, { label: string; short: string; kind: 'min' | 'max'; color: string; decimals: number }> = {
  fiber: { label: 'Ballaststoffe', short: 'Ballaststoffe', kind: 'min', color: 'var(--fiber)', decimals: 0 },
  sugar: { label: 'Zucker', short: 'Zucker', kind: 'max', color: 'var(--sugar)', decimals: 0 },
  satFat: { label: 'Gesättigte Fettsäuren', short: 'Ges. Fett', kind: 'max', color: 'var(--fat)', decimals: 0 },
  salt: { label: 'Salz', short: 'Salz', kind: 'max', color: 'var(--salt)', decimals: 1 }
};

export const EXTRA_ORDER: ExtraNutrient[] = ['fiber', 'sugar', 'satFat', 'salt'];

export const DEFAULT_NUTRIENTS: ExtraNutrient[] = ['fiber', 'sugar'];

/** Die mitgezählten Nährwerte in fester Reihenfolge */
export const trackedNutrients = (s: Pick<Settings, 'nutrients'>) =>
  EXTRA_ORDER.filter((n) => (s.nutrients ?? DEFAULT_NUTRIENTS).includes(n));

export const glassSize = (s: Pick<Settings, 'glassMl'>) => s.glassMl ?? 250;
