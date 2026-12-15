import { mealForNow } from '../../features/nutrition/meals';
import { norm } from '../basics';
import { addDays, todayKey } from '../date';
import { scaleNutrients } from '../openfoodfacts';
import { parseQuick, type QuickLine } from '../quickAdd';
import type { DayKey, FoodItem, FoodUnit, MealType } from '../types';
import { jsonChat, type Msg } from './engine';

/*
 * Essen aus einer Nachricht erkennen. Die kleine KI zerlegt nur den Satz in Lebensmittel
 * und Mengen. Die Nährwerte kommen aus den eigenen Lebensmitteln und den eingebauten
 * Grundnahrungsmitteln. Nur was dort fehlt, schätzt die KI, und die Karte sagt das dazu.
 */

export interface ProposedFood {
  name: string;
  grams: number;
  unit: FoodUnit;
  pieces?: { n: number; label: string };
  /** Aus der App, mit verlässlichen Werten */
  item?: FoodItem;
  /** Von der KI geschätzt */
  estimated?: boolean;
  naturalSugar?: boolean;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  satFat?: number;
  salt?: number;
  potassium?: number;
}

export interface FoodProposal {
  date: DayKey;
  meal: MealType;
  time?: string;
  entries: ProposedFood[];
  /** Erkannt, aber ohne Werte */
  unknown: string[];
}

// --- Ist das eine Essensmeldung? ---

const QUESTION =
  /^(was|wie|wann|warum|wieso|weshalb|welche[rsnm]?|wo|wer|soll|sollte|kann|k[oö]nnte|darf|ist|sind|gib|zeig|sag|erkl[aä]r|hilf|mach|schlag|empfiehl|plan|bin|habe? ich|lohnt|meinst|findest|glaubst|reicht)\b/i;
