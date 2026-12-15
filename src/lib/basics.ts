import type { FoodItem, FoodUnit, Portion } from './types';

/**
 * Grundnahrungsmittel ohne Barcode: Brötchen vom Bäcker, Obst, Gemüse, typische Gerichte.
 * Durchschnittswerte pro 100 g bzw. 100 ml, gerundet. Kohlenhydrate wie auf EU-Packungen
 * ohne Ballaststoffe. Funktioniert offline.
 *
 * Reihenfolge: kcal, Protein, Kohlenhydrate, Fett, Ballaststoffe, Zucker, gesättigte Fette, Salz (g), Kalium (mg)
 */
type N = [number, number, number, number, number, number, number, number, number];

interface Basic {
  id: string;
  name: string;
  n: N;
  /** Erste Portion ist die übliche */
  portions: Portion[];
  /** Weitere Wörter, unter denen man es findet (Einzahl reicht) */
  aliases?: string[];
  unit?: FoodUnit;
}

const p = (label: string, g: number): Portion => ({ label, g });
const stk = (g: number) => p('1 Stück', g);

const BASICS: Basic[] = [
  // Backwaren
  { id: 'broetchen', name: 'Brötchen', n: [270, 9, 53, 1.8, 3, 2.5, 0.4, 1.3, 130], portions: [stk(55)], aliases: ['semmel', 'schrippe', 'weck', 'weckle', 'wecken', 'rundstück', 'weizenbrötchen', 'kaiserbrötchen'] },
  { id: 'vollkornbroetchen', name: 'Vollkornbrötchen', n: [240, 9.5, 42, 3, 7, 2, 0.5, 1.2, 250], portions: [stk(70)], aliases: ['körnerbrötchen', 'dinkelbrötchen', 'mehrkornbrötchen'] },
  { id: 'brezel', name: 'Laugenbrezel', n: [270, 8.5, 55, 1.5, 2.5, 1, 0.3, 2.5, 110], portions: [stk(80)], aliases: ['brezel', 'breze', 'brezn', 'laugenbrötchen', 'laugenstange'] },
  { id: 'croissant', name: 'Croissant', n: [410, 8, 45, 21, 2.5, 9, 12, 1, 120], portions: [stk(60)], aliases: ['hörnchen'] },
  { id: 'toast', name: 'Toastbrot', n: [260, 8, 48, 3.5, 3, 5, 0.5, 1.2, 120], portions: [p('1 Scheibe', 25)], aliases: ['toast', 'weißbrot', 'sandwich'] },
  { id: 'vollkorntoast', name: 'Vollkorntoast', n: [245, 9, 41, 4, 6.5, 4, 0.6, 1.1, 230], portions: [p('1 Scheibe', 28)] },
  { id: 'vollkornbrot', name: 'Vollkornbrot', n: [220, 7, 39, 1.5, 8, 3, 0.3, 1.1, 270], portions: [p('1 Scheibe', 50)], aliases: ['roggenvollkornbrot', 'pumpernickel', 'körnerbrot'] },
  { id: 'brot', name: 'Mischbrot', n: [220, 6.5, 43, 1.2, 6, 2.5, 0.2, 1.3, 190], portions: [p('1 Scheibe', 45)], aliases: ['brot', 'graubrot', 'bauernbrot', 'roggenbrot', 'brotscheibe'] },
  { id: 'knaeckebrot', name: 'Knäckebrot', n: [340, 10, 63, 1.7, 15, 2, 0.3, 1.2, 400], portions: [p('1 Scheibe', 10)] },
  { id: 'baguette', name: 'Baguette', n: [260, 8.5, 52, 1.5, 2.5, 2.5, 0.3, 1.5, 120], portions: [p('1 Stück (Viertel)', 65), p('1 Scheibe', 25)], aliases: ['ciabatta', 'fladenbrot'] },
  { id: 'bagel', name: 'Bagel', n: [260, 10, 50, 1.7, 2.5, 6, 0.4, 1.2, 160], portions: [stk(85)] },
  { id: 'wrap', name: 'Wrap (Tortilla)', n: [300, 8, 50, 7.5, 3, 2.5, 3, 1.4, 130], portions: [stk(60)], aliases: ['wrap', 'tortilla', 'fladen'] },

  // Frühstück und Aufstrich
  { id: 'haferflocken', name: 'Haferflocken', n: [370, 13.5, 59, 7, 10, 1, 1.3, 0, 360], portions: [p('1 Portion', 50), p('1 EL', 10)], aliases: ['hafer', 'oats', 'porridge', 'haferbrei', 'overnight oats'] },
  { id: 'muesli', name: 'Müsli', n: [360, 10, 60, 7, 8, 15, 1.5, 0.1, 400], portions: [p('1 Portion', 50)], aliases: ['müsli', 'muesli', 'früchtemüsli'] },
  { id: 'granola', name: 'Knuspermüsli', n: [450, 9, 62, 17, 6.5, 22, 4, 0.3, 350], portions: [p('1 Portion', 50)], aliases: ['granola', 'crunchy', 'schokomüsli'] },
  { id: 'cornflakes', name: 'Cornflakes', n: [375, 7.5, 84, 0.9, 3, 8, 0.2, 1.3, 100], portions: [p('1 Portion', 30)], aliases: ['flakes', 'cerealien', 'frühstücksflocken'] },
  { id: 'butter', name: 'Butter', n: [740, 0.7, 0.6, 82, 0, 0.6, 52, 0, 24], portions: [p('1 Portion', 10), p('1 TL', 5)] },
  { id: 'margarine', name: 'Margarine', n: [720, 0.2, 0.5, 80, 0, 0.5, 25, 0.3, 10], portions: [p('1 Portion', 10), p('1 TL', 5)] },
  { id: 'marmelade', name: 'Marmelade', n: [250, 0.4, 60, 0.1, 1, 58, 0, 0, 80], portions: [p('1 Portion', 20), p('1 TL', 8)], aliases: ['konfitüre', 'gelee', 'fruchtaufstrich'] },
  { id: 'honig', name: 'Honig', n: [305, 0.4, 80, 0, 0, 80, 0, 0, 50], portions: [p('1 TL', 8), p('1 EL', 20)] },
  { id: 'nougatcreme', name: 'Nuss-Nougat-Creme', n: [540, 6, 57, 31, 3.5, 56, 10, 0.1, 400], portions: [p('1 Portion', 15)], aliases: ['nougatcreme', 'schokocreme', 'schokoaufstrich', 'nusscreme'] },
  { id: 'erdnussbutter', name: 'Erdnussbutter', n: [600, 25, 14, 50, 6, 6, 10, 0.6, 650], portions: [p('1 EL', 15)], aliases: ['erdnussmus', 'peanut butter'] },

  // Milchprodukte und Eier
  { id: 'ei', name: 'Ei, gekocht', n: [140, 12.5, 0.7, 9.5, 0, 0.7, 3, 0.35, 140], portions: [stk(55)], aliases: ['ei', 'eier', 'frühstücksei', 'hühnerei'] },
  { id: 'spiegelei', name: 'Spiegelei', n: [195, 13.5, 0.8, 15, 0, 0.8, 4.3, 0.5, 150], portions: [stk(50)] },
  { id: 'ruehrei', name: 'Rührei', n: [160, 11, 1.6, 12, 0, 1.6, 4, 0.6, 140], portions: [p('aus 2 Eiern', 120), p('aus 3 Eiern', 180)], aliases: ['omelett', 'omelette'] },
  { id: 'milch15', name: 'Milch 1,5 %', n: [47, 3.4, 4.9, 1.5, 0, 4.9, 1, 0.1, 155], portions: [p('1 Glas', 200), p('Schuss im Kaffee', 30)], aliases: ['milch', 'fettarme milch', 'kuhmilch'], unit: 'ml' },
  { id: 'milch35', name: 'Milch 3,5 %', n: [64, 3.3, 4.8, 3.5, 0, 4.8, 2.3, 0.1, 150], portions: [p('1 Glas', 200), p('Schuss im Kaffee', 30)], aliases: ['vollmilch'], unit: 'ml' },
  { id: 'hafermilch', name: 'Haferdrink', n: [45, 1, 7, 1.5, 0.8, 4, 0.2, 0.1, 40], portions: [p('1 Glas', 200), p('Schuss im Kaffee', 30)], aliases: ['hafermilch', 'oatly', 'pflanzenmilch'], unit: 'ml' },
  { id: 'sojadrink', name: 'Sojadrink', n: [40, 3.3, 2.5, 1.8, 0.5, 2.5, 0.3, 0.1, 120], portions: [p('1 Glas', 200)], aliases: ['sojamilch'], unit: 'ml' },
  { id: 'joghurt35', name: 'Naturjoghurt 3,5 %', n: [65, 3.8, 4.5, 3.5, 0, 4.5, 2.3, 0.1, 170], portions: [p('1 Becher', 150)], aliases: ['joghurt', 'jogurt', 'naturjoghurt'] },
  { id: 'joghurt15', name: 'Naturjoghurt 1,5 %', n: [48, 4, 4.5, 1.5, 0, 4.5, 1, 0.1, 180], portions: [p('1 Becher', 150)], aliases: ['fettarmer joghurt'] },
  { id: 'griechjoghurt', name: 'Griechischer Joghurt', n: [120, 4.5, 4, 10, 0, 4, 7, 0.1, 150], portions: [p('1 Portion', 150)], aliases: ['griechischer joghurt', 'joghurt griechischer art'] },
  { id: 'skyr', name: 'Skyr', n: [63, 11, 4, 0.2, 0, 4, 0.1, 0.1, 150], portions: [p('1 Becher', 150), p('1 Packung', 450)] },
  { id: 'magerquark', name: 'Magerquark', n: [67, 12, 4, 0.3, 0, 4, 0.2, 0.1, 150], portions: [p('1 Portion', 125), p('1 Packung', 250)], aliases: ['quark', 'speisequark'] },
  { id: 'huettenkaese', name: 'Hüttenkäse', n: [100, 12.5, 2.7, 4.3, 0, 2.7, 2.8, 0.8, 100], portions: [p('1 Becher', 200)], aliases: ['körniger frischkäse', 'cottage cheese'] },
  { id: 'gouda', name: 'Gouda', n: [360, 25, 0, 29, 0, 0, 19, 2, 90], portions: [p('1 Scheibe', 20)], aliases: ['käse', 'käsescheibe', 'butterkäse', 'edamer', 'tilsiter'] },
  { id: 'emmentaler', name: 'Emmentaler', n: [380, 28, 0, 30, 0, 0, 19, 0.5, 100], portions: [p('1 Scheibe', 20)], aliases: ['bergkäse', 'leerdammer'] },
  { id: 'mozzarella', name: 'Mozzarella', n: [250, 18, 1, 19, 0, 1, 13, 0.5, 70], portions: [p('1 Kugel', 125)] },
  { id: 'feta', name: 'Feta', n: [265, 16, 0.5, 21, 0, 0.5, 14, 2.8, 60], portions: [p('1 Portion', 50), p('1 Packung', 200)], aliases: ['schafskäse', 'hirtenkäse'] },
  { id: 'frischkaese', name: 'Frischkäse', n: [240, 6, 3.5, 23, 0, 3.5, 15, 0.8, 120], portions: [p('1 Portion', 20)] },
  { id: 'parmesan', name: 'Parmesan', n: [400, 34, 0, 29, 0, 0, 19, 1.6, 100], portions: [p('1 EL gerieben', 7), p('1 Portion', 15)], aliases: ['grana padano', 'hartkäse'] },

  // Fleisch, Fisch, Tofu
  { id: 'haehnchen', name: 'Hähnchenbrust, roh', n: [105, 23, 0, 1.5, 0, 0, 0.4, 0.15, 330], portions: [p('1 Filet', 150)], aliases: ['hähnchen', 'hühnchen', 'hühnerbrust', 'chicken', 'hähnchenbrustfilet', 'hähnchenfilet'] },
  { id: 'haehnchen-gebraten', name: 'Hähnchenbrust, gebraten', n: [165, 31, 0, 3.6, 0, 0, 1, 0.2, 300], portions: [p('1 Filet', 120)], aliases: ['gebratenes hähnchen', 'chicken gebraten'] },
  { id: 'hack', name: 'Hackfleisch, gemischt', n: [260, 18, 0, 21, 0, 0, 8.5, 0.15, 280], portions: [p('1 Portion', 125)], aliases: ['hackfleisch', 'gehacktes', 'hack'] },
  { id: 'rinderhack', name: 'Rinderhack', n: [220, 20, 0, 15, 0, 0, 6.5, 0.15, 300], portions: [p('1 Portion', 125)] },
  { id: 'steak', name: 'Rindersteak', n: [150, 22, 0, 7, 0, 0, 3, 0.15, 350], portions: [stk(200)], aliases: ['steak', 'rumpsteak', 'hüftsteak', 'rind', 'rindfleisch'] },
  { id: 'schnitzel', name: 'Schnitzel, paniert', n: [240, 18, 12, 13, 0.6, 0.5, 3, 0.8, 300], portions: [stk(180)], aliases: ['schnitzel', 'wiener schnitzel', 'schweineschnitzel'] },
  { id: 'bratwurst', name: 'Bratwurst', n: [300, 13, 1, 27, 0, 0.5, 10, 2, 200], portions: [stk(100)], aliases: ['rostbratwurst', 'grillwurst'] },
  { id: 'wiener', name: 'Wiener Würstchen', n: [270, 13, 1, 24, 0, 0.5, 9, 2.2, 160], portions: [stk(50)], aliases: ['würstchen', 'wiener', 'frankfurter', 'bockwurst'] },
  { id: 'currywurst', name: 'Currywurst mit Soße', n: [210, 9, 10, 15, 0.5, 8, 5.5, 2.2, 200], portions: [p('1 Portion', 200)], aliases: ['currywurst'] },
  { id: 'salami', name: 'Salami', n: [390, 22, 1, 33, 0, 0.5, 12, 4.5, 350], portions: [p('1 Scheibe', 7)], aliases: ['wurst', 'aufschnitt'] },
  { id: 'kochschinken', name: 'Kochschinken', n: [110, 20, 1, 3, 0, 1, 1, 2.3, 280], portions: [p('1 Scheibe', 20)], aliases: ['schinken', 'formfleisch'] },
  { id: 'putenbrust', name: 'Putenbrust, Aufschnitt', n: [100, 20, 1, 1.5, 0, 1, 0.5, 2, 300], portions: [p('1 Scheibe', 15)], aliases: ['pute', 'putenaufschnitt', 'hähnchenaufschnitt'] },
  { id: 'lachs', name: 'Lachsfilet', n: [200, 20, 0, 13, 0, 0, 2.5, 0.1, 360], portions: [p('1 Filet', 125)], aliases: ['lachs', 'fisch'] },
  { id: 'thunfisch', name: 'Thunfisch (Dose, abgetropft)', n: [110, 25, 0, 1, 0, 0, 0.3, 0.9, 230], portions: [p('1 Dose', 120)], aliases: ['thunfisch', 'tuna'] },
  { id: 'fischstaebchen', name: 'Fischstäbchen', n: [200, 12, 17, 9, 1, 1, 1, 0.9, 250], portions: [stk(30)] },
  { id: 'tofu', name: 'Tofu natur', n: [130, 14, 1.5, 7.5, 1, 0.5, 1.2, 0, 180], portions: [p('1 Portion', 100), p('1 Packung', 200)], aliases: ['räuchertofu'] },

  // Beilagen
  { id: 'nudeln', name: 'Nudeln, gekocht', n: [150, 5.5, 29, 0.9, 1.8, 0.6, 0.2, 0.1, 45], portions: [p('1 Portion', 250)], aliases: ['nudeln', 'pasta', 'spaghetti', 'penne', 'fusilli', 'makkaroni', 'spätzle'] },
  { id: 'nudeln-roh', name: 'Nudeln, trocken', n: [355, 12.5, 70, 1.5, 3, 3, 0.3, 0, 200], portions: [p('1 Portion', 100)], aliases: ['nudeln roh', 'pasta trocken'] },
  { id: 'reis', name: 'Reis, gekocht', n: [130, 2.7, 28.5, 0.3, 0.4, 0.1, 0.1, 0, 35], portions: [p('1 Portion', 200)], aliases: ['reis', 'basmati', 'jasminreis', 'langkornreis'] },
  { id: 'reis-roh', name: 'Reis, trocken', n: [350, 7, 78, 0.6, 1.4, 0.2, 0.2, 0, 110], portions: [p('1 Portion', 75)], aliases: ['reis roh'] },
  { id: 'kartoffeln', name: 'Kartoffeln, gekocht', n: [72, 2, 15.5, 0.1, 1.8, 0.8, 0, 0, 380], portions: [p('1 Portion', 200), stk(80)], aliases: ['kartoffel', 'salzkartoffeln', 'pellkartoffeln'] },
  { id: 'pommes', name: 'Pommes frites', n: [290, 3.4, 36, 14.5, 3.5, 0.3, 1.5, 0.6, 580], portions: [p('1 Portion', 150), p('1 große Portion', 200)], aliases: ['pommes', 'fritten', 'fries'] },
  { id: 'bratkartoffeln', name: 'Bratkartoffeln', n: [155, 2.5, 20, 7, 2, 0.8, 0.8, 0.6, 420], portions: [p('1 Portion', 200)] },
  { id: 'kartoffelpueree', name: 'Kartoffelpüree', n: [95, 2, 13, 3.8, 1.3, 1.5, 2.3, 0.6, 290], portions: [p('1 Portion', 200)], aliases: ['püree', 'kartoffelbrei'] },
  { id: 'suesskartoffel', name: 'Süßkartoffel, gekocht', n: [90, 1.6, 17, 0.1, 3, 6.5, 0, 0.1, 340], portions: [p('1 Portion', 200)] },
  { id: 'couscous', name: 'Couscous, gekocht', n: [112, 3.8, 22, 0.2, 1.4, 0.1, 0, 0, 58], portions: [p('1 Portion', 200)], aliases: ['bulgur'] },
  { id: 'quinoa', name: 'Quinoa, gekocht', n: [120, 4.4, 19, 1.9, 2.8, 0.9, 0.2, 0, 170], portions: [p('1 Portion', 180)] },
  { id: 'linsen', name: 'Linsen, gekocht', n: [116, 9, 12, 0.4, 7.9, 1.8, 0.1, 0, 370], portions: [p('1 Portion', 200)], aliases: ['linse', 'dal', 'linsensuppe'] },
  { id: 'kichererbsen', name: 'Kichererbsen, gekocht', n: [164, 8.9, 20, 2.6, 7.6, 4.8, 0.3, 0, 290], portions: [p('1 Portion', 120)] },
  { id: 'kidneybohnen', name: 'Kidneybohnen, gekocht', n: [127, 8.7, 16, 0.5, 6.4, 0.3, 0.1, 0, 400], portions: [p('1 Portion', 120)], aliases: ['bohnen', 'rote bohnen', 'schwarze bohnen'] },

  // Obst
  { id: 'apfel', name: 'Apfel', n: [52, 0.3, 11.4, 0.2, 2.4, 10.4, 0, 0, 107], portions: [stk(170)] },
  { id: 'banane', name: 'Banane', n: [89, 1.1, 20, 0.3, 2.6, 12.2, 0.1, 0, 358], portions: [stk(120)] },
  { id: 'orange', name: 'Orange', n: [47, 0.9, 9.4, 0.1, 2.4, 9.4, 0, 0, 181], portions: [stk(150)], aliases: ['apfelsine'] },
  { id: 'mandarine', name: 'Mandarine', n: [53, 0.8, 11.6, 0.3, 1.8, 10.6, 0, 0, 166], portions: [stk(70)], aliases: ['clementine'] },
  { id: 'birne', name: 'Birne', n: [57, 0.4, 12.1, 0.1, 3.1, 9.8, 0, 0, 116], portions: [stk(170)] },
  { id: 'kiwi', name: 'Kiwi', n: [61, 1.1, 11.7, 0.5, 3, 9, 0, 0, 312], portions: [stk(75)] },
  { id: 'erdbeeren', name: 'Erdbeeren', n: [32, 0.7, 5.7, 0.3, 2, 4.9, 0, 0, 153], portions: [p('1 Schale', 150)], aliases: ['erdbeere'] },
  { id: 'heidelbeeren', name: 'Heidelbeeren', n: [57, 0.7, 12.1, 0.3, 2.4, 10, 0, 0, 77], portions: [p('1 Schale', 125)], aliases: ['blaubeeren', 'beeren', 'himbeeren'] },
  { id: 'weintrauben', name: 'Weintrauben', n: [69, 0.7, 17.2, 0.2, 0.9, 15.5, 0.1, 0, 191], portions: [p('1 Portion', 125)], aliases: ['trauben'] },
  { id: 'mango', name: 'Mango', n: [60, 0.8, 13.4, 0.4, 1.6, 13.7, 0.1, 0, 168], portions: [p('1 Portion', 150), p('1 ganze', 300)] },
  { id: 'ananas', name: 'Ananas', n: [50, 0.5, 11.7, 0.1, 1.4, 9.9, 0, 0, 109], portions: [p('1 Portion', 150)] },
  { id: 'wassermelone', name: 'Wassermelone', n: [30, 0.6, 7.2, 0.2, 0.4, 6.2, 0, 0, 112], portions: [p('1 Stück', 250)], aliases: ['melone'] },
  { id: 'avocado', name: 'Avocado', n: [160, 2, 1.8, 14.7, 6.7, 0.7, 2.1, 0, 485], portions: [p('1 halbe', 75), p('1 ganze', 150)] },
  { id: 'datteln', name: 'Datteln, getrocknet', n: [280, 2.5, 67, 0.4, 8, 63, 0, 0, 656], portions: [stk(10)], aliases: ['dattel'] },
  { id: 'rosinen', name: 'Rosinen', n: [300, 3.1, 76, 0.5, 3.7, 59, 0.1, 0, 749], portions: [p('1 Handvoll', 30)], aliases: ['trockenobst'] },

  // Gemüse
  { id: 'tomate', name: 'Tomate', n: [18, 0.9, 2.7, 0.2, 1.2, 2.6, 0, 0, 237], portions: [stk(100)], aliases: ['tomaten', 'cocktailtomaten', 'cherrytomaten'] },
  { id: 'gurke', name: 'Gurke', n: [15, 0.7, 2.4, 0.1, 0.5, 1.7, 0, 0, 147], portions: [p('1 Portion', 100), p('1 ganze', 400)], aliases: ['salatgurke'] },
  { id: 'paprika', name: 'Paprika', n: [31, 1, 3.9, 0.3, 2.1, 4.2, 0, 0, 211], portions: [stk(160)], aliases: ['paprikaschote'] },
  { id: 'karotte', name: 'Karotte', n: [41, 0.9, 6.8, 0.2, 2.8, 4.7, 0, 0.17, 320], portions: [stk(80)], aliases: ['möhre', 'mohrrübe', 'karotten'] },
  { id: 'brokkoli', name: 'Brokkoli, gegart', n: [35, 2.4, 4.1, 0.4, 3.3, 1.4, 0.1, 0.1, 293], portions: [p('1 Portion', 200)], aliases: ['broccoli', 'blumenkohl'] },
  { id: 'spinat', name: 'Spinat', n: [23, 2.9, 1.4, 0.4, 2.2, 0.4, 0.1, 0.2, 558], portions: [p('1 Portion', 150)], aliases: ['blattspinat', 'babyspinat'] },
  { id: 'salat', name: 'Blattsalat', n: [14, 0.9, 1.8, 0.1, 1.2, 1.8, 0, 0, 141], portions: [p('1 Schüssel', 80)], aliases: ['salat', 'eisberg', 'kopfsalat', 'rucola', 'feldsalat'] },
  { id: 'zucchini', name: 'Zucchini', n: [17, 1.2, 2.1, 0.3, 1, 2.5, 0.1, 0, 261], portions: [p('1 halbe', 125), stk(250)] },
  { id: 'champignons', name: 'Champignons', n: [22, 3.1, 2.3, 0.3, 1, 2, 0, 0, 318], portions: [p('1 Portion', 100)], aliases: ['pilze', 'champignon'] },
  { id: 'zwiebel', name: 'Zwiebel', n: [40, 1.1, 7.6, 0.1, 1.7, 4.2, 0, 0, 146], portions: [stk(100)] },
  { id: 'mais', name: 'Mais (Dose)', n: [82, 2.9, 13.5, 1.2, 2.7, 4.5, 0.2, 0.5, 200], portions: [p('1 Portion', 100)], aliases: ['mais'] },
  { id: 'erbsen', name: 'Erbsen, gegart', n: [78, 5.2, 9.3, 0.3, 4.5, 3.2, 0, 0, 110], portions: [p('1 Portion', 150)], aliases: ['erbse', 'gemüse', 'mischgemüse'] },

  // Nüsse
  { id: 'mandeln', name: 'Mandeln', n: [600, 21, 9, 50, 12.5, 4.4, 3.8, 0, 733], portions: [p('1 Handvoll', 30)], aliases: ['mandel'] },
  { id: 'walnuesse', name: 'Walnüsse', n: [654, 15, 7, 65, 6.7, 2.6, 6.1, 0, 441], portions: [p('1 Handvoll', 25)], aliases: ['walnuss', 'nüsse', 'haselnüsse'] },
  { id: 'erdnuesse', name: 'Erdnüsse, geröstet', n: [590, 24, 13, 50, 8, 4.9, 7, 0.8, 650], portions: [p('1 Handvoll', 30)], aliases: ['erdnuss', 'erdnüsse'] },
  { id: 'cashews', name: 'Cashewkerne', n: [580, 18, 27, 44, 3.3, 6, 7.8, 0, 660], portions: [p('1 Handvoll', 30)], aliases: ['cashew', 'cashews'] },
  { id: 'studentenfutter', name: 'Studentenfutter', n: [480, 12, 38, 31, 6, 30, 4, 0, 600], portions: [p('1 Handvoll', 30)], aliases: ['nussmischung', 'trail mix'] },

  // Snacks und Süßes
  { id: 'vollmilchschokolade', name: 'Vollmilchschokolade', n: [535, 7.5, 57, 30, 2, 55, 18, 0.25, 370], portions: [p('1 Riegel', 25), p('1 Tafel', 100)], aliases: ['schokolade', 'schoko', 'milchschokolade'] },
  { id: 'zartbitter', name: 'Zartbitterschokolade 70 %', n: [570, 8, 34, 42, 11, 24, 25, 0, 715], portions: [p('1 Riegel', 20), p('1 Tafel', 100)], aliases: ['zartbitter', 'dunkle schokolade', 'bitterschokolade'] },
  { id: 'gummibaerchen', name: 'Gummibärchen', n: [340, 6.5, 77, 0.2, 0, 46, 0.1, 0.1, 5], portions: [p('1 Handvoll', 25), p('1 Tüte', 200)], aliases: ['fruchtgummi', 'gummibären', 'weingummi'] },
  { id: 'chips', name: 'Kartoffelchips', n: [536, 6.5, 49, 34, 4.4, 0.5, 3, 1.3, 1200], portions: [p('1 Handvoll', 30), p('1 Tüte', 175)], aliases: ['chips', 'crisps'] },
  { id: 'reiswaffel', name: 'Reiswaffel', n: [387, 8.2, 77, 2.8, 4.2, 0.6, 0.6, 0.2, 290], portions: [p('1 Waffel', 7.5)], aliases: ['reiswaffeln', 'reiscracker', 'puffreis', 'reiskeks'] },
  { id: 'schokoreiswaffel', name: 'Reiswaffel mit Schokolade', n: [480, 7, 62, 21, 4, 25, 12.5, 0.1, 300], portions: [p('1 Waffel', 17)], aliases: ['schokoreiswaffel', 'schokoladenreiswaffel', 'reiswaffel schoko', 'reiswaffel mit schoko'] },
  { id: 'maiswaffel', name: 'Maiswaffel', n: [385, 8, 80, 2.5, 5, 0.8, 0.4, 0.3, 280], portions: [p('1 Waffel', 6)], aliases: ['maiswaffeln', 'maiscracker'] },
  { id: 'salzstangen', name: 'Salzstangen', n: [380, 10, 75, 3, 3.5, 2, 0.5, 4, 150], portions: [p('1 Handvoll', 30)], aliases: ['salzstange', 'salzbrezel', 'brezelstangen'] },
  { id: 'kekse', name: 'Butterkekse', n: [440, 7, 73, 12, 2.5, 22, 7, 0.8, 120], portions: [stk(6)], aliases: ['keks', 'kekse', 'plätzchen', 'cookies'] },
  { id: 'kuchen', name: 'Rührkuchen', n: [400, 6, 50, 19, 1.3, 30, 9, 0.5, 120], portions: [stk(70)], aliases: ['kuchen', 'marmorkuchen', 'sandkuchen', 'muffin'] },
  { id: 'eis', name: 'Eiscreme', n: [200, 3.5, 24, 10, 0.5, 21, 6.5, 0.15, 180], portions: [p('1 Kugel', 50)], aliases: ['eis', 'speiseeis', 'eiskugel'] },
  { id: 'muesliriegel', name: 'Müsliriegel', n: [410, 6, 63, 13, 5, 28, 4, 0.2, 250], portions: [p('1 Riegel', 25)], aliases: ['müsliriegel', 'haferriegel', 'cerealienriegel'] },
  { id: 'proteinriegel', name: 'Proteinriegel', n: [360, 32, 30, 12, 8, 3, 6, 0.5, 250], portions: [p('1 Riegel', 50)], aliases: ['eiweißriegel', 'protein bar'] },
  { id: 'whey', name: 'Proteinpulver (Whey)', n: [380, 75, 8, 6, 0, 5, 3.5, 0.5, 500], portions: [p('1 Messlöffel', 30)], aliases: ['whey', 'proteinpulver', 'eiweißpulver', 'proteinshake', 'shake'] },

  // Getränke (pro 100 ml)
  { id: 'kaffee', name: 'Kaffee, schwarz', n: [2, 0.1, 0, 0, 0, 0, 0, 0, 49], portions: [p('1 Tasse', 200)], aliases: ['kaffee', 'filterkaffee', 'americano'], unit: 'ml' },
  { id: 'espresso', name: 'Espresso', n: [9, 0.1, 1.7, 0.2, 0, 0, 0.1, 0, 115], portions: [p('1 Tasse', 30)], unit: 'ml' },
  { id: 'cappuccino', name: 'Cappuccino', n: [35, 2, 2.9, 1.8, 0, 2.9, 1.2, 0.1, 110], portions: [p('1 Tasse', 200)], aliases: ['milchkaffee', 'flat white'], unit: 'ml' },
  { id: 'latte', name: 'Latte Macchiato', n: [42, 2.4, 3.4, 2, 0, 3.4, 1.4, 0.1, 125], portions: [p('1 Glas', 300)], aliases: ['latte', 'caffe latte'], unit: 'ml' },
  { id: 'tee', name: 'Tee, ungesüßt', n: [1, 0, 0.2, 0, 0, 0, 0, 0, 20], portions: [p('1 Tasse', 250)], aliases: ['tee', 'grüntee', 'kräutertee'], unit: 'ml' },
  { id: 'orangensaft', name: 'Orangensaft', n: [45, 0.7, 10.4, 0.2, 0.2, 8.4, 0, 0, 200], portions: [p('1 Glas', 200)], aliases: ['o-saft', 'saft'], unit: 'ml' },
  { id: 'apfelsaft', name: 'Apfelsaft', n: [46, 0.1, 11.3, 0.1, 0, 9.6, 0, 0, 101], portions: [p('1 Glas', 200)], unit: 'ml' },
  { id: 'apfelschorle', name: 'Apfelschorle', n: [23, 0, 5.5, 0, 0, 5, 0, 0, 50], portions: [p('1 Glas', 300), p('1 Flasche', 500)], aliases: ['schorle', 'saftschorle'], unit: 'ml' },
  { id: 'cola', name: 'Cola', n: [42, 0, 10.6, 0, 0, 10.6, 0, 0, 0], portions: [p('1 Dose', 330), p('1 Flasche', 500)], aliases: ['limo', 'limonade', 'fanta', 'sprite', 'softdrink'], unit: 'ml' },
  { id: 'cola-zero', name: 'Cola Zero / Light', n: [0.3, 0, 0, 0, 0, 0, 0, 0, 0], portions: [p('1 Dose', 330), p('1 Flasche', 500)], aliases: ['cola zero', 'cola light', 'zero'], unit: 'ml' },
  { id: 'kakao', name: 'Kakao (mit Milch)', n: [72, 3.4, 10.5, 1.6, 0.5, 10, 1, 0.1, 180], portions: [p('1 Tasse', 250), p('1 Glas', 250)], aliases: ['kakao', 'kakaomilch', 'schokomilch', 'kaba', 'heiße schokolade', 'trinkschokolade', 'nesquik'], unit: 'ml' },
  { id: 'energydrink', name: 'Energydrink', n: [45, 0, 11, 0, 0, 11, 0, 0.1, 0], portions: [p('1 Dose', 250)], aliases: ['energy'], unit: 'ml' },
  { id: 'bier', name: 'Bier (Pils)', n: [42, 0.5, 3, 0, 0, 0.2, 0, 0, 40], portions: [p('1 Flasche', 500), p('1 kleines', 330)], aliases: ['bier', 'pils', 'helles', 'weizen', 'weißbier'], unit: 'ml' },
  { id: 'wein', name: 'Wein', n: [80, 0.1, 2.6, 0, 0, 1, 0, 0, 100], portions: [p('1 Glas', 200)], aliases: ['rotwein', 'weißwein', 'rosé', 'sekt'], unit: 'ml' },

  // Gerichte
  { id: 'pizza-margherita', name: 'Pizza Margherita', n: [240, 10, 30, 8.5, 2, 3, 4, 1.2, 180], portions: [p('1 Pizza', 400), p('1 Stück', 50)], aliases: ['pizza', 'tiefkühlpizza'] },
  { id: 'pizza-salami', name: 'Pizza Salami', n: [260, 11, 29, 11, 2, 3, 5, 1.5, 190], portions: [p('1 Pizza', 400), p('1 Stück', 50)], aliases: ['salamipizza', 'pizza schinken'] },
  { id: 'doener', name: 'Döner Kebab', n: [215, 11.5, 20, 10, 1.5, 2.5, 3.5, 1.1, 230], portions: [stk(400)], aliases: ['döner', 'doner', 'kebab', 'dürüm', 'yufka'] },
  { id: 'burger', name: 'Burger', n: [250, 12.5, 25, 11, 1.5, 5, 4, 1.2, 230], portions: [p('1 großer', 250), p('1 kleiner', 110)], aliases: ['hamburger', 'cheeseburger'] },
  { id: 'bolognese', name: 'Spaghetti Bolognese', n: [140, 7, 17, 4.5, 1.5, 3, 1.7, 0.6, 230], portions: [p('1 Teller', 400)], aliases: ['bolognese', 'spaghetti bolo', 'nudeln mit hackfleischsoße', 'nudeln mit bolognese'] },
  { id: 'nudeln-tomate', name: 'Nudeln mit Tomatensoße', n: [120, 3.8, 21, 2, 1.8, 3, 0.3, 0.5, 180], portions: [p('1 Teller', 400)], aliases: ['pasta pomodoro', 'nudeln mit tomatensoße', 'pasta mit tomatensoße', 'spaghetti mit tomatensoße'] },
  { id: 'lasagne', name: 'Lasagne', n: [155, 8.5, 13, 7.5, 1, 3, 3.5, 0.8, 220], portions: [p('1 Portion', 350)] },
  { id: 'gulasch', name: 'Gulasch', n: [130, 15, 3, 6.5, 0.5, 1.5, 2.5, 0.9, 300], portions: [p('1 Portion', 250)], aliases: ['rindergulasch', 'gulaschsuppe'] },
  { id: 'rouladen', name: 'Rinderroulade mit Soße', n: [170, 19, 3, 9, 0.3, 1.5, 3.5, 1.2, 320], portions: [stk(200)], aliases: ['roulade', 'rouladen', 'rinderroulade'] },
  { id: 'kloesse', name: 'Kartoffelklöße', n: [110, 2.2, 23, 0.4, 1.8, 0.5, 0.1, 0.9, 250], portions: [stk(100)], aliases: ['kloß', 'klöße', 'knödel', 'kartoffelknödel', 'semmelknödel'] },
  { id: 'rotkohl', name: 'Rotkohl', n: [60, 1.3, 11, 1.2, 2.5, 9, 0.3, 0.8, 200], portions: [p('1 Portion', 150)], aliases: ['blaukraut', 'rotkraut', 'apfelrotkohl'] },
  { id: 'kartoffelsalat', name: 'Kartoffelsalat', n: [145, 1.8, 13, 9.5, 1.5, 2, 1, 1, 280], portions: [p('1 Portion', 200)] },
  { id: 'sushi', name: 'Sushi', n: [150, 6, 28, 1.5, 0.6, 4, 0.3, 0.8, 120], portions: [p('8 Stück', 200), stk(25)], aliases: ['maki', 'nigiri'] },
  { id: 'hummus', name: 'Hummus', n: [270, 7, 11, 21, 6, 0.5, 2, 1.1, 230], portions: [p('1 Portion', 50)] },

  // Zutaten
  { id: 'ketchup', name: 'Ketchup', n: [110, 1, 25, 0.1, 0.3, 22, 0, 2.2, 280], portions: [p('1 EL', 15)] },
  { id: 'mayonnaise', name: 'Mayonnaise', n: [680, 1, 2.5, 74, 0, 2, 6, 1.5, 20], portions: [p('1 EL', 15)], aliases: ['mayo', 'remoulade', 'aioli'] },
  { id: 'oel', name: 'Öl (Oliven- oder Rapsöl)', n: [900, 0, 0, 100, 0, 0, 10, 0, 0], portions: [p('1 EL', 10), p('1 TL', 4)], aliases: ['öl', 'olivenöl', 'rapsöl', 'sonnenblumenöl', 'bratöl'] },
  { id: 'zucker', name: 'Zucker', n: [400, 0, 100, 0, 0, 100, 0, 0, 2], portions: [p('1 TL', 4), p('1 Stück', 3)] }
];

