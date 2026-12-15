export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
/** recomp: Fett verlieren und gleichzeitig Muskeln aufbauen */
export type GoalType = 'lose' | 'recomp' | 'maintain' | 'gain';
export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Diet = 'omnivore' | 'vegetarian' | 'vegan';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type CardioType = 'run' | 'walk' | 'bike' | 'swim' | 'hike' | 'other';
export type ThemePref = 'system' | 'dark' | 'light';
export type TrainingKind = 'strength' | CardioType;
/** Nährwerte, die zusätzlich zu den Makros mitgezählt werden können */
export type ExtraNutrient = 'fiber' | 'sugar' | 'satFat' | 'salt' | 'potassium';

/** Datum als lokaler Tag im Format YYYY-MM-DD */
export type DayKey = string;

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: GoalType;
  /** kg pro Woche, nur bei Abnehmen / Zunehmen */
  pace: number;
  targetWeightKg?: number;
  startWeightKg: number;
  createdAt: string;
  /** Körperfettanteil in %, optional. Macht Grundumsatz und Protein genauer. */
  bodyFatPct?: number;
  experience?: Experience;
  diet?: Diet;
  /** Trainings, die die Person gern macht */
  favorites?: TrainingKind[];
  /** Gesamtumsatz, aus Essen und Gewichtsverlauf gelernt. Ersetzt die Formel. */
  tdeeMeasured?: number;
}

export interface Goals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  sleepHours: number;
  workoutsPerWeek: number;
  /** Mindestens so viel Ballaststoffe (g) */
  fiber: number;
  /** Höchstens so viel Zucker, gesättigte Fette und Salz (g) */
  sugar: number;
  satFat: number;
  salt: number;
  /** Mindestens so viel Kalium (mg) */
  potassium: number;
}

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar?: number;
  fiber?: number;
  salt?: number;
  satFat?: number;
  /** Kalium in mg */
  potassium?: number;
}

/** Übliche Portion, z. B. "1 Stück" mit 55 g */
export interface Portion {
  label: string;
  g: number;
}

export type FoodUnit = 'g' | 'ml';

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  imageUrl?: string;
  per100: Nutrients;
  /** Portion in g bzw. ml */
  servingG?: number;
  /** Getränke werden in ml angegeben, Nährwerte gelten dann pro 100 ml */
  unit?: FoodUnit;
  /** Übliche Portionen, die als Auswahl angeboten werden. Beginnt die erste mit „1 “, lässt es sich in Stück zählen. */
  portions?: Portion[];
  /** Inhalt der ganzen Packung in g bzw. ml, falls bekannt */
  packageG?: number;
  /** Zuletzt in Gramm statt in Stück eingetragen */
  inGrams?: boolean;
  /** Zucker steckt von Natur aus drin (Obst, Gemüse, Milch ohne Zusatz) und zählt nicht als freier Zucker */
  naturalSugar?: boolean;
  /** off: Open Food Facts, basic: eingebaute Grundnahrungsmittel, custom: selbst angelegt */
  source: 'off' | 'custom' | 'basic';
  uses: number;
  lastUsed: string;
}

export interface FoodEntry {
  id: string;
  date: DayKey;
  time: string;
  meal: MealType;
  name: string;
  brand?: string;
  /** Menge in g (bzw. ml bei Getränken), falls bekannt */
  grams?: number;
  unit?: FoodUnit;
  /** Referenz auf ein gespeichertes Lebensmittel (für Bearbeitung) */
  itemId?: string;
  barcode?: string;
  /** Per Kamera gescannt (für Erfolge) */
  scanned?: boolean;
  /** In Stück eingetragen, z. B. 3 Stück oder 2 Scheiben */
  pieces?: { n: number; label: string };
  /** Vorgemerkt: zählt erst ab der Uhrzeit, danach fragt die App, ob du es gegessen hast */
  planned?: boolean;
  /** Zucker von Natur aus (Obst, Gemüse, Milch): zählt nicht zum Zuckerlimit */
  naturalSugar?: boolean;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  satFat?: number;
  salt?: number;
  /** Kalium in mg */
  potassium?: number;
  createdAt: string;
}

export interface CardioEntry {
  id: string;
  date: DayKey;
  time: string;
  type: CardioType;
  distanceKm?: number;
  durationMin: number;
  kcal: number;
  feel?: number;
  note?: string;
}

export interface StrengthSet {
  id: string;
  reps: number;
  weight: number;
  done: boolean;
}

export interface StrengthExercise {
  id: string;
  name: string;
  sets: StrengthSet[];
}

export interface StrengthWorkout {
  id: string;
  date: DayKey;
  time: string;
  name: string;
  durationMin: number;
  exercises: StrengthExercise[];
  kcal: number;
  note?: string;
}

/** Schritte eines Tages, abgelesen z. B. aus der Health-App */
export interface StepsEntry {
  n: number;
  /** Uhrzeit, zu der die Zahl galt */
  time: string;
}

export interface SleepEntry {
  /** Tag, an dem du aufgewacht bist */
  date: DayKey;
  bedtime: string;
  wake: string;
  hours: number;
  quality: number;
}

export interface WeightEntry {
  date: DayKey;
  kg: number;
}

export interface Settings {
  theme: ThemePref;
  addExerciseKcal: boolean;
  /** Animationen auch dann zeigen, wenn am iPhone „Bewegung reduzieren“ an ist (fehlt = an) */
  forceMotion?: boolean;
  /** Welche Nährwerte zusätzlich mitgezählt werden (fehlt = Ballaststoffe und Zucker) */
  nutrients?: ExtraNutrient[];
  /** Größe eines Glases Wasser in ml (fehlt = 250) */
  glassMl?: number;
  /** Tag, an dem der Hinweis zum gelernten Verbrauch weggetippt wurde */
  tdeeHintDismissed?: DayKey;
}
