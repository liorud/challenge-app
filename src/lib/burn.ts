import { baseTdee, bmr } from './calc';
import { addDays, timeToMinutes } from './date';
import type { ActivityLevel, CardioEntry, DayKey, Goals, Profile, Settings, SleepEntry, StepsEntry, StrengthWorkout } from './types';

/**
 * Geschätzter Kalorienverbrauch über den Tag, ganz ohne Eintippen:
 * Grundumsatz (im Schlaf etwas weniger), Alltagsbewegung aus dem Aktivitätslevel
 * bzw. dem gelernten Verbrauch und eingetragenes Training.
 */

/** Im Schlaf liegt der Verbrauch etwa 5 % unter dem Grundumsatz */
const SLEEP_FACTOR = 0.95;
const DAY_MIN = 1440;

/** Verbrauch für eine Nacht mit so vielen Stunden Schlaf */
export const sleepBurn = (p: Profile, hours: number) => Math.round((bmr(p) / 24) * hours * SLEEP_FACTOR);

// Schritte ------------------------------------------------------------------------

/** So viele Schritte stecken ungefähr im jeweiligen Aktivitätslevel */
const TYPICAL_STEPS: Record<ActivityLevel, number> = { sedentary: 4000, light: 6500, moderate: 8500, active: 10000, very_active: 12000 };

/** Schrittlänge etwa 41,5 % der Körpergröße */
const stepLengthM = (p: Pick<Profile, 'heightCm'>) => (p.heightCm * 0.415) / 100;

export const stepsKm = (p: Pick<Profile, 'heightCm'>, n: number) => (n * stepLengthM(p)) / 1000;

/** Gehen kostet etwa 0,5 kcal pro kg Körpergewicht und km zusätzlich zum Grundumsatz */
export const stepsKcal = (p: Pick<Profile, 'heightCm' | 'weightKg'>, n: number) => 0.5 * p.weightKg * stepsKm(p, n);

/** Gehen, Laufen und Wandern, die schon als Training zählen, stecken auch in den Schritten */
const cardioSteps = (p: Pick<Profile, 'heightCm'>, cardio: CardioEntry[], d: DayKey) =>
  cardio
    .filter((c) => c.date === d && (c.type === 'walk' || c.type === 'run' || c.type === 'hike') && c.distanceKm)
    .reduce((s, c) => s + (c.distanceKm! * 1000) / stepLengthM(p), 0);

export interface Burn {
  /** Seit Mitternacht, in kcal */
  sleep: number;
  rest: number;
  daily: number;
  training: number;
  total: number;
  /** Hochrechnung für den ganzen Tag */
  projected: number;
  /** Ganze letzte Nacht, auch vor Mitternacht */
  lastNight?: { hours: number; kcal: number };
  /** Eingetragene Schritte und was sie verbraucht haben */
  steps?: { n: number; kcal: number; km: number };
}

interface Input {
  profile: Profile;
  goals: Pick<Goals, 'sleepHours'>;
  settings: Pick<Settings, 'addExerciseKcal'>;
  sleep: SleepEntry[];
  cardio: CardioEntry[];
  strength: StrengthWorkout[];
  /** Schritte von heute, falls eingetragen */
  steps?: StepsEntry;
  today: DayKey;
  now: Date;
}

const trainingOn = (d: DayKey, cardio: CardioEntry[], strength: StrengthWorkout[]) =>
  cardio.filter((c) => c.date === d).reduce((s, c) => s + c.kcal, 0) + strength.filter((w) => w.date === d).reduce((s, w) => s + w.kcal, 0);

/** Übliche Aufstehzeit aus den letzten Einträgen, sonst 7 Uhr */
const usualWake = (sleep: SleepEntry[]) => {
  const recent = sleep.slice(0, 14);
  if (!recent.length) return 7 * 60;
  return Math.round(recent.reduce((s, e) => s + timeToMinutes(e.wake), 0) / recent.length);
};

