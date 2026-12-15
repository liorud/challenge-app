import { BASIC_ITEMS } from './basics';
import { addDays, formatDayMonth, timeToMinutes, weekdayLong } from './date';
import { avoidFilter } from './dislikes';
import { trackedNutrients } from './nutrients';
import { scaleNutrients } from './openfoodfacts';
import { pieceOf } from './portions';
import type { DayKey, Diet, FoodEntry, FoodItem, MealType } from './types';
import type { DataState } from '../store/useStore';

/**
 * Ideen für die Mahlzeiten, die heute noch fehlen. Die Mengen passen sich an das an,
 * was bis zum Ziel noch offen ist. Gerichte, die du schon öfter gegessen hast, und deine
 * eigenen Mahlzeiten der letzten Wochen kommen zuerst.
 */

type Template = { id: string; name: string; meals: MealType[]; diet: Diet; items: [string, number][] };

const B: MealType[] = ['breakfast'];
const M: MealType[] = ['lunch', 'dinner'];
const S: MealType[] = ['snack'];

/** Mengen für eine normale Portion. Die App skaliert sie passend zum Tag. */
const TEMPLATES: Template[] = [
  // Frühstück
  { id: 'oats-skyr', name: 'Haferflocken mit Skyr und Beeren', meals: B, diet: 'vegetarian', items: [['haferflocken', 60], ['skyr', 150], ['heidelbeeren', 100], ['milch15', 150]] },
  { id: 'oats-pb', name: 'Porridge mit Banane und Erdnussbutter', meals: B, diet: 'vegan', items: [['haferflocken', 60], ['sojadrink', 250], ['banane', 120], ['erdnussbutter', 15]] },
  { id: 'bread-egg', name: 'Vollkornbrot mit Ei und Käse', meals: B, diet: 'vegetarian', items: [['vollkornbrot', 100], ['ei', 110], ['gouda', 20], ['tomate', 100]] },
  { id: 'quark-fruit', name: 'Quark mit Apfel und Walnüssen', meals: B, diet: 'vegetarian', items: [['magerquark', 250], ['apfel', 170], ['walnuesse', 20], ['haferflocken', 20]] },
  { id: 'scrambled', name: 'Rührei mit Vollkorntoast und Paprika', meals: B, diet: 'vegetarian', items: [['ruehrei', 180], ['vollkorntoast', 56], ['paprika', 80]] },
  { id: 'muesli-yog', name: 'Müsli mit Joghurt und Erdbeeren', meals: B, diet: 'vegetarian', items: [['muesli', 50], ['joghurt15', 200], ['erdbeeren', 100]] },
  { id: 'roll-turkey', name: 'Vollkornbrötchen mit Frischkäse und Putenbrust', meals: B, diet: 'omnivore', items: [['vollkornbroetchen', 70], ['frischkaese', 30], ['putenbrust', 40], ['gurke', 50]] },
  { id: 'tofu-scramble', name: 'Tofu-Rührei mit Brot und Tomate', meals: B, diet: 'vegan', items: [['tofu', 150], ['vollkornbrot', 100], ['tomate', 100], ['oel', 5]] },
  { id: 'cottage-bread', name: 'Brot mit Hüttenkäse und Gurke', meals: B, diet: 'vegetarian', items: [['vollkornbrot', 100], ['huettenkaese', 150], ['gurke', 80]] },

  // Mittag und Abend
  { id: 'chicken-rice', name: 'Hähnchen mit Reis und Brokkoli', meals: M, diet: 'omnivore', items: [['haehnchen-gebraten', 150], ['reis', 200], ['brokkoli', 200], ['oel', 5]] },
  { id: 'salmon-potato', name: 'Lachs mit Kartoffeln und Spinat', meals: M, diet: 'omnivore', items: [['lachs', 125], ['kartoffeln', 250], ['spinat', 150]] },
  { id: 'bolo', name: 'Spaghetti Bolognese', meals: M, diet: 'omnivore', items: [['bolognese', 400]] },
  { id: 'lentil-curry', name: 'Linsen-Curry mit Reis und Spinat', meals: M, diet: 'vegan', items: [['linsen', 200], ['reis', 150], ['spinat', 100], ['oel', 10]] },
  { id: 'chili', name: 'Chili sin Carne mit Reis', meals: M, diet: 'vegan', items: [['kidneybohnen', 150], ['mais', 80], ['paprika', 100], ['tomate', 150], ['reis', 150]] },
  { id: 'chicken-wrap', name: 'Wrap mit Hähnchen und Salat', meals: M, diet: 'omnivore', items: [['wrap', 120], ['haehnchen-gebraten', 120], ['salat', 40], ['tomate', 60], ['joghurt15', 40]] },
  { id: 'chickpea-feta', name: 'Kichererbsen-Salat mit Feta', meals: M, diet: 'vegetarian', items: [['kichererbsen', 150], ['feta', 50], ['gurke', 100], ['tomate', 100], ['paprika', 80], ['oel', 10]] },
  { id: 'tuna-pasta', name: 'Nudeln mit Thunfisch und Tomaten', meals: M, diet: 'omnivore', items: [['nudeln', 250], ['thunfisch', 100], ['tomate', 150], ['zwiebel', 30], ['oel', 5]] },
  { id: 'beef-pan', name: 'Hackpfanne mit Kartoffeln und Zucchini', meals: M, diet: 'omnivore', items: [['rinderhack', 125], ['kartoffeln', 250], ['zucchini', 150], ['paprika', 80], ['oel', 5]] },
  { id: 'tofu-rice', name: 'Tofu mit Reis und Gemüse', meals: M, diet: 'vegan', items: [['tofu', 200], ['reis', 200], ['brokkoli', 150], ['karotte', 80], ['oel', 10]] },
  { id: 'potato-quark', name: 'Pellkartoffeln mit Kräuterquark', meals: M, diet: 'vegetarian', items: [['kartoffeln', 350], ['magerquark', 200], ['gurke', 100], ['oel', 5]] },
  { id: 'sweetpotato', name: 'Süßkartoffel mit Hähnchen und Erbsen', meals: M, diet: 'omnivore', items: [['suesskartoffel', 250], ['haehnchen-gebraten', 130], ['erbsen', 100]] },
  { id: 'couscous', name: 'Couscous mit Kichererbsen und Gemüse', meals: M, diet: 'vegan', items: [['couscous', 200], ['kichererbsen', 120], ['zucchini', 100], ['paprika', 80], ['oel', 10]] },
  { id: 'brotzeit', name: 'Brotzeit mit Schinken und Hüttenkäse', meals: ['dinner'], diet: 'omnivore', items: [['vollkornbrot', 150], ['huettenkaese', 150], ['kochschinken', 50], ['tomate', 100], ['gurke', 100]] },
  { id: 'brotzeit-veg', name: 'Brotzeit mit Ei und Hüttenkäse', meals: ['dinner'], diet: 'vegetarian', items: [['vollkornbrot', 150], ['huettenkaese', 150], ['ei', 55], ['paprika', 100], ['gurke', 100]] },
  { id: 'omelette', name: 'Omelett mit Pilzen und Spinat', meals: M, diet: 'vegetarian', items: [['ruehrei', 180], ['champignons', 100], ['spinat', 50], ['vollkornbrot', 50]] },
  { id: 'hummus-bowl', name: 'Quinoa-Bowl mit Hummus und Avocado', meals: M, diet: 'vegan', items: [['quinoa', 200], ['hummus', 60], ['kichererbsen', 80], ['gurke', 80], ['tomate', 80], ['avocado', 40]] },
  { id: 'pasta-chicken', name: 'Nudeln mit Tomatensoße und Hähnchen', meals: M, diet: 'omnivore', items: [['nudeln-tomate', 350], ['haehnchen-gebraten', 100]] },

  // Snacks, wenn die Hauptmahlzeiten durch sind
  { id: 'skyr-berries', name: 'Skyr mit Beeren', meals: S, diet: 'vegetarian', items: [['skyr', 200], ['heidelbeeren', 80]] },
  { id: 'apple-pb', name: 'Apfel mit Erdnussbutter', meals: S, diet: 'vegan', items: [['apfel', 170], ['erdnussbutter', 15]] },
  { id: 'cottage', name: 'Hüttenkäse mit Gurke', meals: S, diet: 'vegetarian', items: [['huettenkaese', 200], ['gurke', 100]] },
  { id: 'nuts-banana', name: 'Banane und Mandeln', meals: S, diet: 'vegan', items: [['banane', 120], ['mandeln', 25]] },
  { id: 'shake', name: 'Proteinshake mit Milch', meals: S, diet: 'vegetarian', items: [['whey', 30], ['milch15', 300]] },
  { id: 'quark-rice-cakes', name: 'Reiswaffeln mit Quark und Erdbeeren', meals: S, diet: 'vegetarian', items: [['reiswaffel', 22.5], ['magerquark', 150], ['erdbeeren', 100]] }
];

