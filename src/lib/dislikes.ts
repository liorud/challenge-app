/*
 * Was die Person nicht mag oder nicht verträgt, aus den Notizen des Coachs („Merk dir …“).
 * Damit schlägt die App kein Essen vor, das jemand ohnehin nicht essen würde.
 */

const MILK = ['milch', 'quark', 'joghurt', 'käse', 'skyr', 'sahne', 'butter', 'mozzarella', 'feta', 'kefir', 'latte', 'kakao'];
const NUTS = ['nuss', 'nüsse', 'mandel', 'cashew', 'pistazie', 'nutella'];
const GLUTEN = ['brot', 'brötchen', 'toast', 'nudel', 'pasta', 'spaghetti', 'weizen', 'dinkel', 'couscous', 'bulgur', 'pizza', 'wrap', 'baguette'];

/** Oberbegriffe und was dazugehört */
const GROUPS: Record<string, string[]> = {
  fisch: ['fisch', 'lachs', 'forelle', 'kabeljau', 'hering', 'makrele', 'sardine', 'garnele', 'shrimp', 'meeresfrücht'],
  meeresfrüchte: ['garnele', 'shrimp', 'meeresfrücht', 'muschel'],
  fleisch: ['fleisch', 'hähnchen', 'huhn', 'pute', 'rind', 'schwein', 'hack', 'schinken', 'wurst', 'salami', 'speck', 'döner', 'bolognese', 'frikadelle', 'burger', 'schnitzel'],
  schwein: ['schwein', 'schinken', 'speck', 'salami'],
  schweinefleisch: ['schwein', 'schinken', 'speck', 'salami'],
  milch: MILK,
  milchprodukte: MILK,
  laktose: MILK,
  nuss: NUTS,
  nüsse: NUTS,
  erdnuss: ['erdnuss'],
  erdnüsse: ['erdnuss'],
  gluten: GLUTEN,
  weizen: GLUTEN,
  ei: ['\\bei\\b', '\\beier', 'rührei', 'spiegelei', 'omelett'],
  eier: ['\\bei\\b', '\\beier', 'rührei', 'spiegelei', 'omelett']
};

const WORD = '([a-zäöüß]+)';
const PATTERNS = [
  new RegExp(`\\b(?:mag|esse|trinke|will|vertrage)\\s+(?:auch\\s+)?(?:kein|keine|keinen|keiner)\\s+${WORD}`, 'g'),
  new RegExp(`\\bvertrage\\s+${WORD}\\s+nicht`, 'g'),
  new RegExp(`\\b(?:mag|esse)\\s+${WORD}\\s+(?:nicht|gar nicht|überhaupt nicht)\\b`, 'g'),
  new RegExp(`\\ballergisch\\s+(?:gegen|auf)\\s+${WORD}`, 'g'),
  new RegExp(`\\bhasse\\s+${WORD}`, 'g'),
  new RegExp(`${WORD}(?:allergie|intoleranz|unverträglichkeit)`, 'g')
];

/** Einfache Grundform: Pilze → pilz, Tomaten → tomat */
const stem = (w: string) => (w.length > 4 ? w.replace(/(en|n|e|s)$/, '') : w);

/** Liefert eine Prüfung: true, wenn ein Text etwas enthält, das die Person meidet */
export function avoidFilter(notes: string[] | undefined): (text: string) => boolean {
  const terms = new Set<string>();
  for (const note of notes ?? []) {
    const t = note.toLowerCase();
    for (const re of PATTERNS) {
      for (const m of t.matchAll(re)) {
        const w = m[1];
        for (const term of GROUPS[w] ?? GROUPS[stem(w)] ?? [stem(w)]) if (term.length >= 3 || term.includes('\\b')) terms.add(term);
      }
    }
  }
  if (!terms.size) return () => false;
  const re = new RegExp([...terms].join('|'), 'i');
  return (text) => re.test(text);
}
