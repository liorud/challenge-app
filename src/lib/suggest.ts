import type { IconName } from '../components/Icon';
import { losesWeight } from './calc';
import { addDays, daysBetween, nowTime, relativeDay, startOfWeek } from './date';
import { tipsFor } from './foodTips';
import { fmt1, fmtInt } from './format';
import { EXTRA, glassSize, trackedNutrients } from './nutrients';
import { tdeeSuggestion } from './plan';
import { sumFoods } from './stats';
import type { DayKey, FoodEntry, FoodItem, MealType } from './types';
import type { DataState } from '../store/useStore';

const MEAL_NAME: Record<MealType, string> = { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', snack: 'Snacks' };

/** Die letzte Mahlzeit dieser Art aus der vergangenen Woche, z. B. das Frühstück von gestern */
export function previousMeal(foods: FoodEntry[], meal: MealType, date: DayKey) {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(date, -i);
    const entries = foods.filter((f) => f.date === d && f.meal === meal);
    if (entries.length) return { date: d, entries };
  }
  return null;
}

/** "Skyr, Haferflocken und 2 weitere" */
export const listNames = (entries: { name: string }[], max = 2) => {
  const names = entries.map((e) => e.name);
  if (names.length <= max + 1) return names.join(', ');
  return `${names.slice(0, max).join(', ')} und ${names.length - max} weitere`;
};

export type TipAction =
  | { kind: 'copy-meal'; entries: FoodEntry[]; meal: MealType }
  | { kind: 'open-product'; item: FoodItem; meal: MealType }
  | { kind: 'open-food'; meal: MealType }
  | { kind: 'open-strength' }
  | { kind: 'open-fitness' }
  | { kind: 'open-weight' }
  | { kind: 'open-steps' }
  | { kind: 'add-water'; ml: number }
  | { kind: 'apply-tdee'; tdee: number };

export interface Tip {
  id: string;
  icon: IconName;
  color: string;
  title: string;
  body: string;
  action?: { label: string; do: TipAction };
  dismissable?: boolean;
}

/** Lebensmittel aus der eigenen Liste mit viel Protein je Kalorie (mind. 8 g je 100 kcal) */
const proteinRich = (library: FoodItem[]) =>
  library
    .filter((l) => l.per100.kcal > 0 && (l.per100.protein / l.per100.kcal) * 100 >= 8 && l.per100.protein >= 5)
    .sort((a, b) => b.uses - a.uses);

/**
 * Persönliche Hinweise für heute, wichtigste zuerst.
 * Alles kommt aus den eigenen Daten: Ziel, Tageszeit, was schon eingetragen ist.
 */
