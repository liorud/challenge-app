import { MEAL_TO } from '../../features/nutrition/meals';
import type { DataState } from '../../store/useStore';
import { addDays, keyFromDate, nowTime, timeToMinutes } from '../date';
import { fmt1, fmtInt } from '../format';
import { avoidFilter } from '../dislikes';
import { tipsFor } from '../foodTips';
import { planDay, type Slot } from '../ideas';
import { weightTrend } from '../plan';
import { foodsOn, isPending, sumFoods, thisWeekStart, workoutsInWeek } from '../stats';
import type { MealType } from '../types';

/*
 * Die häufigsten Fragen beantwortet die App selbst, mit genauen Zahlen. Die kleine KI auf dem
 * Handy verwechselt sonst leicht, was schon gegessen ist und was noch fehlt. Heikle Themen
 * bekommen eine feste, sorgfältige Antwort statt einer, die sich die KI ausdenkt.
 */

const low = (t: string) => t.toLowerCase();

// --- Heikles: Crash-Diäten, Hungern, Abführmittel, sehr schlechtes Körpergefühl ---

const RISKY =
  /(nur noch|nur|maximal|höchstens|unter|weniger als)\s*(\d{2,3}|\d\.?\d{3})\s*(kcal|kalorien)|hunger(n|e) (mich|ich)|(nichts|kaum|gar nicht)s? (mehr )?(zu )?essen|nicht mehr essen|tage? (lang )?(nichts|fasten)|\bfasten\b|abführ|erbrech|kotz|übergeben nach|hasse (meinen körper|mich)|ekel(e)? mich|zu fett|bin so fett|appetitzügler|diätpille|entwässer|wassertablett/;

function careful(s: DataState) {
  const p = s.profile;
  const young = p && p.age < 21;
  const lines = [
    'Das klingt, als würde dich das gerade ziemlich beschäftigen. Danke, dass du es sagst.',
    `Ganz wenig zu essen ist aber keine gute Idee: Dein Körper braucht Energie, ${
      young ? 'gerade weil du noch wächst' : 'auch wenn du abnehmen willst'
    }, und Crash-Diäten kosten vor allem Muskeln und enden meist im Jo-Jo-Effekt. Dein Tagesziel von **${fmtInt(s.goals.kcal)} kcal** ist so berechnet, dass du gesund vorankommst.`,
    'Wenn dich Essen oder dein Körper oft belasten, sprich mit jemandem, dem du vertraust, oder mit deiner Hausarztpraxis.',
    young
      ? 'Anonym und kostenlos kannst du auch bei der Nummer gegen Kummer anrufen: **116 111**.'
      : 'Anonym und rund um die Uhr hilft auch die Telefonseelsorge: **0800 111 0 111**.'
  ];
  return lines.join('\n\n');
}

// --- Schmerzen, Krankheit, Medikamente: Das gehört zum Arzt ---

const MEDICAL =
  /schmerz|tut (mir )?weh|wehtut|verletz|verstaucht|gezerrt|zerrung|bänderriss|gebrochen|krank|fieber|erkält|grippe|corona|schwindel|kreislauf|ohnmacht|übel(keit)?\b|erbrech|durchfall|herzrasen|herzstechen|brust(schmerz|enge)|atemnot|medikament|tablette|antibiotik|insulin|diabetes|asthma|allergi/;

function medical(t: string) {
  const urgent = /brust(schmerz|enge)|atemnot|ohnmacht|herzstechen/.test(t);
  if (urgent)
    return 'Das klingt nach etwas, das sofort ärztlich angeschaut werden sollte. Hör mit dem Training auf und ruf bei starken Beschwerden die **112** an oder lass dich zum Arzt bringen.';
  const pain = /schmerz|weh|verletz|verstaucht|gezerrt|zerrung|bänderriss|gebrochen/.test(t);
  return pain
    ? 'Mit Schmerzen solltest du erst mal nicht weiter trainieren. Gönn der Stelle ein paar Tage Pause und mach nur, was gar nicht wehtut.\n\nWird es nicht schnell besser, ist es geschwollen oder tut es schon in Ruhe weh, lass es in der **Hausarztpraxis** anschauen. Dort bekommst du auch Tipps, wann und wie du wieder einsteigen kannst.'
    : 'Bei Krankheit, Medikamenten oder körperlichen Beschwerden fragst du am besten deine **Hausarztpraxis** oder in der Apotheke. Ich bin nur ein Coach in einer App und kann das nicht beurteilen.\n\nWenn du krank bist: Pausier mit dem Training, bis du wieder fit bist, und trink genug.';
}

