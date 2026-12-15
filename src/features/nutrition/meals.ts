import { nowTime, todayKey } from '../../lib/date';
import type { DayKey, MealType } from '../../lib/types';

export const MEALS: { id: MealType; label: string; defaultTime: string }[] = [
  { id: 'breakfast', label: 'Frühstück', defaultTime: '08:00' },
  { id: 'lunch', label: 'Mittagessen', defaultTime: '12:30' },
  { id: 'dinner', label: 'Abendessen', defaultTime: '19:00' },
  { id: 'snack', label: 'Snacks', defaultTime: '15:30' }
];

export const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.id, m.label])) as Record<MealType, string>;

export const MEAL_OPTIONS = MEALS.map((m) => ({
  value: m.id,
  label: m.id === 'breakfast' ? 'Früh' : m.id === 'lunch' ? 'Mittag' : m.id === 'dinner' ? 'Abend' : 'Snack'
}));

/** "Zum Frühstück", "Zu den Snacks" … */
export const MEAL_TO: Record<MealType, string> = {
  breakfast: 'Zum Frühstück',
  lunch: 'Zum Mittagessen',
  dinner: 'Zum Abendessen',
  snack: 'Zu den Snacks'
};

/** Bis wann man eine Mahlzeit üblicherweise isst. Danach ist ein Eintrag eher nachgetragen. */
const MEAL_END: Record<MealType, string> = { breakfast: '10:30', lunch: '14:30', dinner: '23:00', snack: '24:00' };

/**
 * Uhrzeit für einen neuen Eintrag: heute meist jetzt. Wer nachmittags das Mittagessen
 * nachträgt, bekommt die übliche Mittagszeit statt der aktuellen Uhrzeit.
 */
export function suggestTime(date: DayKey, meal: MealType) {
  const usual = MEALS.find((m) => m.id === meal)!.defaultTime;
  if (date !== todayKey()) return usual;
  const now = nowTime();
  return now > MEAL_END[meal] ? usual : now;
}

/** Welche Mahlzeit gerade dran ist */
export const mealForNow = (): MealType => {
  const h = Number(nowTime().slice(0, 2));
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 17) return 'snack';
  return 'dinner';
};

/** Heute mit einer Uhrzeit, die noch kommt: wird vorgemerkt */
export const isFuture = (date: DayKey, time: string) => date === todayKey() && time > nowTime();
