import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { ExtraNutrients } from '../components/ExtraNutrients';
import { glassSize, trackedNutrients } from '../lib/nutrients';
import { listNames, previousMeal } from '../lib/suggest';
import { Icon } from '../components/Icon';
import { useMemo, useState } from 'react';
import { DayBars } from '../components/Charts';
import { MEAL_TO, MEALS } from '../features/nutrition/meals';
import { addDays, formatLong, relativeDay, todayKey, weekdayShort } from '../lib/date';
import { fmt1, fmtInt } from '../lib/format';
import { amountText } from '../lib/portions';
import { burnedOn, foodsOn, isPending, sumFoods, totalsByDay } from '../lib/stats';
import type { FoodEntry } from '../lib/types';
import { useStore } from '../store/useStore';
import { useUI } from '../store/useUI';
import { mealForNow } from '../features/nutrition/meals';

export function Nutrition() {
  const s = useStore();
  const { open, toast } = useUI();
  const today = todayKey();
  const [date, setDate] = useState(today);

  const foods = useMemo(() => foodsOn(s.foods, date), [s.foods, date]);
  const totals = sumFoods(foods);
  const burned = burnedOn(date, s.cardio, s.strength);
  const budget = s.goals.kcal + (s.settings.addExerciseKcal ? burned : 0);
  const remaining = budget - totals.kcal;
  const water = s.water[date] ?? 0;
  const glass = glassSize(s.settings);
  const glasses = Math.max(1, Math.round(s.goals.waterMl / glass));
  const filled = Math.floor(water / glass);
  const extras = trackedNutrients(s.settings);

  const byDay = useMemo(() => totalsByDay(s.foods), [s.foods]);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(date > today ? today : date, i - 6);
    const t = byDay.get(d);
    return { key: d, label: `${weekdayShort(d)} ${fmtInt(t?.protein ?? 0)} g Protein`, value: t?.protein ?? 0, highlight: d === date };
  });

  const editEntry = (e: FoodEntry) => {
    const item = e.itemId ? s.library.find((l) => l.id === e.itemId) : undefined;
    if (item && e.grams) open({ kind: 'product', item, date: e.date, meal: e.meal, entry: e });
    else open({ kind: 'food-manual', date: e.date, meal: e.meal, entry: e });
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="screen-sub">{formatLong(date)}</p>
          <h1 className="large-title">Ernährung</h1>
        </div>
        <button className="icon-btn accent" aria-label="Produkt scannen" onClick={() => open({ kind: 'scanner', date, meal: date === today ? mealForNow() : 'snack' })}>
          <Icon name="scanner" size={21} />
        </button>
      </header>

      <div className="day-switch glass">
        <button className="icon-btn" aria-label="Vorheriger Tag" onClick={() => setDate(addDays(date, -1))}>
          <ChevronLeft size={20} />
        </button>
        <button className="day-switch-label" onClick={() => setDate(today)}>
          {relativeDay(date)}
        </button>
        <button className="icon-btn" aria-label="Nächster Tag" onClick={() => setDate(addDays(date, 1))} disabled={date >= today}>
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="glass card nutri-summary">
        <div className="nutri-kcal">
          <div>
            <span className="num nutri-big">{fmtInt(totals.kcal)}</span>
            <span className="muted"> / {fmtInt(budget)} kcal</span>
          </div>
          <span className={`badge ${remaining < 0 ? 'over' : ''}`}>
            {remaining >= 0 ? `${fmtInt(remaining)} übrig` : `${fmtInt(-remaining)} drüber`}
          </span>
        </div>
        <div className="bar" style={{ color: remaining < 0 ? 'var(--bad)' : 'var(--kcal)', height: 10 }}>
          <span style={{ width: `${Math.min(100, (totals.kcal / budget) * 100)}%` }} />
        </div>
        <div className="macro-rows">
          <MacroRow label="Protein" color="var(--protein)" value={totals.protein} goal={s.goals.protein} />
          <MacroRow label="Kohlenhydrate" color="var(--carbs)" value={totals.carbs} goal={s.goals.carbs} />
          <MacroRow label="Fett" color="var(--fat)" value={totals.fat} goal={s.goals.fat} />
        </div>
        <ExtraNutrients list={extras} totals={totals} goals={s.goals} variant="rows" foods={foods} />
        {burned > 0 && (
          <p className="hint-text">
            Training: <span className="num">{fmtInt(burned)}</span> kcal verbrannt
            {s.settings.addExerciseKcal ? ', schon im Ziel eingerechnet.' : ' (nicht im Ziel eingerechnet).'}
          </p>
        )}
      </div>

      {/* Wasser */}
      <div className="glass card water-row">
        <div className="water-row-head">
          <span>
            <Icon name="water-glass" size={18} style={{ color: 'var(--water)', verticalAlign: '-3px' }} /> Wasser
          </span>
          <span className="num muted">
            {fmt1(water / 1000)} / {fmt1(s.goals.waterMl / 1000)} l
          </span>
        </div>
        <div className="glasses">
          {Array.from({ length: Math.max(glasses, filled) }, (_, i) => (
            <button
              key={i}
              className={`glass-cup ${i < filled ? 'on' : ''}`}
              aria-label={i < filled ? `Glas ${i + 1} entfernen` : `Glas ${i + 1} trinken`}
              onClick={() => s.addWater(date, (i < filled ? i * glass : (i + 1) * glass) - water)}
            >
              <span />
            </button>
          ))}
        </div>
        <p className="hint-text">Ein Glas entspricht {glass} ml. Die Größe stellst du in den Einstellungen ein.</p>
      </div>

      {/* Mahlzeiten */}
      {MEALS.map((m) => {
        const list = foods.filter((f) => f.meal === m.id);
        const kcal = sumFoods(list).kcal;
        const prev = list.length ? null : previousMeal(s.foods, m.id, date);
        return (
          <section key={m.id} className="section meal">
            <div className="section-head">
              <h2 className="section-title">{m.label}</h2>
              <span className="num muted">{fmtInt(kcal)} kcal</span>
            </div>
            <div className="list glass">
              {list.map((f) => (
                <button key={f.id} className={`row ${isPending(f) ? 'pending' : ''}`} onClick={() => editEntry(f)}>
                  <span className="row-main">
                    <span className="row-title">{f.name}</span>
                    <span className="row-sub">
                      {[
                        isPending(f) ? `Vorgemerkt für ${f.time}` : f.time,
                        amountText(f),
                        f.brand,
                        `P ${fmt1(f.protein)}, K ${fmt1(f.carbs)}, F ${fmt1(f.fat)}`
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </span>
                  <span className="row-end num">{fmtInt(f.kcal)}</span>
                </button>
              ))}
              {prev && (
                <button
                  className="row add-row"
                  onClick={() => {
                    s.copyFoods(prev.entries, date, m.id);
                    toast({ title: `${MEAL_TO[m.id]} hinzugefügt`, body: listNames(prev.entries) });
                  }}
                >
                  <span className="row-icon add">
                    <Icon name="repeat" size={17} />
                  </span>
                  <span className="row-main">
                    <span className="row-title">Wie {relativeDay(prev.date).toLowerCase()}</span>
                    <span className="row-sub">
                      {listNames(prev.entries)}, {fmtInt(prev.entries.reduce((a, f) => a + f.kcal, 0))} kcal
                    </span>
                  </span>
                </button>
              )}
              <button className="row add-row" onClick={() => open({ kind: 'food-add', date, meal: m.id })}>
                <span className="row-icon add">
                  <Plus size={18} />
                </span>
                <span className="row-main">
                  <span className="row-title">Hinzufügen</span>
                </span>
              </button>
            </div>
          </section>
        );
      })}

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Protein, letzte 7 Tage</h2>
        </div>
        <div className="glass card">
          <DayBars data={week} goal={s.goals.protein} color="var(--protein)" format={(v) => `${fmtInt(v)} g`} height={100} goalLabel={`Gestrichelt: Ziel ${fmtInt(s.goals.protein)} g`} />
        </div>
      </section>
    </div>
  );
}

function MacroRow({ label, color, value, goal }: { label: string; color: string; value: number; goal: number }) {
  return (
    <div className="macro-row">
      <div className="macro-row-top">
        <span>
          <i className="dot" style={{ color }} /> {label}
        </span>
        <span className="num">
          {fmtInt(value)}
          <span className="faint"> / {fmtInt(goal)} g</span>
        </span>
      </div>
      <div className="bar" style={{ color }}>
        <span style={{ width: `${Math.min(100, goal ? (value / goal) * 100 : 0)}%` }} />
      </div>
    </div>
  );
}