const BY_ID = new Map(BASIC_ITEMS.map((b) => [b.id, b]));

/** Ernährungsform: Vegan passt für alle, Vegetarisch für Vegetarier und Allesesser */
const fits = (t: Diet, d: Diet) => t === 'vegan' || (t === 'vegetarian' && d !== 'vegan') || d === 'omnivore';

export interface IdeaItem {
  item: FoodItem;
  grams: number;
  pieces?: { n: number; label: string };
}

export interface IdeaTotals {
  kcal: number;
  protein: number;
  fiber: number;
  /** Freier Zucker */
  sugar: number;
  potassium: number;
}

export interface Idea {
  id: string;
  name: string;
  /** Aus dem eingebauten Vorrat, skaliert */
  items?: IdeaItem[];
  /** Eigene Mahlzeit von einem früheren Tag, so wie sie war */
  entries?: FoodEntry[];
  totals: IdeaTotals;
}

export interface Slot {
  meal: MealType;
  target: { kcal: number; protein: number };
  ideas: Idea[];
}

const MAIN: MealType[] = ['breakfast', 'lunch', 'dinner'];
/** Anteil am Tag, Snacks bekommen einen kleinen Rest */
const SHARE: Record<MealType, number> = { breakfast: 0.27, lunch: 0.36, dinner: 0.3, snack: 0.07 };
/** Danach schlägt die App diese Mahlzeit nicht mehr vor */
const LAST_CALL: Record<MealType, string> = { breakfast: '10:30', lunch: '14:30', dinner: '21:30', snack: '23:00' };