const EAT = /(^|[\s,])(hatte|gegessen|getrunken|esse|ess|aß|trinke|frühstücke|gefrühstückt|gab es|gab'?s|gesnackt|snacke|verdrückt|gönne|gönnte)(?=$|[\s,.!?])/i;
const MEAL_WORDS = /\b(zum frühstück|zu mittag|mittags|zum mittagessen|zum abendessen|abends|als snack|zwischendurch)\b/i;

/** Nachrichten wie „hatte 2 Brötchen“, „mittags Döner“ oder „2 Reiswaffeln, 1 Apfel“ */
export function looksLikeFood(text: string, library: FoodItem[]) {
  const t = text.trim();
  if (!t || QUESTION.test(t)) return false;
  if (EAT.test(t) || MEAL_WORDS.test(t)) return true;
  if (t.includes('?')) return false;
  return t.split(/\s+/).length <= 10 && parseQuick(cleanText(t), library).some((l) => l.item);
}

// --- Wann? ---

function mealOf(text: string): MealType {
  const t = text.toLowerCase();
  if (/frühstück|morgens|\bfrüh\b/.test(t)) return 'breakfast';
  if (/mittag/.test(t)) return 'lunch';
  if (/abend/.test(t)) return 'dinner';
  if (/snack|zwischendurch|nachmittag/.test(t)) return 'snack';
  return mealForNow();
}

function dateOf(text: string): DayKey {
  const t = text.toLowerCase();
  if (/\bvorgestern\b/.test(t)) return addDays(todayKey(), -2);
  if (/\bgestern\b/.test(t)) return addDays(todayKey(), -1);
  if (/\bmorgen\b/.test(t)) return addDays(todayKey(), 1);
  return todayKey();
}

const pad = (n: number) => String(n).padStart(2, '0');

function timeOf(text: string): string | undefined {
  const t = text.toLowerCase();
  const half = t.match(/\bum halb (\d{1,2})\b/);
  if (half) {
    const h = (Number(half[1]) + 23) % 24;
    return `${pad(h)}:30`;
  }
  const m = t.match(/\bum (\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?\b/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? `${pad(h)}:${pad(min)}` : undefined;
}

/** Zeit- und Mahlzeitwörter raus, damit die Schnelleingabe nur das Essen sieht */
const cleanText = (text: string) =>
  text
    .replace(/\b(zum|zu|als|zur|beim|am)?\s*(frühstück|mittagessen|abendessen|mittag|abend|snack)\b/gi, ' ')
    .replace(/\b(heute|gestern|vorgestern|morgen|morgens|mittags|abends|nachmittags|zwischendurch|früh)\b/gi, ' ')
    .replace(/\bum (halb )?\d{1,2}([:.]\d{2})?\s*(uhr)?\b/gi, ' ')
    .replace(/\b(ich|hab|habe|hatte|gegessen|getrunken|esse|trinke|gab es|gab's|gabs|in der mensa|in der schule|in der kantine)\b/gi, ' ')
    .replace(/[.!]/g, ',')
    .replace(/\s+/g, ' ')
    .trim();

// --- Werte aus der App ---

function fromLine(l: QuickLine): ProposedFood | null {
  if (!l.item || l.grams <= 0) return null;
  return {
    name: l.item.name,
    grams: l.grams,
    unit: l.item.unit ?? 'g',
    pieces: l.pieces,
    item: l.item,
    naturalSugar: l.item.naturalSugar || undefined,
    ...scaleNutrients(l.item.per100, l.grams)
  };
}

// --- KI: Satz zerlegen ---

const UNITS = ['g', 'ml', 'stueck', 'scheibe', 'portion', 'glas', 'tasse', 'becher', 'teller', 'el', 'tl', 'dose', 'flasche', 'riegel', 'schuessel', 'kugel', 'handvoll', 'packung'] as const;
type Unit = (typeof UNITS)[number];

/** So versteht die Schnelleingabe die Einheit */
const UNIT_WORD: Record<Unit, string> = {
  g: 'g', ml: 'ml', stueck: 'Stück', scheibe: 'Scheiben', portion: 'Portion', glas: 'Glas', tasse: 'Tasse', becher: 'Becher',
  teller: 'Teller', el: 'EL', tl: 'TL', dose: 'Dose', flasche: 'Flasche', riegel: 'Riegel', schuessel: 'Schüssel', kugel: 'Kugeln',
  handvoll: 'Handvoll', packung: 'Packung'
};

interface Extracted {
  essen: { name: string; menge: number; einheit: Unit }[];
}

const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    essen: {
      type: 'array',
      maxItems: 10,
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, menge: { type: 'number' }, einheit: { type: 'string', enum: UNITS } },
        required: ['name', 'menge', 'einheit']
      }
    }
  },
  required: ['essen']
};

const EXTRACT_PROMPT: Msg[] = [
  {
    role: 'system',
    content:
      'Du bekommst eine Nachricht über Essen und Trinken. Liste jedes Lebensmittel und jedes Getränk einzeln auf, mit Menge und Einheit, so wie es in der Nachricht steht. ' +
      'Steht keine Menge da, nimm menge 1 und einheit portion. Erfinde nichts dazu. Antworte nur mit JSON im Format {"essen":[{"name":…,"menge":…,"einheit":…}]}.'
  },
  { role: 'user', content: 'Zum Frühstück 2 Brötchen mit Butter und ein Glas Orangensaft' },
  {
    role: 'assistant',
    content: '{"essen":[{"name":"Brötchen","menge":2,"einheit":"stueck"},{"name":"Butter","menge":1,"einheit":"portion"},{"name":"Orangensaft","menge":1,"einheit":"glas"}]}'
  },
  { role: 'user', content: 'hatte mittags 300g spaghetti bolognese in der mensa' },
  { role: 'assistant', content: '{"essen":[{"name":"Spaghetti Bolognese","menge":300,"einheit":"g"}]}' }
];

/** Steht das Lebensmittel wirklich in der Nachricht? Schützt vor erfundenen Einträgen. */
function mentioned(name: string, text: string) {
  const msg = ` ${norm(text)} `;
  return norm(name)
    .split(' ')
    .filter((w) => w.length >= 3)
    .some((w) => msg.includes(w.slice(0, Math.max(3, w.length - 2))));
}

// --- KI: Werte schätzen, wenn die App das Lebensmittel nicht kennt ---

interface Estimate {
  gramm: number;
  kcal: number;
  protein: number;
  kohlenhydrate: number;
  fett: number;
}

const ESTIMATE_SCHEMA = {
  type: 'object',
  properties: {
    gramm: { type: 'number' },
    kcal: { type: 'number' },
    protein: { type: 'number' },
    kohlenhydrate: { type: 'number' },
    fett: { type: 'number' }
  },
  required: ['gramm', 'kcal', 'protein', 'kohlenhydrate', 'fett']
};

const ESTIMATE_PROMPT: Msg[] = [
  {
    role: 'system',
    content:
      'Du schätzt Nährwerte für eine Menge eines Lebensmittels mit typischen Durchschnittswerten aus Deutschland. ' +
      'Antworte nur mit JSON: gramm (die ganze Menge in g oder ml), kcal, protein, kohlenhydrate und fett in g, alles für die ganze Menge.'
  },
  { role: 'user', content: '1 Teller Linsensuppe' },
  { role: 'assistant', content: '{"gramm":350,"kcal":280,"protein":16,"kohlenhydrate":38,"fett":6}' }
];

const MASS: Partial<Record<Unit, number>> = { g: 1, ml: 1 };
const LIQUID = new Set<Unit>(['ml', 'glas', 'tasse', 'flasche']);
const r1 = (n: number) => Math.round(n * 10) / 10;

async function estimate(name: string, menge: number, unit: Unit): Promise<ProposedFood | null> {
  const amount = `${menge} ${UNIT_WORD[unit]} ${name}`;
  const e = await jsonChat<Estimate>([...ESTIMATE_PROMPT, { role: 'user', content: amount }], ESTIMATE_SCHEMA, 80);
  if (!e) return null;
  const nums = [e.gramm, e.kcal, e.protein, e.kohlenhydrate, e.fett];
  if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n) || n < 0)) return null;
  // Bei g und ml zählt die Menge aus der Nachricht, nicht die der KI
  const grams = MASS[unit] ? menge * MASS[unit]! : e.gramm;
  if (grams < 1 || grams > 2500) return null;
  const f = MASS[unit] && e.gramm > 0 ? grams / e.gramm : 1;
  let kcal = e.kcal * f;
  const protein = e.protein * f;
  const carbs = e.kohlenhydrate * f;
  const fat = e.fett * f;
  // Passen Kalorien und Nährstoffe nicht zusammen, gelten die Nährstoffe
  const fromMacros = protein * 4 + carbs * 4 + fat * 9;
  if (fromMacros > 0 && Math.abs(kcal - fromMacros) > Math.max(kcal, fromMacros) * 0.35) kcal = fromMacros;
  const per100 = (kcal / grams) * 100;
  if (per100 > 900) return null;
  return {
    name: name.charAt(0).toUpperCase() + name.slice(1),
    grams: Math.round(grams),
    unit: LIQUID.has(unit) ? 'ml' : 'g',
    estimated: true,
    kcal: Math.round(kcal),
    protein: r1(protein),
    carbs: r1(carbs),
    fat: r1(fat)
  };
}

