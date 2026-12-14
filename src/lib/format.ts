const intFmt = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const oneFmt = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const twoFmt = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

export const fmtInt = (n: number) => intFmt.format(Math.round(n));
export const fmt1 = (n: number) => oneFmt.format(n);
export const fmt2 = (n: number) => twoFmt.format(n);

/** Parst deutsche Eingaben wie "72,5" */
export const parseNum = (s: string): number => {
  const n = parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

export const fmtDuration = (min: number) => {
  const total = Math.round(min * 60);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const fmtHoursMin = (hours: number) => {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 60) return `${h + 1} h`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

export const fmtMinutes = (min: number) => {
  if (min < 60) return `${Math.round(min)} min`;
  return fmtHoursMin(min / 60);
};

/** Pace in min/km als "5:24" */
export const fmtPace = (durationMin: number, km: number) => {
  if (!km || !durationMin) return '–';
  const pace = durationMin / km;
  const m = Math.floor(pace);
  const s = Math.round((pace - m) * 60);
  if (s === 60) return `${m + 1}:00`;
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const fmtKg = (kg: number) => `${fmt1(kg)} kg`;

export const plural = (n: number, one: string, many: string) => `${fmtInt(n)} ${n === 1 ? one : many}`;