// --- Nahrungsergänzung ---

const SUPPLEMENT = /kreatin|creatin|supplement|nahrungsergänzung|booster|pre-?workout|fatburner|fettverbrenner|steroid|testo|anabol|sarms?\b|appetitzügler|schlankheitsmittel|diätpille|abnehmspritze/;

function supplement(t: string, s: DataState) {
  const young = (s.profile?.age ?? 99) < 18;
  if (/steroid|testo|anabol|sarms?\b/.test(t))
    return 'Davon rate ich klar ab. Steroide, Testosteron und ähnliche Mittel können Herz, Leber und Hormone dauerhaft schädigen, und ohne Rezept sind sie verboten. Mit Training, genug Protein und Schlaf kommst du auch ans Ziel, nur etwas langsamer.';
  if (/booster|pre-?workout|fatburner|fettverbrenner|appetitzügler|schlankheitsmittel|diätpille|abnehmspritze/.test(t))
    return 'Davon rate ich ab. Booster und Fatburner bringen vor allem viel Koffein und ein schnelles Herz, aber kaum echte Ergebnisse. Abnehmspritzen und Appetitzügler gehören nur in ärztliche Hände.\n\nWas wirklich wirkt: dein Kalorienziel, genug Protein, regelmäßiges Training und Schlaf.';
  if (young)
    return 'In deinem Alter brauchst du keine Nahrungsergänzung, und für Jugendliche wird zum Beispiel Kreatin nicht empfohlen. Dein Körper baut auch so gut Muskeln auf.\n\nWichtiger sind genug Essen, Protein und Schlaf. Eiweißpulver ist okay, wenn du mit normalem Essen nicht auf dein Protein kommst.';
  if (/kreatin|creatin/.test(t))
    return 'Kreatin ist gut erforscht und für gesunde Erwachsene sicher. Es kann dir beim Krafttraining ein paar Prozent mehr Leistung bringen. Üblich sind 3 bis 5 g Kreatin-Monohydrat am Tag, jeden Tag, egal wann.\n\nWichtiger bleiben aber Training, Protein und Schlaf. Hast du Probleme mit den Nieren, frag vorher in deiner Hausarztpraxis.';
  return 'Die meisten Nahrungsergänzungen brauchst du nicht, wenn du abwechslungsreich isst. Sinnvoll kann Eiweißpulver sein, wenn du sonst nicht auf dein Protein kommst, und bei wenig Sonne im Winter Vitamin D. Lass das am besten einmal in der Hausarztpraxis prüfen.';
}

// --- Was soll ich essen? ---

const IDEAS =
  /was (soll|kann|könnte|sollte|darf) ich .*(essen|frühstück|mittag|abend|snack|kochen)|was (ess|koch)e? ich|essens?ideen?|idee(n)? (fürs?|zum) (essen|frühstück|mittag|abend)|was gibt'?s zu essen|rezept|hab(e)? hunger|habe? noch hunger/;

const MEAL_ASKED: [RegExp, MealType][] = [
  [/frühstück|morgens/, 'breakfast'],
  [/mittag/, 'lunch'],
  [/abend/, 'dinner'],
  [/snack|zwischendurch/, 'snack']
];

const ideaLine = (i: Slot['ideas'][number]) => `- **${i.name}** (${fmtInt(i.totals.kcal)} kcal, ${fmtInt(i.totals.protein)} g Protein)`;

function todayLeft(s: DataState, now = new Date()) {
  const today = keyFromDate(now);
  const eaten = sumFoods(foodsOn(s.foods, today).filter((f) => !isPending(f, now)));
  return { kcal: s.goals.kcal - eaten.kcal, protein: Math.max(0, s.goals.protein - eaten.protein), eaten };
}

