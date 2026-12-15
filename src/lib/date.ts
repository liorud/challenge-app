import type { DayKey } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export const keyFromDate = (d: Date): DayKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayKey = (): DayKey => keyFromDate(new Date());

export const dateFromKey = (k: DayKey): Date => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const addDays = (k: DayKey, n: number): DayKey => {
  const d = dateFromKey(k);
  d.setDate(d.getDate() + n);
  return keyFromDate(d);
};

export const daysBetween = (a: DayKey, b: DayKey) =>
  Math.round((dateFromKey(b).getTime() - dateFromKey(a).getTime()) / 86_400_000);

/** Montag der Woche */
export const startOfWeek = (k: DayKey): DayKey => {
  const d = dateFromKey(k);
  const dow = (d.getDay() + 6) % 7;
  return addDays(k, -dow);
};

export const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const timeToMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const minutesToTime = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

const longFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const shortFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
const dayMonthFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });
const wdFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });
const monthFmt = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });

export const formatLong = (k: DayKey) => longFmt.format(dateFromKey(k));
export const formatShort = (k: DayKey) => shortFmt.format(dateFromKey(k)).replace(/\.,/, ',');
export const formatDayMonth = (k: DayKey) => dayMonthFmt.format(dateFromKey(k));
export const weekdayShort = (k: DayKey) => wdFmt.format(dateFromKey(k)).replace('.', '');
const wdLongFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long' });
export const weekdayLong = (k: DayKey) => wdLongFmt.format(dateFromKey(k));
export const formatMonth = (k: DayKey) => monthFmt.format(dateFromKey(k));

export const relativeDay = (k: DayKey) => {
  const diff = daysBetween(k, todayKey());
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Gestern';
  if (diff === -1) return 'Morgen';
  return formatShort(k);
};

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return 'Gute Nacht';
  if (h < 11) return 'Guten Morgen';
  if (h < 17) return 'Hallo';
  if (h < 22) return 'Guten Abend';
  return 'Gute Nacht';
};

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
