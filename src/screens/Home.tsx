import { ChevronRight, Minus, Plus } from 'lucide-react';
import { Icon } from '../components/Icon';
import { WaterTank } from '../features/home/WaterTank';
import { useMemo, useState } from 'react';
import { DayBars, MacroBar, Sparkline } from '../components/Charts';
import Counter from '../components/reactbits/Counter';
import { ExtraNutrients } from '../components/ExtraNutrients';
import { BurnCard } from '../features/home/BurnCard';
import { DayTimeline } from '../features/home/DayTimeline';
import { ForYou } from '../features/home/ForYou';
import { GoalCard } from '../features/home/GoalCard';
import { MealIdeas } from '../features/home/MealIdeas';
import { PlannedCard } from '../features/home/PlannedCard';
import { glassSize, trackedNutrients } from '../lib/nutrients';
import { addDays, daysBetween, formatLong, greeting, nowTime, todayKey, weekdayShort } from '../lib/date';
import { fmt1, fmtHoursMin, fmtInt } from '../lib/format';
import { activeDays, burnedOn, currentStreak, foodsOn, sumFoods, thisWeekStart, totalsByDay, workoutsInWeek } from '../lib/stats';
import type { MealType } from '../lib/types';
import { useStore } from '../store/useStore';
import { useUI } from '../store/useUI';

export const mealForNow = (): MealType => {
  const h = Number(nowTime().slice(0, 2));
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 17) return 'snack';
  return 'dinner';
};

// Die Ziffern rollen nur beim ersten Öffnen der App ein
let introPlayed = false;

