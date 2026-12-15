import { MEAL_LABEL, mealForNow } from '../../features/nutrition/meals';
import type { DataState } from '../../store/useStore';
import { DIET, GOAL } from '../calc';
import { addDays, keyFromDate, nowTime, timeToMinutes, weekdayLong } from '../date';
import { fmt1, fmtInt } from '../format';
import { planDay } from '../ideas';
import { trackedNutrients } from '../nutrients';
import { weightTrend } from '../plan';
import { foodsOn, isPending, sumFoods, thisWeekStart, workoutsInWeek } from '../stats';
import { buildTips } from '../suggest';
import type { MealType } from '../types';

/*
 * Was der Coach über dich weiß, in kurzen deutschen Sätzen. Die KI auf dem Handy ist klein:
 * Sie bekommt fertige Zahlen („noch offen: 700 kcal“) statt Rohdaten, weil sie schlecht rechnet.
 */

const names = (list: { name: string }[]) => [...new Set(list.map((f) => f.name))].join(', ');

export function snapshot(s: DataState, now = new Date()) {
  const p = s.profile;
  if (!p) return '';
  const today = keyFromDate(now);
  const g = s.goals;
  const extras = trackedNutrients(s.settings);
  const lines: string[] = [];

  lines.push(`Heute ist ${weekdayLong(today)}, der ${Number(today.slice(8))}.${Number(today.slice(5, 7))}., es ist ${nowTime()} Uhr.`);
  const weight = s.weights[0]?.kg ?? p.weightKg;
  lines.push(
    `${p.name}: ${p.age} Jahre, ${p.sex === 'female' ? 'weiblich' : 'männlich'}, ${p.heightCm} cm, ${fmt1(weight)} kg. Ziel: ${GOAL[p.goal].label}.${
      p.diet && p.diet !== 'omnivore' ? ` Isst ${DIET[p.diet].toLowerCase()}.` : ''
    }`
  );

  const goalBits = [`${fmtInt(g.kcal)} kcal`, `${g.protein} g Protein`];
  if (extras.includes('fiber')) goalBits.push(`mindestens ${g.fiber} g Ballaststoffe`);
  if (extras.includes('sugar')) goalBits.push(`höchstens ${g.sugar} g freier Zucker`);
  lines.push(`Tagesziel: ${goalBits.join(', ')}.`);

  // Heute
  const foods = foodsOn(s.foods, today);
  const eaten = foods.filter((f) => !isPending(f, now));
  const planned = foods.filter((f) => isPending(f, now));
  if (eaten.length) {
    const t = sumFoods(eaten);
    const byMeal = (['breakfast', 'lunch', 'snack', 'dinner'] as MealType[])
      .map((m) => [m, eaten.filter((f) => f.meal === m)] as const)
      .filter(([, list]) => list.length)
      .map(([m, list]) => `${MEAL_LABEL[m]}: ${names(list)}`);
    const more = [];
    if (extras.includes('fiber')) more.push(`${fmtInt(t.fiber ?? 0)} g Ballaststoffe`);
    if (extras.includes('sugar')) more.push(`${fmtInt(t.sugar ?? 0)} g freier Zucker`);
    lines.push(`Heute gegessen: ${fmtInt(t.kcal)} kcal, ${fmtInt(t.protein)} g Protein${more.length ? `, ${more.join(', ')}` : ''} (${byMeal.join('; ')}).`);
    const left = g.kcal - t.kcal;
    const leftP = Math.max(0, g.protein - t.protein);
    lines.push(
      left >= 0
        ? `Noch offen bis zum Ziel: ${fmtInt(left)} kcal und ${fmtInt(leftP)} g Protein.`
        : `Das Kalorienziel ist schon um ${fmtInt(-left)} kcal überschritten. Protein fehlt noch: ${fmtInt(leftP)} g.`
    );
  } else {
    lines.push(`Heute ist noch nichts eingetragen. Offen: ${fmtInt(g.kcal)} kcal und ${g.protein} g Protein.`);
  }
  if (planned.length) lines.push(`Vorgemerkt für später: ${names(planned)}.`);

  const water = s.water[today] ?? 0;
  lines.push(`Wasser heute: ${fmt1(water / 1000)} von ${fmt1(g.waterMl / 1000)} Litern.`);
  const sleep = s.sleep.find((x) => x.date === today);
  if (sleep) lines.push(`Schlaf letzte Nacht: ${fmt1(sleep.hours)} Stunden (Ziel ${fmt1(g.sleepHours)}).`);
  if (s.steps[today]) lines.push(`Schritte heute: ${fmtInt(s.steps[today].n)}.`);

  const trainedToday = [...s.cardio.filter((c) => c.date === today), ...s.strength.filter((w) => w.date === today)].length;
  const week = workoutsInWeek(s, thisWeekStart());
  lines.push(`Training: heute ${trainedToday ? 'schon trainiert' : 'noch nicht'}, diese Woche ${week} von ${g.workoutsPerWeek} Einheiten.`);

  // Die Woche davor
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -1 - i));
  const logged = days.map((d) => foodsOn(s.foods, d)).filter((l) => l.length);
  if (logged.length) {
    const avg = (key: 'kcal' | 'protein') => logged.reduce((n, l) => n + sumFoods(l)[key], 0) / logged.length;
    const onTarget = logged.filter((l) => Math.abs(sumFoods(l).kcal - g.kcal) <= g.kcal * 0.1).length;
    lines.push(
      `Letzte 7 Tage: an ${logged.length} ${logged.length === 1 ? "Tag" : "Tagen"} eingetragen, im Schnitt ${fmtInt(avg('kcal'))} kcal und ${fmtInt(avg('protein'))} g Protein pro Tag. ${onTarget} davon nah am Kalorienziel.`
    );
  } else {
    lines.push('Letzte 7 Tage: nichts eingetragen.');
  }

  const trend = weightTrend(s.weights, 28, today);
  if (trend) lines.push(`Gewicht: in den letzten 4 Wochen ${trend.perWeek > 0 ? '+' : ''}${fmt1(trend.perWeek)} kg pro Woche.`);

  // Fertige Ideen der App, die der Coach empfehlen kann
  const nowMin = timeToMinutes(nowTime());
  const { slots } = planDay(s, today, nowMin);
  for (const slot of slots.slice(0, 2)) {
    const ideas = slot.ideas.slice(0, 2).map((i) => `${i.name} (${fmtInt(i.totals.kcal)} kcal, ${fmtInt(i.totals.protein)} g Protein)`);
    if (ideas.length) lines.push(`Idee der App für ${MEAL_LABEL[slot.meal]}: ${ideas.join(' oder ')}.`);
  }
  const tips = buildTips(s, today, mealForNow()).slice(0, 2);
  for (const t of tips) lines.push(`Hinweis der App: ${t.title}. ${t.body}`);

  if (s.coachNotes.length) lines.push(`Gemerkt: ${s.coachNotes.slice(-8).join(' ')}`);
  return lines.join('\n');
}