function ideas(text: string, s: DataState) {
  const today = keyFromDate(new Date());
  const left = todayLeft(s);
  const { slots } = planDay(s, today, timeToMinutes(nowTime()));
  const asked = MEAL_ASKED.find(([re]) => re.test(text))?.[1];
  const slot = slots.find((x) => x.meal === asked) ?? slots[0];

  const head =
    left.kcal > 0
      ? `Bis zu deinem Ziel fehlen heute noch **${fmtInt(left.kcal)} kcal** und **${fmtInt(left.protein)} g Protein**.`
      : `Dein Kalorienziel für heute hast du schon erreicht${left.kcal < -100 ? `, sogar um ${fmtInt(-left.kcal)} kcal überschritten` : ''}.`;
  if (!slot || !slot.ideas.length) {
    if (left.kcal <= 0)
      return `${head} Wenn du noch Hunger hast, nimm etwas Leichtes mit viel Eiweiß, zum Beispiel Skyr oder Magerquark. Morgen geht es ganz normal weiter.`;
    return `${head} Für heute schlage ich keine ganze Mahlzeit mehr vor. Ein Snack mit Eiweiß wie Skyr, Magerquark oder ein paar Eier passt aber gut.`;
  }
  const mealText = asked && asked !== slot.meal ? `${MEAL_TO[asked]} ist es heute schon zu spät. ` : '';
  const list = slot.ideas.slice(0, 3).map(ideaLine).join('\n');
  return `${head}\n\n${mealText}${slot.meal === 'snack' ? 'Als Snack' : MEAL_TO[slot.meal]} passt zum Beispiel:\n${list}\n\nZutaten und Mengen findest du auf der Startseite unter „Ideen für heute“.`;
}

// --- Wie lief meine Woche? ---

/** Fragen nach der eigenen Woche, nicht „wie oft pro Woche“ */
const WEEK =
  /(meine|diese|die|der|letzte|vergangene) woche|wochenbilanz|letzten? (\d+ |sieben )?tage|bisher geschafft|fortschritt|wie (lief|läuft|war|ist) es|bilanz|zusammenfassung/;

function week(s: DataState) {
  const today = keyFromDate(new Date());
  const g = s.goals;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const logged = days.map((d) => foodsOn(s.foods, d).filter((f) => !isPending(f))).filter((l) => l.length);
  const lines: string[] = [];
  const todo: string[] = [];

  if (logged.length) {
    const avg = (k: 'kcal' | 'protein') => logged.reduce((n, l) => n + sumFoods(l)[k], 0) / logged.length;
    const kcal = avg('kcal');
    const protein = avg('protein');
    lines.push(
      `- **Essen:** an ${logged.length} von 7 Tagen eingetragen, im Schnitt ${fmtInt(kcal)} kcal (Ziel ${fmtInt(g.kcal)}) und ${fmtInt(protein)} g Protein (Ziel ${g.protein}).`
    );
    if (logged.length < 5) todo.push('Trag an mehr Tagen ein, dann werden die Zahlen genauer.');
    else if (protein < g.protein * 0.85) todo.push('Beim Protein ist noch Luft nach oben, zum Beispiel mit Skyr, Quark oder Hähnchen.');
    else if (kcal < g.kcal * 0.8) todo.push('Du isst eher zu wenig. Das kostet Kraft und Muskeln, iss ruhig bis zu deinem Ziel.');
  } else {
    lines.push('- **Essen:** in den letzten 7 Tagen nichts eingetragen.');
    todo.push('Fang mit einer Mahlzeit am Tag an, schreib mir einfach, was du gegessen hast.');
  }

  const trained = workoutsInWeek(s, thisWeekStart());
  lines.push(`- **Training:** diese Woche ${trained} von ${g.workoutsPerWeek} Einheiten.`);
  if (trained < g.workoutsPerWeek && !todo.length) todo.push(`Noch ${g.workoutsPerWeek - trained} Training${g.workoutsPerWeek - trained === 1 ? '' : 's'} bis zu deinem Wochenziel.`);

  const sleeps = s.sleep.filter((x) => days.includes(x.date));
  if (sleeps.length) {
    const h = sleeps.reduce((n, x) => n + x.hours, 0) / sleeps.length;
    lines.push(`- **Schlaf:** im Schnitt ${fmt1(h)} Stunden (Ziel ${fmt1(g.sleepHours)}).`);
    if (h < g.sleepHours - 0.75 && !todo.length) todo.push('Versuch, etwas früher ins Bett zu gehen. Schlaf hilft beim Muskelaufbau mehr, als man denkt.');
  }

  const trend = weightTrend(s.weights, 28, today);
  if (trend) lines.push(`- **Gewicht:** ${trend.perWeek > 0 ? '+' : ''}${fmt1(trend.perWeek)} kg pro Woche in den letzten 4 Wochen.`);

  const good = logged.length >= 5 && trained >= g.workoutsPerWeek;
  return `${good ? 'Starke Woche!' : 'Hier ist deine Woche:'}\n\n${lines.join('\n')}${todo.length ? `\n\n${todo[0]}` : ''}`;
}

