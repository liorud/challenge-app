import { packageFrom, pieceFromServing } from './portions';
import type { FoodItem, FoodUnit, Nutrients } from './types';

// Nährwertdaten: Open Food Facts (offene Datenbank, ODbL). Es wird nur der Barcode
// bzw. der Suchbegriff übertragen.
const FIELDS =
  'code,product_name,product_name_de,generic_name,brands,nutriments,serving_quantity,serving_size,quantity,product_quantity,product_quantity_unit,image_front_small_url,categories_tags';

type OffNutriments = Record<string, number | string | undefined>;

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_de?: string;
  generic_name?: string;
  brands?: string | string[];
  nutriments?: OffNutriments;
  serving_quantity?: number | string;
  serving_size?: string;
  quantity?: string;
  product_quantity?: number | string;
  product_quantity_unit?: string;
  image_front_small_url?: string;
  categories_tags?: string[];
}

// Freier Zucker: Ganzes Obst, Gemüse und Milchprodukte ohne Zusatz haben nur eigenen Zucker.
// Gesüßtes, Säfte und alles mit Geschmack zählen mit. Bei Milchprodukten zusätzlich höchstens
// 6 g Zucker pro 100 g, mehr ist fast immer zugesetzt (Milch selbst hat etwa 4,8 g).
const NATURAL_CAT = /^en:(fresh-fruits|fruits|dried-fruits|fresh-vegetables|vegetables|frozen-vegetables|canned-vegetables|legumes|nuts|eggs|cheeses|milks|yogurts|plain-yogurts|natural-yogurts|skyrs|quarks|fresh-cheeses|fermented-milk-products|dairies)$/;
const DAIRY_CAT = /^en:(cheeses|milks|yogurts|plain-yogurts|natural-yogurts|skyrs|quarks|fresh-cheeses|fermented-milk-products|dairies)$/;
const FREE_CAT = /(juice|nectar|smoothie|soda|syrup|jam|compote|dessert|sweet|flavou?red|chocolate|candies|confectioner|biscuit|cake|cereal|fruit-yogurt|fruit-skyr|ice-cream|sugar|drink|sauce|spread)/;

function naturalSugar(tags: string[] | undefined, sugarPer100: number | undefined) {
  if (!tags?.length) return false;
  if (!tags.some((t) => NATURAL_CAT.test(t))) return false;
  if (tags.some((t) => FREE_CAT.test(t.replace('unsweetened', '')))) return false;
  if (tags.some((t) => DAIRY_CAT.test(t)) && (sugarPer100 ?? 0) > 6) return false;
  return true;
}

const num = (v: unknown) => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const mg = (g: number | undefined) => (g === undefined ? undefined : Math.round(g * 1000));

function toNutrients(n: OffNutriments = {}): Nutrients | null {
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === undefined) {
    const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g']);
    if (kj !== undefined) kcal = kj / 4.184;
  }
  if (kcal === undefined) return null;
  return {
    kcal: Math.round(kcal),
    protein: r1(num(n['proteins_100g']) ?? 0),
    carbs: r1(num(n['carbohydrates_100g']) ?? 0),
    fat: r1(num(n['fat_100g']) ?? 0),
    sugar: num(n['sugars_100g']),
    fiber: num(n['fiber_100g']),
    salt: num(n['salt_100g']),
    satFat: num(n['saturated-fat_100g']),
    // Open Food Facts speichert Kalium in g, die App rechnet in mg
    potassium: mg(num(n['potassium_100g']))
  };
}

const cleanBrand = (raw?: string | string[]) => {
  const first = Array.isArray(raw) ? raw[0] : raw?.split(',')[0];
  const b = first?.replace(/^[a-z]{2}:/, '').trim();
  if (!b) return undefined;
  // Such-Index liefert teils Tags wie "gut-und-gunstig" statt des Markennamens
  return /^[a-z0-9-]+$/.test(b) ? b.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : b;
};

/** Getränk, wenn Packung oder Portion in ml, cl oder l angegeben ist (z. B. "330 ml", "1,5 L") */
const LIQUID = /\d\s*(ml|cl|l)\b/i;

function unitOf(p: OffProduct): FoodUnit {
  if (p.product_quantity_unit) return p.product_quantity_unit.toLowerCase() === 'ml' ? 'ml' : 'g';
  return LIQUID.test(p.quantity ?? '') || LIQUID.test(p.serving_size ?? '') ? 'ml' : 'g';
}

