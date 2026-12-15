import { MEAL_LABEL } from '../../features/nutrition/meals';
import type { DataState } from '../../store/useStore';
import { burnToday } from '../burn';
import { ACTIVITY, CARDIO, DIET, EXPERIENCE, GOAL, TRAINING_LABEL } from '../calc';
import { addDays, keyFromDate, nowTime, weekdayLong, weekdayShort } from '../date';
import { fmt1, fmtHoursMin, fmtInt } from '../format';
import { trackedNutrients } from '../nutrients';
import { weightTrend } from '../plan';
import { amountText } from '../portions';
import { foodsOn, isPending, sumFoods, type Totals } from '../stats';
import type { CardioEntry, DayKey, ExtraNutrient, FoodEntry, StrengthWorkout } from '../types';

/*
 * Was der Coach über dich weiß. Bei jeder Nachricht geht ein kompakter Stand der App mit,
 * damit er mit deinen echten Zahlen rechnet statt zu raten.
 */

const QUALITY = ['mies', 'schlecht', 'okay', 'gut', 'super'];

const dayLabel = (d: DayKey) => `${weekdayShort(d)} ${d.slice(8)}.${d.slice(5, 7)}.`;
const g = (n: number | undefined) => fmtInt(n ?? 0);

const EXTRA: Record<ExtraNutrient, (t: Totals) => string> = {
  fiber: (t) => `B ${g(t.fiber)}`,
  sugar: (t) => `Z ${g(t.sugar)}`,
  satFat: (t) => `gesF ${g(t.satFat)}`,
  salt: (t) => `Salz ${fmt1(t.salt ?? 0)}`,
  potassium: (t) => `Kalium ${g(t.potassium)} mg`
};

/** Zusatzwerte nur, wenn wenigstens ein Eintrag eine Angabe dazu hat. Sonst stünde da 0 statt „unbekannt“. */
function totalsText(foods: FoodEntry[], extras: ExtraNutrient[]) {
  const t = sumFoods(foods);
  const base = `${g(t.kcal)} kcal, P ${g(t.protein)}, KH ${g(t.carbs)}, F ${g(t.fat)}`;
  const known = extras.filter((n) => foods.some((f) => f[n] !== undefined));
  return [base, ...known.map((n) => EXTRA[n](t))].join(', ');
}

function foodLine(f: FoodEntry) {
  const amount = amountText(f);
  const parts = [`${g(f.kcal)} kcal`, `P ${g(f.protein)}`, `KH ${g(f.carbs)}`, `F ${g(f.fat)}`];
  if (f.fiber) parts.push(`B ${g(f.fiber)}`);
  if (f.sugar) parts.push(f.naturalSugar ? `Zucker ${g(f.sugar)} (natürlich, zählt nicht)` : `Z ${g(f.sugar)}`);
  return `- ${f.time} ${MEAL_LABEL[f.meal]}: ${f.name}${f.brand ? ` (${f.brand})` : ''}${amount ? `, ${amount}` : ''}: ${parts.join(', ')}`;
}

function cardioText(c: CardioEntry) {
  return `${CARDIO[c.type].label}${c.distanceKm ? ` ${fmt1(c.distanceKm)} km` : ''}, ${c.durationMin} min, ${g(c.kcal)} kcal`;
}

function strengthText(w: StrengthWorkout, detail: boolean) {
  const head = `${w.name}, ${w.durationMin} min, ${g(w.kcal)} kcal`;
  if (!detail) return head;
  const ex = w.exercises
    .map((e) => {
      const sets = e.sets.filter((s) => s.done).map((s) => (s.weight ? `${s.reps}×${fmt1(s.weight)} kg` : `${s.reps}×`));
      return sets.length ? `${e.name} ${sets.join(', ')}` : null;
    })
    .filter(Boolean);
  return ex.length ? `${head} (${ex.join('; ')})` : head;
}

function workoutsOn(s: DataState, d: DayKey, detail: boolean) {
  return [
    ...s.cardio.filter((c) => c.date === d).map(cardioText),
    ...s.strength.filter((w) => w.date === d).map((w) => strengthText(w, detail))
  ];
}

function sleepText(s: DataState, d: DayKey) {
  const e = s.sleep.find((x) => x.date === d);
  if (!e) return null;
  return `${fmtHoursMin(e.hours)} (${e.bedtime} bis ${e.wake}, ${QUALITY[e.quality - 1] ?? 'okay'})`;
}

/** Ein Tag im Detail: alles, was gegessen, trainiert und geschlafen wurde */
export function dayDetail(s: DataState, d: DayKey, now = new Date()) {
  const extras = trackedNutrients(s.settings);
  const foods = [...foodsOn(s.foods, d)].sort((a, b) => a.time.localeCompare(b.time));
  const eaten = foods.filter((f) => !isPending(f, now));
  const planned = foods.filter((f) => isPending(f, now));
  const lines: string[] = [];

  if (eaten.length) {
    lines.push(`Gegessen (${totalsText(eaten, extras)}):`);
    lines.push(...eaten.map(foodLine));
  } else {
    lines.push('Gegessen: noch nichts eingetragen.');
  }
  if (planned.length) {
    lines.push('Vorgemerkt, zählt erst ab der Uhrzeit:');
    lines.push(...planned.map(foodLine));
  }

  const workouts = workoutsOn(s, d, true);
  lines.push(`Training: ${workouts.length ? workouts.join(' | ') : 'keins'}`);
  const sleep = sleepText(s, d);
  if (sleep) lines.push(`Schlaf in der Nacht davor: ${sleep}`);
  const water = s.water[d];
  if (water) lines.push(`Wasser: ${fmt1(water / 1000)} l`);
  const steps = s.steps[d];
  if (steps) lines.push(`Schritte: ${fmtInt(steps.n)} (Stand ${steps.time})`);
  return lines.join('\n');
}