/** Gut zählbar, alles andere in g bzw. ml */
const COUNTABLE = new Set(['Stück', 'Scheibe', 'Waffel', 'Riegel']);

const nice = (g: number) => (g < 20 ? Math.max(1, Math.round(g)) : g < 100 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10);

function build(t: Template, f: number): IdeaItem[] {
  return t.items.map(([id, g]) => {
    const item = BY_ID.get(`basic-${id}`)!;
    const pc = pieceOf(item);
    if (pc && COUNTABLE.has(pc.label)) {
      const n = Math.max(1, Math.round((g * f) / pc.g));
      return { item, grams: Math.round(n * pc.g * 10) / 10, pieces: { n, label: pc.label } };
    }
    return { item, grams: nice(g * f) };
  });
}

function sumItems(items: IdeaItem[]): IdeaTotals {
  const t: IdeaTotals = { kcal: 0, protein: 0, fiber: 0, sugar: 0, potassium: 0 };
  for (const { item, grams } of items) {
    const n = scaleNutrients(item.per100, grams);
    t.kcal += n.kcal;
    t.protein += n.protein;
    t.fiber += n.fiber ?? 0;
    t.sugar += item.naturalSugar ? 0 : (n.sugar ?? 0);
    t.potassium += n.potassium ?? 0;
  }
  return t;
}

function sumEntries(entries: FoodEntry[]): IdeaTotals {
  const t: IdeaTotals = { kcal: 0, protein: 0, fiber: 0, sugar: 0, potassium: 0 };
  for (const e of entries) {
    t.kcal += e.kcal;
    t.protein += e.protein;
    t.fiber += e.fiber ?? 0;
    t.sugar += e.naturalSugar ? 0 : (e.sugar ?? 0);
    t.potassium += e.potassium ?? 0;
  }
  return t;
}

/** Eigene Mahlzeiten der letzten 4 Wochen, jede Zusammenstellung einmal */
function ownMeals(foods: FoodEntry[], meal: MealType, today: DayKey): Idea[] {
  const seen = new Set<string>();
  const out: Idea[] = [];
  for (let i = 1; i <= 28; i++) {
    const d = addDays(today, -i);
    const entries = foods.filter((f) => f.date === d && f.meal === meal);
    if (!entries.length || entries.some((e) => e.planned)) continue;
    const key = entries
      .map((e) => e.name)
      .sort()
      .join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const when = i === 1 ? 'gestern' : i < 7 ? `am ${weekdayLong(d)}` : `am ${formatDayMonth(d)}`;
    out.push({ id: `own-${d}-${meal}`, name: `Wie ${when}`, entries, totals: sumEntries(entries) });
  }
  return out;
}

interface Need {
  kcal: number;
  protein: number;
  fiber?: number;
  sugar?: number;
  potassium?: number;
}

/** Höher ist besser. Trifft Kalorien und Protein, achtet auf Ballaststoffe, Zucker und Kalium. */
function score(t: IdeaTotals, need: Need) {
  let s = -Math.abs(t.kcal - need.kcal) / Math.max(need.kcal, 150);
  s -= (1.5 * Math.max(0, need.protein - t.protein)) / Math.max(need.protein, 15);
  if (need.fiber) s += 0.3 * Math.min(1, t.fiber / need.fiber);
  if (need.sugar !== undefined) s -= (0.6 * Math.max(0, t.sugar - need.sugar)) / 10;
  if (need.potassium) s += 0.2 * Math.min(1, t.potassium / need.potassium);
  return s;
}

