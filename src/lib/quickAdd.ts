import { BASIC_ITEMS, BASIC_TERMS, matchScore, norm } from './basics';
import { plural } from './portions';
import type { FoodItem } from './types';

/**
 * Schnelleingabe: „2 Brötchen mit Butter, 1 Kaffee, 200 g Skyr“ wird zu einzelnen Einträgen.
 * Erkennt Mengen als Zahl oder Wort, Einheiten wie g, ml, Scheibe, EL, Glas und
 * sucht zuerst in den eigenen Lebensmitteln, dann in den Grundnahrungsmitteln.
 */

export interface QuickLine {
  /** Was erkannt werden sollte, ohne Menge */
  food: string;
  item?: FoodItem;
  grams: number;
  /** z. B. „2 Stück“ oder „200 g“ */
  amount: string;
  /** Menge stand ausdrücklich da */
  explicit: boolean;
  /** In Stück gezählt, z. B. 3 Waffeln */
  pieces?: { n: number; label: string };
}

const NUMBER_WORDS: Record<string, number> = {
  ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1,
  zwei: 2, drei: 3, vier: 4, funf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
  halb: 0.5, halbe: 0.5, halben: 0.5, halber: 0.5, halbes: 0.5, anderthalb: 1.5, eineinhalb: 1.5, paar: 2
};

/** Gewicht und Volumen: Faktor zu g bzw. ml */
const MASS: Record<string, number> = { g: 1, gr: 1, gramm: 1, kg: 1000, kilo: 1000, ml: 1, cl: 10, l: 1000, liter: 1000 };

/** Portionswörter: Schlüssel im Portionsnamen und Ersatzmenge, falls das Lebensmittel keine solche Portion kennt */
const PORTION_WORDS: Record<string, { key: string; label: string; fallback: number }> = {
  stuck: { key: 'stuck', label: 'Stück', fallback: 0 },
  stk: { key: 'stuck', label: 'Stück', fallback: 0 },
  st: { key: 'stuck', label: 'Stück', fallback: 0 },
  scheibe: { key: 'scheibe', label: 'Scheibe', fallback: 30 },
  scheiben: { key: 'scheibe', label: 'Scheiben', fallback: 30 },
  el: { key: 'el', label: 'EL', fallback: 15 },
  essloffel: { key: 'el', label: 'EL', fallback: 15 },
  tl: { key: 'tl', label: 'TL', fallback: 5 },
  teeloffel: { key: 'tl', label: 'TL', fallback: 5 },
  glas: { key: 'glas', label: 'Glas', fallback: 200 },
  glaser: { key: 'glas', label: 'Gläser', fallback: 200 },
  tasse: { key: 'tasse', label: 'Tasse', fallback: 200 },
  tassen: { key: 'tasse', label: 'Tassen', fallback: 200 },
  becher: { key: 'becher', label: 'Becher', fallback: 150 },
  portion: { key: 'portion', label: 'Portion', fallback: 0 },
  portionen: { key: 'portion', label: 'Portionen', fallback: 0 },
  handvoll: { key: 'handvoll', label: 'Handvoll', fallback: 30 },
  dose: { key: 'dose', label: 'Dose', fallback: 330 },
  dosen: { key: 'dose', label: 'Dosen', fallback: 330 },
  flasche: { key: 'flasche', label: 'Flasche', fallback: 500 },
  flaschen: { key: 'flasche', label: 'Flaschen', fallback: 500 },
  kugel: { key: 'kugel', label: 'Kugel', fallback: 50 },
  kugeln: { key: 'kugel', label: 'Kugeln', fallback: 50 },
  riegel: { key: 'riegel', label: 'Riegel', fallback: 25 },
  teller: { key: 'teller', label: 'Teller', fallback: 350 },
  packung: { key: 'packung', label: 'Packung', fallback: 0 },
  pack: { key: 'packung', label: 'Packung', fallback: 0 },
  schussel: { key: 'schussel', label: 'Schüssel', fallback: 80 },
  schale: { key: 'schale', label: 'Schale', fallback: 150 },
  tafel: { key: 'tafel', label: 'Tafel', fallback: 100 },
  filet: { key: 'filet', label: 'Filet', fallback: 150 },
  messloffel: { key: 'messloffel', label: 'Messlöffel', fallback: 30 }
};

const SIZE: Record<string, number> = {
  klein: 0.75, kleine: 0.75, kleiner: 0.75, kleines: 0.75, kleinen: 0.75,
  gross: 1.35, grosse: 1.35, grosser: 1.35, grosses: 1.35, grossen: 1.35
};

const FILLER = new Set(['x', 'mal', 'ca', 'circa', 'etwa', 'ungefahr', 'so', 'noch', 'etwas', 'bisschen', 'vom', 'von', 'der', 'die', 'das', 'dem', 'den', 'zum', 'zur', 'als', 'auch', 'hatte', 'habe', 'gegessen', 'getrunken', 'aus']);

const fmtQty = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** „2 Stück“ aus „1 Stück“, sonst „2 × 8 Stück“ */
const portionText = (q: number, label: string) =>
  label.startsWith('1 ') ? `${fmtQty(q)} ${plural(label.slice(2), q <= 1 ? 1 : q)}` : q === 1 ? label : `${fmtQty(q)} × ${label}`;