const toItem = (b: Basic): FoodItem => {
  const [kcal, protein, carbs, fat, fiber, sugar, satFat, salt, potassium] = b.n;
  return {
    id: `basic-${b.id}`,
    name: b.name,
    per100: { kcal, protein, carbs, fat, fiber, sugar, satFat, salt, potassium },
    servingG: b.portions[0].g,
    portions: b.portions,
    unit: b.unit ?? 'g',
    naturalSugar: NATURAL_SUGAR.has(b.id) || undefined,
    source: 'basic',
    uses: 0,
    lastUsed: ''
  };
};

/**
 * Zucker, der von Natur aus drinsteckt: ganzes Obst (auch getrocknet), Gemüse, Hülsenfrüchte,
 * Milch und Milchprodukte ohne Zusatz. Er zählt wie bei der WHO nicht als freier Zucker.
 * Saft, Honig, Haferdrink und alles Gesüßte zählen dagegen mit.
 */
export const NATURAL_SUGAR = new Set([
  'milch15', 'milch35', 'sojadrink', 'joghurt35', 'joghurt15', 'griechjoghurt', 'skyr', 'magerquark', 'huettenkaese',
  'gouda', 'emmentaler', 'mozzarella', 'feta', 'frischkaese', 'parmesan', 'cappuccino', 'latte',
  'apfel', 'banane', 'orange', 'mandarine', 'birne', 'kiwi', 'erdbeeren', 'heidelbeeren', 'weintrauben', 'mango', 'ananas',
  'wassermelone', 'avocado', 'datteln', 'rosinen',
  'tomate', 'gurke', 'paprika', 'karotte', 'brokkoli', 'spinat', 'salat', 'zucchini', 'champignons', 'zwiebel', 'mais', 'erbsen',
  'kartoffeln', 'suesskartoffel', 'linsen', 'kichererbsen', 'kidneybohnen',
  'mandeln', 'walnuesse', 'erdnuesse', 'cashews', 'haferflocken'
]);

