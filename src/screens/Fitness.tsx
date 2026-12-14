import { Plus } from 'lucide-react';
import { Icon } from '../components/Icon';
import { useMemo, useState } from 'react';
import { DayBars } from '../components/Charts';
import { Segmented } from '../components/Form';
import { CardioIcon } from '../features/fitness/CardioIcon';
import { CARDIO } from '../lib/calc';
import { addDays, relativeDay, startOfWeek, todayKey, formatDayMonth } from '../lib/date';
import { fmt1, fmtDuration, fmtInt, fmtMinutes, fmtPace, plural } from '../lib/format';
import { doneSets, exerciseRecords, strengthVolume, thisWeekStart } from '../lib/stats';
import type { CardioEntry, StrengthWorkout } from '../lib/types';
import { useStore } from '../store/useStore';
import { useUI } from '../store/useUI';

type Filter = 'all' | 'cardio' | 'strength';
type Item = { kind: 'cardio'; e: CardioEntry } | { kind: 'strength'; e: StrengthWorkout };

export function Fitness() {
  const { cardio, strength, goals } = useStore();
  const open = useUI((s) => s.open);
  const [filter, setFilter] = useState<Filter>('all');
  const [metric, setMetric] = useState<'km' | 'min'>('km');

  const weekStart = thisWeekStart();
  const inWeek = (d: string) => d >= weekStart && d < addDays(weekStart, 7);
  const wCardio = cardio.filter((c) => inWeek(c.date));
  const wStrength = strength.filter((w) => inWeek(w.date));
  const week = {
    count: wCardio.length + wStrength.length,
    km: wCardio.reduce((s, c) => s + (c.distanceKm ?? 0), 0),
    min: wCardio.reduce((s, c) => s + c.durationMin, 0) + wStrength.reduce((s, w) => s + w.durationMin, 0),
    kcal: wCardio.reduce((s, c) => s + c.kcal, 0) + wStrength.reduce((s, w) => s + w.kcal, 0)
  };

  // Letzte 8 Wochen
  const weeks = useMemo(() => {
    const current = startOfWeek(todayKey());
    return Array.from({ length: 8 }, (_, i) => {
      const ws = addDays(current, (i - 7) * 7);
      const we = addDays(ws, 7);
      const c = cardio.filter((x) => x.date >= ws && x.date < we);
      const s = strength.filter((x) => x.date >= ws && x.date < we);
      const value =
        metric === 'km'
          ? c.reduce((a, x) => a + (x.distanceKm ?? 0), 0)
          : c.reduce((a, x) => a + x.durationMin, 0) + s.reduce((a, x) => a + x.durationMin, 0);
      return { key: ws, label: `${formatDayMonth(ws)} ${metric === 'km' ? `${fmt1(value)} km` : fmtMinutes(value)}`, value, highlight: ws === current };
    });
  }, [cardio, strength, metric]);

  const items: Item[] = useMemo(() => {
    const all: Item[] = [
      ...(filter !== 'strength' ? cardio.map((e) => ({ kind: 'cardio' as const, e })) : []),
      ...(filter !== 'cardio' ? strength.map((e) => ({ kind: 'strength' as const, e })) : [])
    ];
    return all.sort((a, b) => (b.e.date + b.e.time).localeCompare(a.e.date + a.e.time));
  }, [cardio, strength, filter]);

  const grouped = useMemo(() => {
    const map = new Map<string, Item[]>();
    items.slice(0, 60).forEach((it) => map.set(it.e.date, [...(map.get(it.e.date) ?? []), it]));
    return [...map.entries()];
  }, [items]);

  const records = useMemo(() => exerciseRecords(strength).slice(0, 5), [strength]);
  const runs = cardio.filter((c) => c.type === 'run' && c.distanceKm);
  const longestRun = runs.reduce<CardioEntry | null>((b, r) => (!b || (r.distanceKm ?? 0) > (b.distanceKm ?? 0) ? r : b), null);
  const fastestRun = runs
    .filter((r) => (r.distanceKm ?? 0) >= 3)
    .reduce<CardioEntry | null>((b, r) => (!b || r.durationMin / r.distanceKm! < b.durationMin / b.distanceKm! ? r : b), null);

  return (
    <div className="screen">
      <header className="screen-head">
        <h1 className="large-title">Fitness</h1>
        <button className="icon-btn accent" aria-label="Training eintragen" onClick={() => open({ kind: 'fitness-add' })}>
          <Plus size={22} />
        </button>
      </header>

      <div className="glass card">
        <div className="week-head">
          <h2 className="card-title">Diese Woche</h2>
          <span className="badge">
            <span className="num">{week.count}</span>
            <span>von {goals.workoutsPerWeek} Trainings</span>
          </span>
        </div>
        <dl className="week-stats">
          <div>
            <dt>Distanz</dt>
            <dd className="num">{fmt1(week.km)} km</dd>
          </div>
          <div>
            <dt>Zeit</dt>
            <dd className="num">{fmtMinutes(week.min)}</dd>
          </div>
          <div>
            <dt>Verbrannt</dt>
            <dd className="num">{fmtInt(week.kcal)} kcal</dd>
          </div>
        </dl>
        <div className="divider" />
        <div className="chart-head">
          <span className="muted">Letzte 8 Wochen</span>
          <Segmented
            value={metric}
            onChange={setMetric}
            options={[
              { value: 'km', label: 'km' },
              { value: 'min', label: 'Zeit' }
            ]}
            ariaLabel="Messgröße"
          />
        </div>
        <DayBars data={weeks} color="var(--move)" format={(v) => (metric === 'km' ? `${fmt1(v)} km` : fmtMinutes(v))} height={100} goalLabel="Tippe auf eine Woche" />
      </div>

      {(longestRun || records.length > 0) && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Bestleistungen</h2>
          </div>
          <div className="records">
            {longestRun && (
              <div className="record glass">
                <span className="faint">Längster Lauf</span>
                <strong className="num">{fmt1(longestRun.distanceKm!)} km</strong>
                <span className="faint">{relativeDay(longestRun.date)}</span>
              </div>
            )}
            {fastestRun && (
              <div className="record glass">
                <span className="faint">Schnellste Pace</span>
                <strong className="num">{fmtPace(fastestRun.durationMin, fastestRun.distanceKm!)} /km</strong>
                <span className="faint">{fmt1(fastestRun.distanceKm!)} km</span>
              </div>
            )}
            {records.map((r) => (
              <div className="record glass" key={r.name}>
                <span className="faint">{r.name}</span>
                <strong className="num">
                  {fmt1(r.weight)} kg × {r.reps}
                </strong>
                <span className="faint">≈ {fmtInt(r.orm)} kg 1RM</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Verlauf</h2>
        </div>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Alle' },
            { value: 'cardio', label: 'Cardio' },
            { value: 'strength', label: 'Kraft' }
          ]}
          ariaLabel="Filter"
        />
        {grouped.length === 0 ? (
          <div className="empty glass card" style={{ marginTop: 12 }}>
            <Icon name="dumbbel" size={30} />
            <p>Noch kein Training eingetragen. Leg mit deinem ersten Lauf oder Krafttraining los.</p>
            <button className="btn btn-primary btn-small" onClick={() => open({ kind: 'fitness-add' })}>
              Training eintragen
            </button>
          </div>
        ) : (
          grouped.map(([date, list]) => (
            <div key={date} className="day-group">
              <h3 className="group-label">{relativeDay(date)}</h3>
              <div className="list glass">
                {list.map((it) =>
                  it.kind === 'cardio' ? (
                    <button key={it.e.id} className="row" onClick={() => open({ kind: 'cardio', entry: it.e })}>
                      <span className="row-icon" style={{ color: 'var(--move)' }}>
                        <CardioIcon type={it.e.type} />
                      </span>
                      <span className="row-main">
                        <span className="row-title">
                          {CARDIO[it.e.type].label}
                          {it.e.distanceKm ? `, ${fmt1(it.e.distanceKm)} km` : ''}
                        </span>
                        <span className="row-sub">
                          {fmtDuration(it.e.durationMin)}
                          {it.e.distanceKm && it.e.type !== 'bike' ? `, ${fmtPace(it.e.durationMin, it.e.distanceKm)} /km` : ''}
                          {it.e.distanceKm && it.e.type === 'bike' ? `, ${fmt1(it.e.distanceKm / (it.e.durationMin / 60))} km/h` : ''}
                        </span>
                      </span>
                      <span className="row-end num">{fmtInt(it.e.kcal)} kcal</span>
                    </button>
                  ) : (
                    <button key={it.e.id} className="row" onClick={() => open({ kind: 'strength', workout: it.e })}>
                      <span className="row-icon" style={{ color: 'var(--move)' }}>
                        <Icon name="dumbbel" size={19} />
                      </span>
                      <span className="row-main">
                        <span className="row-title">{it.e.name}</span>
                        <span className="row-sub">
                          {plural(it.e.exercises.length, 'Übung', 'Übungen')}, {plural(doneSets(it.e), 'Satz', 'Sätze')}, {fmtInt(strengthVolume(it.e))} kg
                        </span>
                      </span>
                      <span className="row-end num">{fmtMinutes(it.e.durationMin)}</span>
                    </button>
                  )
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
