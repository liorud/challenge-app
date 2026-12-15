import { useEffect, useState } from 'react';
import { addDays, todayKey } from '../../lib/date';
import { fmtInt } from '../../lib/format';
import { piecesText } from '../../lib/portions';
import { isPending } from '../../lib/stats';
import type { FoodEntry } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { MEAL_LABEL } from '../nutrition/meals';

const r1 = (n: number) => Math.round(n * 10) / 10;
const halfOpt = (n: number | undefined, round: (n: number) => number) => (n === undefined ? undefined : round(n / 2));

/** Halbe Menge: alle Werte halbieren */
const halve = (f: FoodEntry): Partial<FoodEntry> => ({
  planned: undefined,
  grams: halfOpt(f.grams, r1),
  pieces: f.pieces ? { ...f.pieces, n: f.pieces.n / 2 } : undefined,
  kcal: Math.round(f.kcal / 2),
  protein: r1(f.protein / 2),
  carbs: r1(f.carbs / 2),
  fat: r1(f.fat / 2),
  fiber: halfOpt(f.fiber, r1),
  sugar: halfOpt(f.sugar, r1),
  satFat: halfOpt(f.satFat, r1),
  salt: halfOpt(f.salt, (n) => Math.round(n * 100) / 100),
  potassium: halfOpt(f.potassium, Math.round)
});

/**
 * Vorgemerktes Essen, dessen Uhrzeit vorbei ist. Es zählt schon mit, hier bestätigst du es
 * mit einem Tipp oder korrigierst die Menge.
 */
export function PlannedCard() {
  const { foods, library, updateFood, removeFood } = useStore();
  const { toast, open } = useUI();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const today = todayKey();
  const yesterday = addDays(today, -1);
  const due = foods.filter((f) => f.planned && (f.date === today || f.date === yesterday) && !isPending(f, now));
  if (!due.length) return null;

  const groups = new Map<string, FoodEntry[]>();
  for (const f of due) {
    const key = `${f.date} ${f.time} ${f.meal}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const sorted = [...groups.values()].sort((a, b) => (a[0].date + a[0].time).localeCompare(b[0].date + b[0].time));

  const edit = (e: FoodEntry) => {
    const item = e.itemId ? library.find((l) => l.id === e.itemId) : undefined;
    if (item && e.grams) open({ kind: 'product', item, date: e.date, meal: e.meal, entry: e });
    else open({ kind: 'food-manual', date: e.date, meal: e.meal, entry: e });
  };

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Hast du das gegessen?</h2>
      </div>
      <div className="stack">
        {sorted.map((list) => {
          const f0 = list[0];
          const kcal = list.reduce((s, f) => s + f.kcal, 0);
          const one = list.length === 1;
          return (
            <div key={`${f0.date}${f0.time}${f0.meal}`} className="glass card planned">
              <div className="planned-head">
                <span className="planned-title">
                  {f0.date === yesterday ? 'Gestern, ' : ''}
                  {MEAL_LABEL[f0.meal]} um {f0.time}
                </span>
                <span className="num muted">{fmtInt(kcal)} kcal</span>
              </div>
              <div className="chips wrap">
                {list.map((f) => (
                  <button key={f.id} className="chip" onClick={() => edit(f)}>
                    {f.pieces ? `${piecesText(f.pieces)} ${f.name}` : f.name}
                  </button>
                ))}
              </div>
              <p className="hint-text">Zählt schon mit. Tipp auf etwas, um nur das zu ändern.</p>
              <div className="planned-actions">
                <button
                  className="btn btn-small btn-primary"
                  onClick={() => {
                    list.forEach((f) => updateFood(f.id, { planned: undefined }));
                    toast({ title: one ? 'Eingetragen' : `${list.length} Sachen eingetragen`, body: `${fmtInt(kcal)} kcal` });
                  }}
                >
                  {one ? 'Ja, gegessen' : 'Ja, alles'}
                </button>
                <button
                  className="btn btn-small btn-glass glass"
                  onClick={() => {
                    list.forEach((f) => updateFood(f.id, halve(f)));
                    toast({ title: 'Halbe Menge eingetragen', body: `${fmtInt(kcal / 2)} kcal` });
                  }}
                >
                  Die Hälfte
                </button>
                <button
                  className="btn btn-small btn-glass glass"
                  onClick={() => {
                    list.forEach((f) => removeFood(f.id));
                    toast({ title: one ? 'Entfernt' : `${list.length} Sachen entfernt` });
                  }}
                >
                  Nichts
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
