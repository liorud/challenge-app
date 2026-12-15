import type Anthropic from '@anthropic-ai/sdk';
import type { MealType } from '../types';

/*
 * Was der Coach in der App tun darf. Essen trägt er nie selbst ein: die App zeigt
 * seinen Vorschlag, gespeichert wird erst, wenn du auf „Eintragen“ tippst.
 */

export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'essen_eintragen',
    description:
      'Schlägt Einträge für das Ernährungstagebuch vor. Die App zeigt sie als Karte, gespeichert wird erst, wenn die Person auf „Eintragen“ tippt. ' +
      'Ein Eintrag pro Lebensmittel oder Gericht. Alle Nährwerte gelten für die ganze angegebene Menge, nicht pro 100 g.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'Tag im Format YYYY-MM-DD. Weglassen für heute.' },
        entries: {
          type: 'array',
          minItems: 1,
          maxItems: 12,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Kurzer deutscher Name, z. B. „Spaghetti Bolognese“' },
              meal: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
              grams: { type: 'number', description: 'Menge in g (bei Getränken in ml)' },
              unit: { type: 'string', enum: ['g', 'ml'] },
              pieces: { type: 'number', description: 'Anzahl, falls in Stück gezählt (z. B. 2 Scheiben Brot)' },
              piece_label: { type: 'string', description: 'Wort für ein Stück in der Einzahl, z. B. „Scheibe“, „Stück“, „Riegel“' },
              time: { type: 'string', description: 'Uhrzeit HH:MM, nur wenn bekannt. Eine spätere Uhrzeit von heute merkt die Mahlzeit vor.' },
              kcal: { type: 'number' },
              protein: { type: 'number' },
              carbs: { type: 'number' },
              fat: { type: 'number' },
              fiber: { type: 'number' },
              sugar: { type: 'number', description: 'Zucker gesamt in g' },
              natural_sugar: {
                type: 'boolean',
                description: 'true, wenn der Zucker nur aus ganzem Obst, Gemüse oder Milch ohne Zusatz stammt'
              }
            },
            required: ['name', 'meal', 'grams', 'kcal', 'protein', 'carbs', 'fat']
          }
        }
      },
      required: ['entries']
    }
  },
  {
    name: 'tag_ansehen',
    description:
      'Liefert alles, was an einem früheren Tag eingetragen wurde: Essen mit Uhrzeit und Nährwerten, Training, Schlaf, Wasser und Schritte. ' +
      'Heute und die Summen der letzten 7 Tage stehen schon im Stand der App.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD' } },
      required: ['date']
    }
  },
  {
    name: 'merken',
    description:
      'Merkt sich dauerhaft eine Tatsache über die Person für spätere Gespräche: Vorlieben, Abneigungen, Unverträglichkeiten, Tagesablauf, ' +
      'eigene Ziele. Nichts Vorübergehendes und keine Zahlen, die ohnehin in der App stehen. Ein kurzer Satz pro Notiz.',
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: { note: { type: 'string', description: 'Ein kurzer Satz, z. B. „Isst mittags in der Schulmensa.“' } },
      required: ['note']
    }
  }
];

export interface FoodProposal {
  name: string;
  meal: MealType;
  grams: number;
  unit: 'g' | 'ml';
  pieces?: number;
  pieceLabel?: string;
  time?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  naturalSugar?: boolean;
}

export interface FoodInput {
  date?: string;
  entries: FoodProposal[];
}

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const optNum = (v: unknown, max: number) => v === undefined || num(v, max);
const str = (v: unknown, max = 120) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

/*
 * Die Eingaben kommen gestreamt und ungeprüft an. Alles, was nicht genau passt, geht als
 * Fehler an den Coach zurück, statt halb gespeichert zu werden.
 */
export function parseFood(input: unknown): FoodInput | null {
  if (!obj(input) || !Array.isArray(input.entries) || !input.entries.length || input.entries.length > 12) return null;
  if (input.date !== undefined && !(typeof input.date === 'string' && DATE.test(input.date))) return null;
  const entries: FoodProposal[] = [];
  for (const e of input.entries) {
    if (!obj(e) || !str(e.name) || !MEALS.includes(e.meal as string)) return null;
    if (!num(e.grams, 5000) || !num(e.kcal, 6000) || !num(e.protein, 500) || !num(e.carbs, 1000) || !num(e.fat, 500)) return null;
    if (!optNum(e.fiber, 200) || !optNum(e.sugar, 500) || !optNum(e.pieces, 100)) return null;
    if (e.unit !== undefined && e.unit !== 'g' && e.unit !== 'ml') return null;
    if (e.time !== undefined && !(typeof e.time === 'string' && TIME.test(e.time))) return null;
    if (e.piece_label !== undefined && !str(e.piece_label, 30)) return null;
    if (e.natural_sugar !== undefined && typeof e.natural_sugar !== 'boolean') return null;
    entries.push({
      name: (e.name as string).trim(),
      meal: e.meal as MealType,
      grams: e.grams as number,
      unit: (e.unit as 'g' | 'ml' | undefined) ?? 'g',
      pieces: (e.pieces as number | undefined) || undefined,
      pieceLabel: e.piece_label as string | undefined,
      time: e.time as string | undefined,
      kcal: e.kcal as number,
      protein: e.protein as number,
      carbs: e.carbs as number,
      fat: e.fat as number,
      fiber: e.fiber as number | undefined,
      sugar: e.sugar as number | undefined,
      naturalSugar: e.natural_sugar as boolean | undefined
    });
  }
  return { date: input.date as string | undefined, entries };
}

export const parseDate = (input: unknown) => (obj(input) && typeof input.date === 'string' && DATE.test(input.date) ? input.date : null);

export const parseNote = (input: unknown) =>
  obj(input) && str(input.note, 200) ? (input.note as string).trim() : null;

/** Für Fehler-Ergebnisse: die ungültige Eingabe so zurückgeben, wie sie ankam */
export const invalid = (input: unknown) => JSON.stringify({ INVALID_JSON: JSON.stringify(input) });
