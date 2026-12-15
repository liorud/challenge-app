import { baseTdee, bmr } from './calc';
import { addDays, timeToMinutes } from './date';
import type { CardioEntry, DayKey, Goals, Profile, Settings, SleepEntry, StrengthWorkout } from './types';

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
}

interface Input {
  profile: Profile;
  goals: Pick<Goals, 'sleepHours'>;
  settings: Pick<Settings, 'addExerciseKcal'>;
  sleep: SleepEntry[];
  cardio: CardioEntry[];
  strength: StrengthWorkout[];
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

export function burnToday({ profile, goals, settings, sleep, cardio, strength, today, now }: Input): Burn {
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
  const dailyK = dailyDay * Math.min(1, awakeMin / awakeDayMin);
  const training = trainingOn(today, cardio, strength);
  const projected = (b / 24) * (24 - sleepHours) + (b / 24) * sleepHours * SLEEP_FACTOR + dailyDay + training;

  return {
    sleep: Math.round(sleepK),
    rest: Math.round(restK),
    daily: Math.round(dailyK),
    training: Math.round(training),
    total: Math.round(sleepK + restK + dailyK + training),
    projected: Math.round(projected),
    lastNight: entry ? { hours: entry.hours, kcal: sleepBurn(profile, entry.hours) } : undefined
  };
}