/** Teilt den Text in Teile pro Lebensmittel */
function segments(text: string) {
  return text
    .replace(/½/g, ' 0p5 ')
    .replace(/\b1\/2\b/g, ' 0p5 ')
    // „200g“ → „200 g“, danach Kommazahlen schützen, damit sie nicht als Trenner gelten
    .replace(/(\d)([a-zäöüß])/gi, '$1 $2')
    .replace(/(\d)[,.](\d)/g, '$1p$2')
    .split(/[,;\n+&]|\bsowie\b|\bdazu\b/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface Candidate {
  item: FoodItem;
  terms: string[];
  bonus: number;
}

function candidates(library: FoodItem[]): Candidate[] {
  const own = library.map((item) => ({ item, terms: [norm(item.name)], bonus: 3 }));
  const ownIds = new Set(library.map((l) => l.id));
  const basics = BASIC_ITEMS.filter((b) => !ownIds.has(b.id)).map((item) => ({ item, terms: BASIC_TERMS.get(item.id)!, bonus: 0 }));
  return [...own, ...basics];
}

function bestMatch(food: string, cands: Candidate[]) {
  let best: { item: FoodItem; score: number } | undefined;
  for (const c of cands) {
    const score = Math.max(...c.terms.map((t) => matchScore(food, t))) + c.bonus;
    if (score > (best?.score ?? 0)) best = { item: c.item, score };
  }
  return best && best.score >= 60 ? best : undefined;
}

/** Ein Teil wie „2 scheiben gouda“ oder „skyr 200g“ */
function parsePart(raw: string, cands: Candidate[], side = false): (QuickLine & { score: number }) | null {
  const words = norm(raw)
    .split(' ')
    .filter(Boolean)
    .map((w) => w.replace(/^(\d+)p(\d+)$/, '$1.$2'));
  let qty: number | undefined;
  let mass: number | undefined;
  let portion: (typeof PORTION_WORDS)[string] | undefined;
  let size = 1;
  const rest: string[] = [];
  for (const w of words) {
    const n = /^\d+(\.\d+)?$/.test(w) ? parseFloat(w) : NUMBER_WORDS[w];
    if (n !== undefined) {
      // Menge vorn oder hinten („Skyr 200 g“), „ein paar“ zählt als 2
      if (qty === undefined) qty = n;
      else if (w === 'paar') qty = 2;
    } else if (MASS[w] !== undefined && mass === undefined) mass = MASS[w];
    else if (PORTION_WORDS[w] && !portion) portion = PORTION_WORDS[w];
    else if (SIZE[w]) size = SIZE[w];
    else if (!FILLER.has(w)) rest.push(w);
  }
  const food = rest.join(' ');
  if (!food) return null;
  const match = bestMatch(food, cands);
  const explicit = qty !== undefined || mass !== undefined || portion !== undefined;
  if (!match) return { food, grams: 0, amount: '', explicit, score: 0 };

  const item = match.item;
  const unit = item.unit ?? 'g';
  const q = qty ?? 1;
  const first = item.portions?.[0];
  const serving = item.servingG ?? first?.g ?? 100;
  let grams: number;
  let amount: string;
  let pieces: QuickLine['pieces'];
  const asPieces = (pt: { label: string } | undefined) =>
    pt && pt.label.startsWith('1 ') && size === 1 ? { n: q, label: pt.label.slice(2).replace(/\s*\(.*\)\s*$/, '') } : undefined;
  if (mass !== undefined) {
    grams = q * mass;
    amount = `${fmtQty(grams)} ${unit}`;
  } else if (portion) {
    const found = item.portions?.find((pt) => norm(pt.label).includes(portion!.key));
    const per = found?.g ?? (portion.fallback || serving);
    grams = q * per * size;
    const label = q === 1 && found ? portionText(1, found.label) : `${fmtQty(q)} ${portion.label}`;
    amount = `${label} · ${fmtQty(Math.round(grams))} ${unit}`;
    pieces = asPieces(found);
  } else {
    // Nach „mit“ ist es eine Beilage: Milch im Kaffee ist ein Schuss, kein Glas
    const pick = (side && item.portions?.find((pt) => /schuss/i.test(pt.label))) || first;
    grams = q * (pick?.g ?? serving) * size;
    amount = `${portionText(q, pick?.label ?? '1 Portion')} · ${fmtQty(Math.round(grams))} ${unit}`;
    pieces = asPieces(pick);
  }
  return { food, item, grams: Math.round(grams * 10) / 10, amount, explicit, pieces, score: match.score };
}

const strip = ({ score: _score, ...line }: QuickLine & { score: number }): QuickLine => line;

/** Ganzer Text. Gibt nur etwas zurück, wenn mindestens ein Lebensmittel erkannt wurde. */
export function parseQuick(text: string, library: FoodItem[]): QuickLine[] {
  const cands = candidates(library);
  const lines: QuickLine[] = [];
  for (const seg of segments(text)) {
    // Erst als Ganzes versuchen („Nudeln mit Tomatensoße“), sonst an „mit“ und „und“ trennen
    const whole = parsePart(seg, cands);
    const parts = seg.split(/\bmit\b|\bund\b/i).map((s) => s.trim()).filter(Boolean);
    if (parts.length > 1 && !(whole && whole.score >= 95)) {
      for (const [i, part] of parts.entries()) {
        const line = parsePart(part, cands, i > 0);
        if (line) lines.push(strip(line));
      }
    } else if (whole) {
      lines.push(strip(whole));
    }
  }
  return lines.some((l) => l.item) ? lines : [];
}
