import type { MealType } from '../../lib/types';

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