export function buildTips(s: DataState, today: DayKey, meal: MealType): Tip[] {
  const p = s.profile;
  if (!p) return [];
  const tips: Tip[] = [];
  const hour = Number(nowTime().slice(0, 2));
  const todays = s.foods.filter((f) => f.date === today);
  const totals = sumFoods(todays);
  const seed = daysBetween('2024-01-01', today);
  const diet = p.diet ?? 'omnivore';

  // 1. Gelernter Verbrauch weicht von der Rechnung ab
  const dismissed = s.settings.tdeeHintDismissed && daysBetween(s.settings.tdeeHintDismissed, today) < 14;
  if (s.autoGoals && !dismissed) {
    const t = tdeeSuggestion(p, s.foods, s.weights);
    if (t) {
      tips.push({
        id: 'tdee',
        icon: 'flash',
        color: 'var(--kcal)',
        title: `Dein Verbrauch liegt eher bei ${fmtInt(t.tdee)} kcal`,
        body: `Das zeigen deine Einträge und dein Gewicht der letzten ${t.days} Tage. Bisher rechnet die App mit ${fmtInt(t.current)} kcal. Mit dem gelernten Wert passen deine Ziele besser zu dir.`,
        action: { label: 'Ziele anpassen', do: { kind: 'apply-tdee', tdee: t.tdee } },
        dismissable: true
      });
    }
  }

  // 2. Mahlzeit wie beim letzten Mal
  const prev = todays.some((f) => f.meal === meal) ? null : previousMeal(s.foods, meal, today);
  if (prev) {
    const kcal = prev.entries.reduce((a, f) => a + f.kcal, 0);
    tips.push({
      id: 'meal',
      icon: 'repeat',
      color: 'var(--kcal)',
      title: `${MEAL_NAME[meal]} wie ${relativeDay(prev.date).toLowerCase()}?`,
      body: `${listNames(prev.entries)}, zusammen ${fmtInt(kcal)} kcal.`,
      action: { label: 'Eintragen', do: { kind: 'copy-meal', entries: prev.entries, meal } }
    });
  }

  // 3. Protein fehlt am Nachmittag oder Abend
  const proteinLeft = s.goals.protein - totals.protein;
  if (hour >= 14 && todays.length && proteinLeft >= 25) {
    const own = proteinRich(s.library)[0];
    const ideas = tipsFor('protein', diet, 2, seed);
    const body = own
      ? `Aus deinen Lebensmitteln passt ${own.name} gut, ${fmt1(own.per100.protein)} g Protein je 100 ${own.unit ?? 'g'}.`
      : `Zum Beispiel ${ideas.map((t) => `${t.name} (${t.portion}, etwa ${t.protein} g)`).join(' oder ')}.`;
    tips.push({
      id: 'protein',
      icon: 'target',
      color: 'var(--protein)',
      title: `Noch ${fmtInt(proteinLeft)} g Protein bis zu deinem Ziel`,
      body,
      action: own
        ? { label: 'Eintragen', do: { kind: 'open-product', item: own, meal } }
        : { label: 'Essen eintragen', do: { kind: 'open-food', meal } }
    });
  }

  // 4. Training: beim Aufbauen zählt Krafttraining, sonst das Wochenziel
  const weekStart = startOfWeek(today);
  const daysLeft = 7 - daysBetween(weekStart, today);
  const inWeek = (d: DayKey) => d >= weekStart && d <= today;
  const strengthDone = s.strength.filter((w) => inWeek(w.date)).length;
  const allDone = strengthDone + s.cardio.filter((c) => inWeek(c.date)).length;
  const needsStrength = p.goal === 'recomp' || p.goal === 'gain';
  const strengthGoal = Math.min(3, s.goals.workoutsPerWeek);
  const trainedToday = s.strength.some((w) => w.date === today) || s.cardio.some((c) => c.date === today);
  if (!trainedToday) {
    if (needsStrength && strengthDone < strengthGoal && strengthGoal - strengthDone >= daysLeft - 1) {
      const missing = strengthGoal - strengthDone;
      tips.push({
        id: 'strength',
        icon: 'dumbbel',
        color: 'var(--move)',
        title: missing === 1 ? 'Noch ein Krafttraining diese Woche' : `Noch ${missing} Krafttrainings diese Woche`,
        body: 'Für Muskelaufbau braucht dein Körper regelmäßig den Reiz durch Gewichte. Die App schlägt dir die Steigerung zum letzten Mal vor.',
        action: { label: 'Training starten', do: { kind: 'open-strength' } }
      });
    } else if (!needsStrength && allDone < s.goals.workoutsPerWeek && s.goals.workoutsPerWeek - allDone >= daysLeft) {
      const missing = s.goals.workoutsPerWeek - allDone;
      tips.push({
        id: 'workout',
        icon: 'running',
        color: 'var(--move)',
        title: missing === 1 ? 'Noch ein Training diese Woche' : `Noch ${missing} Trainings diese Woche`,
        body: `Dein Ziel sind ${s.goals.workoutsPerWeek} pro Woche, ${daysLeft === 1 ? 'heute ist der letzte Tag' : `es bleiben ${daysLeft} Tage`}.`,
        action: { label: 'Training eintragen', do: { kind: 'open-fitness' } }
      });
    }
  }

  // 5. Zucker über der Grenze: größten Posten nennen
  const tracked = trackedNutrients(s.settings);
  if (tracked.includes('sugar') && totals.sugar > s.goals.sugar) {
    const free = (f: (typeof todays)[number]) => (f.naturalSugar ? 0 : (f.sugar ?? 0));
    const top = [...todays].sort((a, b) => free(b) - free(a))[0];
    tips.push({
      id: 'sugar',
      icon: 'flash',
      color: 'var(--sugar)',
      title: `${fmtInt(totals.sugar)} g Zucker, ${fmtInt(totals.sugar - s.goals.sugar)} g über deiner Grenze`,
      body: top && free(top) ? `Am meisten kam von ${top.name} (${fmtInt(free(top))} g).` : `Deine Grenze liegt bei ${fmtInt(s.goals.sugar)} g.`
    });
  }

  // 6. Ballaststoffe fehlen am Abend
  if (tracked.includes('fiber') && hour >= 16 && todays.length && totals.fiber < s.goals.fiber * 0.5) {
    const ideas = tipsFor('fiber', diet, 2, seed);
    tips.push({
      id: 'fiber',
      icon: 'cutlery',
      color: 'var(--fiber)',
      title: `Erst ${fmtInt(totals.fiber)} von ${fmtInt(s.goals.fiber)} g ${EXTRA.fiber.label}`,
      body: `Leicht nachzuholen mit ${ideas.map((t) => `${t.name} (${t.portion}, etwa ${t.fiber} g)`).join(' oder ')}.`,
      action: { label: 'Essen eintragen', do: { kind: 'open-food', meal } }
    });
  }

  // 7. Wenig getrunken
  const water = s.water[today] ?? 0;
  if (hour >= 13 && water < s.goals.waterMl * 0.4) {
    const glass = glassSize(s.settings);
    tips.push({
      id: 'water',
      icon: 'drop',
      color: 'var(--water)',
      title: `Erst ${fmt1(water / 1000)} von ${fmt1(s.goals.waterMl / 1000)} l getrunken`,
      body: 'Stell dir ein Glas in Sichtweite, das hilft mehr als jede Erinnerung.',
      action: { label: `+${glass} ml`, do: { kind: 'add-water', ml: glass } }
    });
  }

  // 8. Abends die Schritte, wenn du sie schon einmal eingetragen hast
  const stepDays = Object.keys(s.steps ?? {});
  if (hour >= 19 && !s.steps?.[today] && stepDays.length > 0) {
    tips.push({
      id: 'steps',
      icon: 'footprint',
      color: 'var(--burn-daily)',
      title: 'Wie viele Schritte heute?',
      body: 'Trag die Zahl aus der Health-App ein, dann stimmt dein Verbrauch für heute genauer.',
      action: { label: 'Schritte eintragen', do: { kind: 'open-steps' } }
    });
  }

  // 9. Länger nicht gewogen, wenn das Gewicht Teil des Ziels ist
  const lastWeigh = s.weights[0]?.date;
  if ((losesWeight(p.goal) || p.goal === 'gain') && (!lastWeigh || daysBetween(lastWeigh, today) >= 7)) {
    tips.push({
      id: 'weigh',
      icon: 'balance',
      color: 'var(--weight)',
      title: 'Zeit fürs Wiegen',
      body: 'Einmal pro Woche reicht, am besten morgens nach dem Aufstehen. Daraus berechnet die App dein echtes Tempo.',
      action: { label: 'Gewicht eintragen', do: { kind: 'open-weight' } }
    });
  }

  return tips;
}