/**
 * Erkennt Essen in einer Nachricht. Mit KI versteht es auch ganze Sätze,
 * ohne KI nur Listen wie in der Schnelleingabe.
 */
export async function recognizeFood(text: string, library: FoodItem[], withAi: boolean): Promise<FoodProposal | null> {
  const base = { date: dateOf(text), meal: mealOf(text), time: timeOf(text) };
  const entries: ProposedFood[] = [];
  const unknown: string[] = [];

  const extracted = withAi ? await jsonChat<Extracted>([...EXTRACT_PROMPT, { role: 'user', content: text }], EXTRACT_SCHEMA, 260) : null;
  const items = (extracted?.essen ?? []).filter(
    (x) => x && typeof x.name === 'string' && x.name.trim() && UNITS.includes(x.einheit) && x.menge > 0 && x.menge < 5000 && mentioned(x.name, text)
  );

  if (items.length) {
    for (const x of items) {
      const query = x.einheit === 'portion' && x.menge === 1 ? x.name : `${x.menge} ${UNIT_WORD[x.einheit]} ${x.name}`;
      const line = parseQuick(query, library).find((l) => l.item);
      const known = line && fromLine(line);
      if (known) {
        entries.push(known);
        continue;
      }
      const guess = await estimate(x.name.trim(), x.menge, x.einheit);
      if (guess) entries.push(guess);
      else unknown.push(x.name.trim());
    }
  } else {
    // Ohne KI oder wenn sie nichts fand: wie die Schnelleingabe
    for (const l of parseQuick(cleanText(text), library)) {
      const known = fromLine(l);
      if (known) entries.push(known);
      else if (l.food) unknown.push(l.food);
    }
  }
  if (!entries.length) return null;
  return { ...base, entries, unknown };
}