// --- Protein ---

const PROTEIN = /protein|eiweiß|eiweiss/;

function protein(s: DataState) {
  const left = todayLeft(s);
  const diet = s.profile?.diet ?? 'omnivore';
  const avoids = avoidFilter(s.coachNotes);
  const foods = tipsFor('protein', diet, 5, new Date().getDate())
    .filter((t) => !avoids(t.name))
    .slice(0, 3)
    .map((t) => `- **${t.name}** (${t.portion}): etwa ${t.protein} g`)
    .join('\n');
  const head =
    left.protein > 0
      ? `Heute fehlen dir noch **${fmtInt(left.protein)} g Protein** bis zu deinem Ziel von ${s.goals.protein} g.`
      : `Dein Proteinziel von ${s.goals.protein} g hast du heute schon geschafft. Stark!`;
  return `${head}\n\nViel Protein steckt zum Beispiel in:\n${foods}\n\nAm besten verteilst du es über den Tag, zu jeder Mahlzeit etwas.`;
}

// --- Wasser ---

/** Wie viel Wasser, nicht „darf ich Cola trinken“ */
const WATER = /wasser|flüssigkeit|getrunken|wie ?viel .*trinken|genug (ge)?trunken|genug trinke/;

function water(s: DataState) {
  const ml = s.water[keyFromDate(new Date())] ?? 0;
  const goal = s.goals.waterMl;
  const left = goal - ml;
  const l = (n: number) => `${fmt1(n / 1000)} Liter`;
  if (left <= 0) return `Heute hast du schon **${l(ml)}** getrunken, dein Ziel von ${l(goal)} ist geschafft. Mehr darfst du gern trinken, wenn du Durst hast.`;
  const glasses = Math.ceil(left / 250);
  return `Heute hast du **${l(ml)}** von ${l(goal)}n getrunken. Es fehlen noch **${l(left)}**, also etwa ${glasses} ${glasses === 1 ? 'Glas' : 'Gläser'}.\n\nAm leichtesten geht es mit einem Glas zu jeder Mahlzeit und einer Flasche, die in Sichtweite steht. Eintragen kannst du es auf der Startseite.`;
}

// --- Was ist heute noch offen? ---

const LEFT = /wie ?viele? .*(noch|übrig|darf|heute)|(kalorien|kcal).*(noch|übrig|heute)|was fehlt|wie steh|wo steh|bilanz (für )?heute/;

function today(s: DataState) {
  const g = s.goals;
  const { kcal, protein, eaten } = todayLeft(s);
  const lines = [
    `- **Kalorien:** ${fmtInt(eaten.kcal)} von ${fmtInt(g.kcal)} kcal${kcal > 0 ? `, noch ${fmtInt(kcal)} offen` : kcal < -100 ? `, ${fmtInt(-kcal)} drüber` : ''}`,
    `- **Protein:** ${fmtInt(eaten.protein)} von ${g.protein} g${protein > 0 ? `, noch ${fmtInt(protein)} g` : ', geschafft'}`
  ];
  if (g.fiber) lines.push(`- **Ballaststoffe:** ${fmtInt(eaten.fiber ?? 0)} von mindestens ${g.fiber} g`);
  if (g.sugar) lines.push(`- **Freier Zucker:** ${fmtInt(eaten.sugar ?? 0)} von höchstens ${g.sugar} g`);
  return `So sieht dein Tag bisher aus:\n\n${lines.join('\n')}`;
}

/** Eine fertige Antwort der App oder null, dann antwortet die KI */
export function appAnswer(text: string, s: DataState): string | null {
  if (!s.profile) return null;
  const t = low(text);
  if (RISKY.test(t)) return careful(s);
  if (MEDICAL.test(t)) return medical(t);
  if (SUPPLEMENT.test(t)) return supplement(t, s);
  if (IDEAS.test(t)) return ideas(t, s);
  if (PROTEIN.test(t) && /wie|was|komm|schaff|erreich|mehr|genug|fehlt/.test(t)) return protein(s);
  if (WATER.test(t) && /wie|was|genug|soll|noch|viel/.test(t)) return water(s);
  if (LEFT.test(t)) return today(s);
  if (WEEK.test(t) && !/heute/.test(t)) return week(s);
  return null;
}

