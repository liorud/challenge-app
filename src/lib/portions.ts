import { fmt1 } from './format';
import type { FoodEntry, FoodItem, Portion } from './types';

/**
 * Zählen statt wiegen: „3 Reiswaffeln“ statt „23 g“.
 * Ein Lebensmittel lässt sich in Stück zählen, wenn seine erste Portion mit „1 “ beginnt,
 * z. B. „1 Stück, 55 g“ oder „1 Scheibe, 45 g“.
 */

export interface Piece {
  /** Einzahl ohne Zahl: „Stück“, „Scheibe“, „Waffel“ */
  label: string;
  g: number;
}

export function pieceOf(item: Pick<FoodItem, 'portions'>): Piece | undefined {
  const first = item.portions?.[0];
  if (!first || !first.label.startsWith('1 ') || !(first.g > 0)) return undefined;
  return { label: first.label.slice(2).replace(/\s*\(.*\)\s*$/, '').trim() || 'Stück', g: first.g };
}

const PLURAL: Record<string, string> = {
  Stück: 'Stück',
  Scheibe: 'Scheiben',
  Portion: 'Portionen',
  Glas: 'Gläser',
  Tasse: 'Tassen',
  Dose: 'Dosen',
  Flasche: 'Flaschen',
  Packung: 'Packungen',
  Schale: 'Schalen',
  Schüssel: 'Schüsseln',
  Tafel: 'Tafeln',
  Kugel: 'Kugeln',
  Waffel: 'Waffeln',
  Keks: 'Kekse',
  Filet: 'Filets',
  Ei: 'Eier',
  Riegel: 'Riegel',
  Becher: 'Becher',
  Teller: 'Teller',
  Handvoll: 'Handvoll',
  EL: 'EL',
  TL: 'TL'
};

/** Mehrzahl für Mengen ungleich 1 */
export function plural(label: string, n: number) {
  if (n === 1) return label;
  if (PLURAL[label]) return PLURAL[label];
  if (/(e)$/.test(label)) return `${label}n`;
  return label;
}

const fmtCount = (n: number) => (n === 0.5 ? '½' : fmt1(n));

/** „3 Stück“, „½ Scheibe“, „2 Gläser“ */
export const piecesText = (p: { n: number; label: string }) => `${fmtCount(p.n)} ${plural(p.label, p.n <= 1 ? 1 : p.n)}`;

/** Für die Liste: „3 Stück (23 g)“ oder „250 ml“ */
export function amountText(e: Pick<FoodEntry, 'grams' | 'unit' | 'pieces'>) {
  const grams = e.grams ? `${fmt1(e.grams)} ${e.unit ?? 'g'}` : null;
  if (e.pieces) return grams ? `${piecesText(e.pieces)} (${grams})` : piecesText(e.pieces);
  return grams;
}

/** Stückgewicht als erste Portion speichern, ältere Angabe für dasselbe Stück ersetzen */
export function withPiece(portions: Portion[] | undefined, piece: Piece): Portion[] {
  const label = `1 ${piece.label}`;
  return [{ label, g: Math.round(piece.g * 10) / 10 }, ...(portions ?? []).filter((p) => p.label !== label)];
}

// Open Food Facts --------------------------------------------------------------

const EN: Record<string, string> = {
  piece: 'Stück',
  pieces: 'Stück',
  pc: 'Stück',
  pcs: 'Stück',
  slice: 'Scheibe',
  slices: 'Scheibe',
  bar: 'Riegel',
  bars: 'Riegel',
  cookie: 'Keks',
  cookies: 'Keks',
  biscuit: 'Keks',
  biscuits: 'Keks',
  cake: 'Stück',
  cakes: 'Stück',
  cracker: 'Stück',
  crackers: 'Stück',
  cup: 'Tasse',
  can: 'Dose',
  bottle: 'Flasche',
  glass: 'Glas',
  egg: 'Ei',
  eggs: 'Ei',
  serving: 'Portion',
  portion: 'Portion',
  portions: 'Portion'
};
const UNITS = /^(g|gr|gramm|grams?|kg|mg|ml|cl|dl|l|liter|litre|oz|el|tl|tbsp|tsp)$/i;

/**
 * Stück aus der Portionsangabe der Packung, z. B. „1 Waffel (7,5 g)“, „2 Kekse (25 g)“, „1 piece (20g)“.
 * Bei mehreren Stück je Portion wird durch die Anzahl geteilt.
 */
export function pieceFromServing(size: string | undefined, servingG: number | undefined): Portion | undefined {
  if (!size || !servingG || servingG <= 0) return undefined;
  const m = size.trim().match(/^(\d+(?:[.,]\d+)?|ein|eine|one)\s+([A-Za-zÄÖÜäöüß]+)/i);
  if (!m) return undefined;
  const n = /^(ein|eine|one)$/i.test(m[1]) ? 1 : Number(m[1].replace(',', '.'));
  const word = m[2];
  if (!n || n > 50 || UNITS.test(word)) return undefined;
  let label = EN[word.toLowerCase()];
  // Deutsche Wörter in der Einzahl übernehmen, sonst neutral „Stück“
  if (!label) label = n === 1 && /^[A-ZÄÖÜ][a-zäöüß]+$/.test(word) ? word : 'Stück';
  const g = Math.round((servingG / n) * 10) / 10;
  return g > 0 ? { label: `1 ${label}`, g } : undefined;
}

/** Packungsinhalt aus „100 g“, „1,5 l“, „6 x 25 g“ */
export function packageFrom(quantity: string | undefined, productQuantity?: number): number | undefined {
  if (productQuantity && productQuantity > 0 && productQuantity < 20000) return productQuantity;
  if (!quantity) return undefined;
  const q = quantity.toLowerCase().replace(',', '.');
  const multi = q.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/);
  const single = q.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/);
  const factor = (u: string) => (u === 'kg' || u === 'l' ? 1000 : u === 'cl' ? 10 : 1);
  const v = multi ? Number(multi[1]) * Number(multi[2]) * factor(multi[3]) : single ? Number(single[1]) * factor(single[2]) : NaN;
  return v > 0 && v < 20000 ? Math.round(v) : undefined;
}
