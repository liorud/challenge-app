import type { Diet } from './types';

/**
 * Ein paar übliche Lebensmittel als Vorschläge, wenn Protein oder Ballaststoffe fehlen.
 * Werte sind gerundete Durchschnittswerte für die angegebene Portion.
 */
export interface FoodTip {
  name: string;
  portion: string;
  protein: number;
  fiber: number;
  diets: Diet[];
}

const ALL: Diet[] = ['omnivore', 'vegetarian', 'vegan'];
const VEG: Diet[] = ['omnivore', 'vegetarian'];
const MEAT: Diet[] = ['omnivore'];

export const FOOD_TIPS: FoodTip[] = [
  { name: 'Magerquark', portion: '250 g', protein: 30, fiber: 0, diets: VEG },
  { name: 'Skyr', portion: '250 g', protein: 27, fiber: 0, diets: VEG },
  { name: 'Hüttenkäse', portion: '200 g', protein: 24, fiber: 0, diets: VEG },
  { name: 'Eier', portion: '3 Stück', protein: 20, fiber: 0, diets: VEG },
  { name: 'Hähnchenbrust', portion: '150 g', protein: 35, fiber: 0, diets: MEAT },
  { name: 'Thunfisch im eigenen Saft', portion: '1 Dose', protein: 28, fiber: 0, diets: MEAT },
  { name: 'Tofu', portion: '200 g', protein: 28, fiber: 1, diets: ALL },
  { name: 'Seitan', portion: '100 g', protein: 25, fiber: 1, diets: ALL },
  { name: 'Linsen, gekocht', portion: '200 g', protein: 18, fiber: 16, diets: ALL },
  { name: 'Edamame', portion: '150 g', protein: 16, fiber: 8, diets: ALL },
  { name: 'Kichererbsen, gekocht', portion: '150 g', protein: 13, fiber: 11, diets: ALL },
  { name: 'Haferflocken', portion: '60 g', protein: 8, fiber: 6, diets: ALL },
  { name: 'Chiasamen', portion: '2 EL', protein: 4, fiber: 7, diets: ALL },
  { name: 'Leinsamen, geschrotet', portion: '2 EL', protein: 4, fiber: 5, diets: ALL },
  { name: 'Vollkornbrot', portion: '2 Scheiben', protein: 7, fiber: 7, diets: ALL },
  { name: 'Brokkoli', portion: '200 g', protein: 6, fiber: 6, diets: ALL },
  { name: 'Apfel', portion: '1 Stück', protein: 0, fiber: 4, diets: ALL }
];

/** Gute Vorschläge für einen Nährwert, passend zur Ernährungsweise. Wechselt täglich unter den besten fünf. */
export const tipsFor = (key: 'protein' | 'fiber', diet: Diet = 'omnivore', n = 2, seed = 0) => {
  const best = FOOD_TIPS.filter((t) => t.diets.includes(diet) && t[key] >= (key === 'protein' ? 10 : 4))
    .sort((a, b) => b[key] - a[key])
    .slice(0, 5);
  return Array.from({ length: Math.min(n, best.length) }, (_, i) => best[(seed + i) % best.length]);
};