export function burnToday({ profile, goals, settings, sleep, cardio, strength, steps, today, now }: Input): Burn {
  const b = bmr(profile);
  const tdee = baseTdee(profile);
  const perMin = b / DAY_MIN;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // Alltag = Gesamtumsatz ohne Grundumsatz. Das Aktivitätslevel enthält dein übliches Training
  // schon im Schnitt, darum zieht die App den Durchschnitt der letzten 4 Wochen ab und zählt
  // das Training des Tages einzeln. So sind Trainingstage höher und Ruhetage niedriger.
  let avgTraining = 0;
  for (let i = 1; i <= 28; i++) avgTraining += trainingOn(addDays(today, -i), cardio, strength);
  avgTraining /= 28;
  const trainingIncluded = !settings.addExerciseKcal || profile.tdeeMeasured !== undefined;
  const dailyDay = Math.max(b * 0.1, tdee - b - (trainingIncluded ? avgTraining : 0));

  const entry = sleep.find((e) => e.date === today);
  const sleepHours = entry?.hours ?? goals.sleepHours;

  // Schlaf seit Mitternacht. Ohne Eintrag: bis zur üblichen Aufstehzeit, höchstens bis jetzt,
  // denn wer die App offen hat, ist wach.
  let sleepStart = 0;
  let sleepEnd: number;
  if (entry) {
    const bed = timeToMinutes(entry.bedtime);
    const wake = timeToMinutes(entry.wake);
    sleepEnd = wake;
    if (bed < wake) sleepStart = bed;
  } else {
    sleepEnd = usualWake(sleep);
  }
  const sleepMin = Math.max(0, Math.min(nowMin, sleepEnd) - Math.min(nowMin, sleepStart));
  const awakeMin = Math.max(0, nowMin - sleepMin);
  const awakeDayMin = Math.max(60, (24 - sleepHours) * 60);

  const sleepK = perMin * sleepMin * SLEEP_FACTOR;
  const restK = perMin * awakeMin;
  const training = trainingOn(today, cardio, strength);

  // Alltag ohne Schritte: gleichmäßig über die wache Zeit verteilt. Mit Schritten zählt der
  // Gehanteil genau, für die Zeit nach dem Eintragen rechnet die App mit dem üblichen Tempo.
  let dailyK = dailyDay * Math.min(1, awakeMin / awakeDayMin);
  let dailyProjected = dailyDay;
  let stepsInfo: Burn['steps'];
  if (steps && steps.n > 0) {
    const walkUsual = Math.min(dailyDay * 0.7, stepsKcal(profile, TYPICAL_STEPS[profile.activity]));
    const other = dailyDay - walkUsual;
    const own = Math.max(0, steps.n - cardioSteps(profile, cardio, today));
    const walked = stepsKcal(profile, own);
    const awakeStart = nowMin - awakeMin;
    const sinceEntry = Math.max(0, nowMin - Math.max(timeToMinutes(steps.time), awakeStart));
    const remaining = Math.max(0, awakeDayMin - awakeMin);
    const walkSoFar = walked + (walkUsual * sinceEntry) / awakeDayMin;
    dailyK = other * Math.min(1, awakeMin / awakeDayMin) + walkSoFar;
    dailyProjected = other + walkSoFar + (walkUsual * remaining) / awakeDayMin;
    stepsInfo = { n: steps.n, kcal: Math.round(walked), km: stepsKm(profile, steps.n) };
  }
  const projected = (b / 24) * (24 - sleepHours) + (b / 24) * sleepHours * SLEEP_FACTOR + dailyProjected + training;

  return {
    sleep: Math.round(sleepK),
    rest: Math.round(restK),
    daily: Math.round(dailyK),
    training: Math.round(training),
    total: Math.round(sleepK + restK + dailyK + training),
    projected: Math.round(projected),
    lastNight: entry ? { hours: entry.hours, kcal: sleepBurn(profile, entry.hours) } : undefined,
    steps: stepsInfo
  };
}