/**
 * Ideen für die Mahlzeiten von heute, die noch fehlen. Vorgemerktes zählt als schon geplant.
 * Sind Frühstück, Mittag und Abend vorbei oder eingetragen, kommt höchstens ein Snack.
 */
export function planDay(s: DataState, today: DayKey, nowMin: number): { slots: Slot[]; left: { kcal: number; protein: number } } {
  const p = s.profile;
  if (!p) return { slots: [], left: { kcal: 0, protein: 0 } };
  const diet = p.diet ?? 'omnivore';
  const tracked = trackedNutrients(s.settings);
  const todays = s.foods.filter((f) => f.date === today);
  const had = sumEntries(todays);
  const left = { kcal: s.goals.kcal - had.kcal, protein: Math.max(0, s.goals.protein - had.protein) };

  const open = MAIN.filter((m) => !todays.some((f) => f.meal === m) && nowMin < timeToMinutes(LAST_CALL[m]));
  let meals: MealType[] = open;
  if (!open.length) meals = left.kcal >= 150 && nowMin < timeToMinutes(LAST_CALL.snack) ? ['snack'] : [];
  if (!meals.length || left.kcal < 150) return { slots: [], left };

  // Wie oft du die Zutaten schon gegessen hast: nach ein paar Tagen kommt mehr von dem, was du magst
  const uses = new Map(s.library.map((l) => [l.id, l.uses]));
  const familiar = (items: IdeaItem[]) => items.reduce((a, i) => a + Math.min(1, (uses.get(i.item.id) ?? 0) / 3), 0) / items.length;

  // Was du dir beim Coach als „mag ich nicht“ oder „vertrage ich nicht“ gemerkt hast, kommt nicht vor
  const avoids = avoidFilter(s.coachNotes);
  const avoided = (t: Template) => avoids(t.name) || t.items.some(([id]) => avoids(BY_ID.get(`basic-${id}`)?.name ?? ''));

  const shareSum = meals.reduce((a, m) => a + SHARE[m], 0) + (meals.includes('snack') ? 0 : SHARE.snack);
  const used = new Set<string>();
  const slots: Slot[] = [];
  for (const meal of meals) {
    const w = meal === 'snack' ? 1 : SHARE[meal] / shareSum;
    // Eine Mahlzeit wird höchstens ein Drittel größer als sonst, auch wenn vorher etwas fehlt.
    // Wer das Mittagessen nicht eingetragen hat, soll abends nicht den halben Tag essen.
    const need: Need = {
      kcal: meal === 'snack' ? Math.min(left.kcal, 400) : Math.min(left.kcal * w, s.goals.kcal * SHARE[meal] * 1.35),
      protein: meal === 'snack' ? left.protein : Math.min(left.protein * w, s.goals.protein * SHARE[meal] * 1.5),
      fiber: tracked.includes('fiber') ? Math.max(0, s.goals.fiber - had.fiber) * w : undefined,
      sugar: tracked.includes('sugar') ? Math.max(0, s.goals.sugar - had.sugar) * w : undefined,
      potassium: tracked.includes('potassium') ? Math.max(0, s.goals.potassium - had.potassium) * w : undefined
    };

    const candidates: { idea: Idea; score: number }[] = [];
    for (const t of TEMPLATES) {
      if (!t.meals.includes(meal) || !fits(t.diet, diet) || avoided(t)) continue;
      const base = sumItems(build(t, 1));
      const f = Math.min(1.6, Math.max(0.6, need.kcal / base.kcal));
      const items = build(t, f);
      const totals = sumItems(items);
      const bonus = 0.25 * familiar(items) - (used.has(t.id) ? 0.5 : 0);
      candidates.push({ idea: { id: t.id, name: t.name, items, totals }, score: score(totals, need) + bonus });
    }
    for (const own of ownMeals(s.foods, meal, today)) {
      candidates.push({ idea: own, score: score(own.totals, need) + 0.3 - (used.has(own.id) ? 0.5 : 0) });
    }
    candidates.sort((a, b) => b.score - a.score);
    const ideas = candidates.slice(0, 8).map((c) => c.idea);
    if (ideas[0]) used.add(ideas[0].id);
    slots.push({ meal, target: { kcal: Math.round(need.kcal), protein: Math.round(need.protein) }, ideas });
  }
  return { slots, left };
}