function toItem(p: OffProduct): FoodItem | null {
  const per100 = toNutrients(p.nutriments);
  const name = (p.product_name_de || p.product_name || p.generic_name || '').trim();
  if (!per100 || !name) return null;
  const serving = num(p.serving_quantity);
  const servingG = serving && serving > 0 && serving < 2000 ? serving : undefined;
  const piece = pieceFromServing(p.serving_size, servingG);
  const pkg = num(p.product_quantity);
  return {
    id: `off-${p.code}`,
    name,
    brand: cleanBrand(p.brands),
    barcode: p.code,
    imageUrl: p.image_front_small_url,
    per100,
    servingG,
    portions: piece ? [piece] : undefined,
    packageG: packageFrom(p.quantity, Number.isNaN(pkg) ? undefined : pkg),
    naturalSugar: naturalSugar(p.categories_tags, per100.sugar) || undefined,
    unit: unitOf(p),
    source: 'off',
    uses: 0,
    lastUsed: new Date().toISOString()
  };
}

export class OffError extends Error {
  constructor(
    message: string,
    public kind: 'not-found' | 'no-nutrients' | 'network',
    /** Produktname, falls bekannt, aber ohne Nährwerte */
    public productName?: string
  ) {
    super(message);
  }
}

/** UPC-A (12 Stellen) ist derselbe Code wie EAN-13 mit führender Null */
const barcodeVariants = (code: string) => {
  const list = [code];
  if (code.length === 12) list.push(`0${code}`);
  if (code.length === 13 && code.startsWith('0')) list.push(code.slice(1));
  return list;
};

async function fetchOne(code: string, signal?: AbortSignal): Promise<OffProduct | null> {
  // Nach 9 Sekunden abbrechen, statt endlos zu laden
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  signal?.addEventListener('abort', () => ctrl.abort());
  let res: Response;
  try {
    res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, {
      signal: ctrl.signal
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new OffError('Keine Verbindung oder die Datenbank antwortet nicht. Versuch es gleich nochmal.', 'network');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new OffError('Die Produktdatenbank antwortet gerade nicht. Versuch es gleich nochmal.', 'network');
  const data = (await res.json()) as { status?: number; product?: OffProduct };
  return data.product && data.status !== 0 ? { ...data.product, code: data.product.code ?? code } : null;
}

export async function fetchProduct(barcode: string, signal?: AbortSignal): Promise<FoodItem> {
  let product: OffProduct | null = null;
  for (const code of barcodeVariants(barcode)) {
    product = await fetchOne(code, signal);
    if (product) break;
  }
  if (!product) throw new OffError('Dieses Produkt kennt die Datenbank noch nicht.', 'not-found');
  const item = toItem({ ...product, code: barcode });
  if (!item) {
    const name = (product.product_name_de || product.product_name || '').trim() || undefined;
    throw new OffError(`${name ?? 'Das Produkt'} ist bekannt, aber ohne Nährwerte.`, 'no-nutrients', name);
  }
  return item;
}

export async function searchProducts(query: string, signal?: AbortSignal): Promise<FoodItem[]> {
  const q = encodeURIComponent(query.trim());
  try {
    const res = await fetch(
      `https://search.openfoodfacts.org/search?q=${q}&page_size=25&langs=de&fields=${FIELDS}`,
      { signal }
    );
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { hits?: OffProduct[] };
    return (data.hits ?? []).map(toItem).filter((x): x is FoodItem => x !== null);
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    // Fallback auf die klassische Such-API
    const res = await fetch(
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=25&fields=${FIELDS}`,
      { signal }
    ).catch(() => {
      throw new OffError('Keine Verbindung. Prüf dein Internet und versuch es erneut.', 'network');
    });
    const data = (await res.json()) as { products?: OffProduct[] };
    return (data.products ?? []).map(toItem).filter((x): x is FoodItem => x !== null);
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Nährwerte für eine Menge. Ballaststoffe, Zucker usw. nur, wenn das Produkt sie angibt. */
export const scaleNutrients = (per100: Nutrients, grams: number) => {
  const f = grams / 100;
  const opt = (v: number | undefined, round: (n: number) => number) => (v === undefined ? undefined : round(v * f));
  return {
    kcal: Math.round(per100.kcal * f),
    protein: r1(per100.protein * f),
    carbs: r1(per100.carbs * f),
    fat: r1(per100.fat * f),
    fiber: opt(per100.fiber, r1),
    sugar: opt(per100.sugar, r1),
    satFat: opt(per100.satFat, r1),
    salt: opt(per100.salt, r2),
    potassium: opt(per100.potassium, Math.round)
  };
};