export function Home() {
  const [intro] = useState(() => {
    const play = !introPlayed;
    introPlayed = true;
    return play;
  });
  const s = useStore();
  const { open, setTab } = useUI();
  const today = todayKey();
  const profile = s.profile!;

  const todayFoods = useMemo(() => foodsOn(s.foods, today), [s.foods, today]);
  const totals = sumFoods(todayFoods);
  const burned = burnedOn(today, s.cardio, s.strength);
  const budget = s.goals.kcal + (s.settings.addExerciseKcal ? burned : 0);
  const remaining = Math.round(budget - totals.kcal);

  const streak = currentStreak(activeDays(s));
  const sleepToday = s.sleep.find((x) => x.date === today);
  const lastSleep = sleepToday ?? s.sleep[0];
  const water = s.water[today] ?? 0;
  const weekWorkouts = workoutsInWeek(s, thisWeekStart());
  const todaysWorkouts = s.cardio.filter((c) => c.date === today).length + s.strength.filter((w) => w.date === today).length;

  const weights = [...s.weights].reverse().slice(-30).map((w) => w.kg);
  // Veränderung über (bis zu) die letzten 30 Tage
  const ref = s.weights.find((w) => daysBetween(w.date, today) >= 30) ?? s.weights[s.weights.length - 1];
  const weightDelta = ref ? s.weights[0].kg - ref.kg : 0;
  const weightDays = ref ? daysBetween(ref.date, s.weights[0].date) : 0;

  const byDay = useMemo(() => totalsByDay(s.foods), [s.foods]);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    return { key: d, label: `${weekdayShort(d)} ${fmtInt(byDay.get(d)?.kcal ?? 0)} kcal`, value: byDay.get(d)?.kcal ?? 0, highlight: d === today };
  });

  const meal = mealForNow();
  const glass = glassSize(s.settings);
  const extras = trackedNutrients(s.settings);

  return (
    <div className="screen">
      <header className="home-head">
        <div>
          <p className="screen-sub">{formatLong(today)}</p>
          <h1 className="large-title">
            {greeting()}, {profile.name}
          </h1>
        </div>
        {streak > 0 && (
          <button className="streak glass" onClick={() => setTab('achievements')} aria-label={`${streak} Tage in Folge aktiv`}>
            <Icon name="fire" size={17} />
            <span className="num">{streak}</span>
          </button>
        )}
      </header>

      {/* Energie */}
      <button className="energy glass card" onClick={() => setTab('nutrition')}>
        <div className="energy-top">
          <div className="energy-main">
            <Counter value={Math.abs(remaining)} locale="de-DE" fontSize={54} fontWeight={700} motionBlur={false} intro={intro} className="energy-counter" />
            <span className="energy-label">{remaining >= 0 ? 'kcal übrig' : 'kcal über dem Ziel'}</span>
          </div>
          <dl className="energy-facts">
            <div>
              <dt>Gegessen</dt>
              <dd className="num">{fmtInt(totals.kcal)}</dd>
            </div>
            <div>
              <dt>Training</dt>
              <dd className="num">{fmtInt(burned)}</dd>
            </div>
            <div>
              <dt>Ziel</dt>
              <dd className="num">{fmtInt(budget)}</dd>
            </div>
          </dl>
        </div>
        <MacroBar protein={totals.protein} carbs={totals.carbs} fat={totals.fat} goalKcal={budget} />
        <div className="macro-legend">
          <MacroStat label="Protein" color="var(--protein)" value={totals.protein} goal={s.goals.protein} />
          <MacroStat label="Kohlenhydrate" color="var(--carbs)" value={totals.carbs} goal={s.goals.carbs} />
          <MacroStat label="Fett" color="var(--fat)" value={totals.fat} goal={s.goals.fat} />
        </div>
        <ExtraNutrients list={extras} totals={totals} goals={s.goals} variant="compact" />
      </button>

      <div className="quick">
        <button className="quick-btn glass" onClick={() => open({ kind: 'food-add', date: today, meal })}>
          <Icon name="cutlery" size={20} />
          <span>Essen</span>
        </button>
        <button className="quick-btn glass" onClick={() => open({ kind: 'scanner', date: today, meal })}>
          <Icon name="scanner" size={20} />
          <span>Scannen</span>
        </button>
        <button className="quick-btn glass" onClick={() => open({ kind: 'fitness-add' })}>
          <Icon name="dumbbel" size={20} />
          <span>Training</span>
        </button>
      </div>

      <button className="coach-entry glass" onClick={() => open({ kind: 'coach' })}>
        <span className="coach-avatar">
          <Icon name="ai" size={20} />
        </span>
        <span className="coach-entry-main">
          <span className="coach-entry-title">Dein Coach</span>
          <span className="coach-entry-sub">Frag etwas oder schick ein Foto vom Essen</span>
        </span>
        <ChevronRight size={18} className="coach-entry-chev" />
      </button>

      <PlannedCard />

      <ForYou today={today} meal={meal} />

      <MealIdeas />

      {/* Tagesverlauf */}
      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Dein Tag</h2>
        </div>
        <div className="glass card">
          <DayTimeline
            sleep={sleepToday}
            foods={todayFoods}
            cardio={s.cardio.filter((c) => c.date === today)}
            strength={s.strength.filter((w) => w.date === today)}
            isToday
          />
        </div>
      </section>

      {/* Kacheln */}
      <section className="section tiles">
        <button className="tile glass" onClick={() => open({ kind: 'sleep' })}>
          <span className="tile-head" style={{ color: 'var(--sleep)' }}>
            <Icon name="bed" size={18} /> Schlaf
          </span>
          {lastSleep ? (
            <>
              <span className="tile-value num">{fmtHoursMin(lastSleep.hours)}</span>
              <span className="tile-sub">
                {sleepToday ? 'Letzte Nacht' : 'Zuletzt eingetragen'}, Ziel {fmt1(s.goals.sleepHours)} h
              </span>
              <span className="bar tile-bar" style={{ color: 'var(--sleep)' }}>
                <span style={{ width: `${Math.min(100, (lastSleep.hours / s.goals.sleepHours) * 100)}%` }} />
              </span>
            </>
          ) : (
            <>
              <span className="tile-value tile-empty">Eintragen</span>
              <span className="tile-sub">Wann bist du ins Bett?</span>
            </>
          )}
        </button>

        <div className="tile glass water">
          <WaterTank ml={water} goal={s.goals.waterMl} />
          {/* Steht die Überschrift im Wasser, wird sie weiß, damit sie lesbar bleibt */}
          <span className="tile-head" style={{ color: water / s.goals.waterMl >= 0.7 ? 'var(--ink)' : 'var(--water)' }}>
            <Icon name="drop" size={18} /> Wasser
          </span>
          <span className="tile-value num">{fmt1(water / 1000)} l</span>
          <span className="tile-sub">von {fmt1(s.goals.waterMl / 1000)} l</span>
          <div className="water-actions">
            <button className="icon-btn plain" aria-label={`${glass} ml entfernen`} onClick={() => s.addWater(today, -glass)} disabled={water <= 0}>
              <Minus size={18} />
            </button>
            <button className="icon-btn accent" aria-label={`${glass} ml hinzufügen`} onClick={() => s.addWater(today, glass)}>
              <Plus size={18} />
            </button>
          </div>
        </div>

        <button className="tile glass" onClick={() => setTab('fitness')}>
          <span className="tile-head" style={{ color: 'var(--move)' }}>
            <Icon name="dumbbel" size={18} /> Training
          </span>
          <span className="tile-value num">
            {weekWorkouts}
            <small> / {s.goals.workoutsPerWeek}</small>
          </span>
          <span className="tile-sub">{todaysWorkouts ? `Heute ${todaysWorkouts}× trainiert` : 'diese Woche'}</span>
          <span className="tile-pips" aria-hidden="true">
            {Array.from({ length: Math.max(s.goals.workoutsPerWeek, weekWorkouts) }, (_, i) => (
              <i key={i} className={i < weekWorkouts ? 'on' : ''} />
            ))}
          </span>
        </button>

        <button className="tile glass" onClick={() => open({ kind: 'weight' })}>
          <span className="tile-head" style={{ color: 'var(--weight)' }}>
            <Icon name="balance" size={18} /> Gewicht
          </span>
          <span className="tile-value num">
            {fmt1(profile.weightKg)}
            <small> kg</small>
          </span>
          <span className="tile-sub">
            {s.weights.length > 1 && weightDays > 0
              ? `${weightDelta > 0 ? '+' : weightDelta < 0 ? '−' : '±'}${fmt1(Math.abs(weightDelta))} kg in ${weightDays} Tagen`
              : 'Tippe zum Eintragen'}
          </span>
          {weights.length > 1 && <Sparkline values={weights} color="var(--weight)" height={30} />}
        </button>
      </section>

      <BurnCard />

      <GoalCard />

      {/* Woche */}
      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Kalorien, letzte 7 Tage</h2>
          <button className="section-action" onClick={() => setTab('nutrition')}>
            Details <ChevronRight size={14} style={{ verticalAlign: '-2px' }} />
          </button>
        </div>
        <div className="glass card">
          <DayBars data={week} goal={s.goals.kcal} color="var(--kcal)" format={(v) => `${fmtInt(v)} kcal`} goalLabel={`Gestrichelt: Ziel ${fmtInt(s.goals.kcal)} kcal`} />
        </div>
      </section>
    </div>
  );
}

function MacroStat({ label, color, value, goal }: { label: string; color: string; value: number; goal: number }) {
  return (
    <div className="macro-stat">
      <span className="macro-stat-label">
        <i className="dot" style={{ color }} />
        {label}
      </span>
      <span className="num macro-stat-value">
        {fmtInt(value)}
        <span className="faint"> / {fmtInt(goal)} g</span>
      </span>
    </div>
  );
}