export const BASIC_ITEMS: FoodItem[] = BASICS.map(toItem);

/** Suchwörter je Lebensmittel, schon normalisiert */
export const BASIC_TERMS = new Map<string, string[]>(
  BASICS.map((b) => [`basic-${b.id}`, [b.name, ...(b.aliases ?? [])].map((t) => norm(t))])
);

/** Klein, ohne Umlaute und Satzzeichen, damit „Broetchen“ und „Brötchen“ gleich sind */
export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 'ss')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Einzahl ungefähr: Brötchen, Eier → Ei, Bananen → Banane, Nüsse → Nuss */
export function singular(w: string) {
  if (w.length <= 3) return w;
  if (w.endsWith('nusse')) return w.slice(0, -1);
  if (w === 'eier') return 'ei';
  for (const suf of ['en', 'n', 'e', 's']) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) return w.slice(0, -suf.length);
  }
  return w;
}

/** Zweimal, damit „Kekse“ und „Keks“ gleich enden */
const stem = (s: string) => s.split(' ').map((w) => singular(singular(w))).join(' ');

/**
 * Wie gut passt der Suchtext zu einem Begriff? 0 = gar nicht, 100 = genau.
 * Vergleicht auch in der Einzahl, damit „2 Bananen“ die Banane findet.
 */
export function matchScore(query: string, term: string) {
  if (!query || !term) return 0;
  if (query === term) return 100;
  const qs = stem(query);
  const ts = stem(term);
  if (qs === ts) return 95;
  const words = ` ${qs} `;
  if (ts.length >= 3 && words.includes(` ${ts} `)) return 70 + Math.min(20, ts.length);
  if (query.length >= 3 && (term.startsWith(query) || ts.startsWith(qs))) return 60;
  if (query.length >= 4 && term.includes(query)) return 50;
  return 0;
}

/** Grundnahrungsmittel zum Suchtext, beste zuerst */
export function searchBasics(query: string, limit = 8): FoodItem[] {
  const q = norm(query);
  if (q.length < 2) return [];
  return BASIC_ITEMS.map((item) => ({ item, score: Math.max(...BASIC_TERMS.get(item.id)!.map((t) => matchScore(q, t))) }))
    .filter((x) => x.score >= 50)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.item);
}
