import type { ExtraNutrient, Settings } from './types';

interface ExtraMeta {
  label: string;
  short: string;
  /** min: Mindestziel, max: Obergrenze */
  kind: 'min' | 'max';
  color: string;
  decimals: number;
  unit: 'g' | 'mg';
}

/** Zusätzliche Nährwerte: Ballaststoffe und Kalium sind Mindestziele, der Rest Obergrenzen */
export const EXTRA: Record<ExtraNutrient, ExtraMeta> = {
  fiber: { label: 'Ballaststoffe', short: 'Ballaststoffe', kind: 'min', color: 'var(--fiber)', decimals: 0, unit: 'g' },
  sugar: { label: 'Zucker', short: 'Zucker', kind: 'max', color: 'var(--sugar)', decimals: 0, unit: 'g' },
  satFat: { label: 'Gesättigte Fettsäuren', short: 'Ges. Fett', kind: 'max', color: 'var(--fat)', decimals: 0, unit: 'g' },
  salt: { label: 'Salz', short: 'Salz', kind: 'max', color: 'var(--salt)', decimals: 1, unit: 'g' },
  potassium: { label: 'Kalium', short: 'Kalium', kind: 'min', color: 'var(--potassium)', decimals: 0, unit: 'mg' }
};

export const EXTRA_ORDER: ExtraNutrient[] = ['fiber', 'sugar', 'satFat', 'salt', 'potassium'];

/** "6,2 g" oder "3.400 mg" */
export const extraText = (n: ExtraNutrient, v: number) =>
  `${v.toLocaleString('de-DE', { maximumFractionDigits: EXTRA[n].decimals })} ${EXTRA[n].unit}`;

export const DEFAULT_NUTRIENTS: ExtraNutrient[] = ['fiber', 'sugar'];

/** Die mitgezählten Nährwerte in fester Reihenfolge */
export const trackedNutrients = (s: Pick<Settings, 'nutrients'>) =>
  EXTRA_ORDER.filter((n) => (s.nutrients ?? DEFAULT_NUTRIENTS).includes(n));

export const glassSize = (s: Pick<Settings, 'glassMl'>) => s.glassMl ?? 250;