function weekLine(s: DataState, d: DayKey, extras: ExtraNutrient[]) {
  const foods = foodsOn(s.foods, d);
  const parts = [foods.length ? totalsText(foods, extras) : 'nichts eingetragen'];
  const workouts = workoutsOn(s, d, false);
  if (workouts.length) parts.push(`Training: ${workouts.join(' + ')}`);
  const sleep = s.sleep.find((x) => x.date === d);
  if (sleep) parts.push(`Schlaf ${fmt1(sleep.hours)} h`);
  if (s.steps[d]) parts.push(`${fmtInt(s.steps[d].n)} Schritte`);
  return `- ${dayLabel(d)}: ${parts.join(' | ')}`;
}

function profileText(s: DataState) {
  const p = s.profile!;
  const weight = s.weights[0]?.kg ?? p.weightKg;
  const bits = [
    `${p.name}, ${p.sex === 'female' ? 'weiblich' : 'männlich'}, ${p.age} Jahre, ${p.heightCm} cm, ${fmt1(weight)} kg (Start ${fmt1(p.startWeightKg)} kg${p.targetWeightKg ? `, Wunschgewicht ${fmt1(p.targetWeightKg)} kg` : ''})`,
    `Ziel: ${GOAL[p.goal].label}${p.goal === 'maintain' ? '' : `, Tempo ${p.pace.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg pro Woche`}`,
    `Alltag: ${ACTIVITY[p.activity].label}`
  ];
  if (p.diet) bits.push(`Ernährung: ${DIET[p.diet]}`);
  if (p.experience) bits.push(`Trainingserfahrung: ${EXPERIENCE[p.experience].label}`);
  if (p.favorites?.length) bits.push(`Trainiert gern: ${p.favorites.map((f) => TRAINING_LABEL[f]).join(', ')}`);
  if (p.bodyFatPct) bits.push(`Körperfett ${fmt1(p.bodyFatPct)} %`);
  return bits.join('. ') + '.';
}

function goalsText(s: DataState) {
  const goal = s.goals;
  const extras = trackedNutrients(s.settings);
  const parts = [`${fmtInt(goal.kcal)} kcal`, `Protein ${goal.protein} g`, `Kohlenhydrate ${goal.carbs} g`, `Fett ${goal.fat} g`];
  if (extras.includes('fiber')) parts.push(`Ballaststoffe mind. ${goal.fiber} g`);
  if (extras.includes('sugar')) parts.push(`freier Zucker höchstens ${goal.sugar} g`);
  if (extras.includes('satFat')) parts.push(`gesättigte Fette höchstens ${goal.satFat} g`);
  if (extras.includes('salt')) parts.push(`Salz höchstens ${fmt1(goal.salt)} g`);
  if (extras.includes('potassium')) parts.push(`Kalium ${fmtInt(goal.potassium)} mg`);
  parts.push(`Wasser ${fmt1(goal.waterMl / 1000)} l`, `Schlaf ${fmt1(goal.sleepHours)} h`, `Training ${goal.workoutsPerWeek}× pro Woche`);
  const extra = s.settings.addExerciseKcal ? ' Kalorien aus eingetragenem Training kommen zum Ziel dazu.' : '';
  return `Tagesziele: ${parts.join(', ')}.${extra}`;
}

/** Die erste Zeile mit Datum und Uhrzeit, ändert sich bei jeder Nachricht */
export const snapshotHeader = (now = new Date()) => {
  const d = keyFromDate(now);
  return `Jetzt: ${weekdayLong(d)}, ${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}, ${nowTime()} Uhr.`;
};

/** Alles andere. Ist es seit der letzten Nachricht gleich geblieben, geht nur der Kopf mit. */
export function snapshotBody(s: DataState, now = new Date()) {
  const today = keyFromDate(now);
  const extras = trackedNutrients(s.settings);
  const lines = [`Profil: ${profileText(s)}`, goalsText(s)];
  lines.push('Abkürzungen: P Protein, KH Kohlenhydrate, F Fett, B Ballaststoffe, Z freier Zucker, alles in g.');

  if (s.profile) {
    const burn = burnToday({
      profile: s.profile,
      goals: s.goals,
      settings: s.settings,
      sleep: s.sleep,
      cardio: s.cardio,
      strength: s.strength,
      steps: s.steps[today],
      today,
      now
    });
    lines.push(`Verbrauch heute, geschätzt: bisher ${fmtInt(burn.total)} kcal, für den ganzen Tag etwa ${fmtInt(burn.projected)} kcal.`);
  }

  lines.push('', 'Heute:', dayDetail(s, today, now));

  lines.push('', 'Die letzten 7 Tage:');
  for (let i = 1; i <= 7; i++) lines.push(weekLine(s, addDays(today, -i), extras));

  const latest = s.weights[0];
  if (latest) {
    const trend = weightTrend(s.weights, 28, today);
    const t = trend ? `, Trend der letzten 4 Wochen ${trend.perWeek > 0 ? '+' : ''}${fmt1(trend.perWeek)} kg pro Woche` : '';
    lines.push('', `Gewicht: ${fmt1(latest.kg)} kg am ${dayLabel(latest.date)}${t}.`);
  }

  const lastStrength = s.strength.find((w) => w.date < today);
  if (lastStrength) lines.push(`Letztes Krafttraining davor: ${dayLabel(lastStrength.date)}, ${strengthText(lastStrength, true)}`);

  if (s.coachNotes.length) {
    lines.push('', 'Was du dir über die Person gemerkt hast:', ...s.coachNotes.map((n) => `- ${n}`));
  }
  return lines.join('\n');
}
