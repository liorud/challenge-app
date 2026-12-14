import { Check, ChevronLeft, Plus, Search, X } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { useMemo, useState } from 'react';
import { Field, NumberInput, TextInput } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { strengthKcal } from '../../lib/calc';
import { minutesToTime, nowTime, relativeDay, timeToMinutes, todayKey, uid } from '../../lib/date';
import { EXERCISE_GROUPS } from '../../lib/exercises';
import { fmt1, fmtInt } from '../../lib/format';
import { progressSets } from '../../lib/progression';
import { lastExercise } from '../../lib/stats';
import type { StrengthExercise, StrengthSet, StrengthWorkout } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

const copyExercises = (ex: StrengthExercise[], keepDone: boolean): StrengthExercise[] =>
  ex.map((e) => ({ id: uid(), name: e.name, sets: e.sets.map((s) => ({ ...s, id: uid(), done: keepDone ? s.done : false })) }));

/** Sätze fürs neue Training: vom letzten Mal, mit der vorgeschlagenen Steigerung */
const nextSets = (history: StrengthWorkout[], name: string, fallback?: StrengthSet[]): StrengthSet[] => {
  const prev = lastExercise(history, name);
  const base = prev ? progressSets(prev.sets).sets : fallback?.map((s) => ({ reps: s.reps, weight: s.weight }));
  return (base ?? [10, 10, 10].map((reps) => ({ reps, weight: 0 }))).map((s) => ({ id: uid(), reps: s.reps, weight: s.weight, done: false }));
};

export function StrengthSheet({ workout, template }: { workout?: StrengthWorkout; template?: StrengthWorkout }) {
  const { saveStrength, removeStrength, strength, profile, customExercises, addCustomExercise } = useStore();
  const { close, toast } = useUI();

  const [name, setName] = useState(workout?.name ?? template?.name ?? '');
  const [date, setDate] = useState(workout?.date ?? todayKey());
  const [time, setTime] = useState<string | null>(workout?.time ?? null);
  const [duration, setDuration] = useState<number | undefined>(workout?.durationMin ?? template?.durationMin ?? 60);
  const [exercises, setExercises] = useState<StrengthExercise[]>(() =>
    workout
      ? copyExercises(workout.exercises, true)
      : template
        ? template.exercises.map((e) => ({ id: uid(), name: e.name, sets: nextSets(strength, e.name, e.sets) }))
        : []
  );
  const [picking, setPicking] = useState(false);

  const updateSet = (exId: string, setId: string, patch: Partial<StrengthSet>) =>
    setExercises((xs) =>
      xs.map((e) => {
        if (e.id !== exId) return e;
        const idx = e.sets.findIndex((s) => s.id === setId);
        return {
          ...e,
          sets: e.sets.map((s, i) => {
            if (i === idx) return { ...s, ...patch };
            // Noch leere Folgesätze übernehmen das neue Gewicht
            if (i > idx && patch.weight !== undefined && s.weight === 0 && !s.done) return { ...s, weight: patch.weight };
            return s;
          })
        };
      })
    );

  const addSet = (exId: string) =>
    setExercises((xs) =>
      xs.map((e) => {
        if (e.id !== exId) return e;
        const last = e.sets[e.sets.length - 1];
        return { ...e, sets: [...e.sets, { id: uid(), reps: last?.reps ?? 10, weight: last?.weight ?? 0, done: false }] };
      })
    );

  const removeSet = (exId: string, setId: string) =>
    setExercises((xs) => xs.map((e) => (e.id === exId ? { ...e, sets: e.sets.filter((s) => s.id !== setId) } : e)));

  const addExercise = (exName: string) => {
    const history = workout ? strength.filter((w) => w.id !== workout.id) : strength;
    setExercises((xs) => [...xs, { id: uid(), name: exName, sets: nextSets(history, exName) }]);
    setPicking(false);
  };

  const startTime = time ?? minutesToTime(timeToMinutes(nowTime()) - (duration ?? 0));
  const allSets = exercises.flatMap((e) => e.sets);
  const anyDone = allSets.some((s) => s.done);
  // Wenn nichts abgehakt ist, wurde das Training nachträglich eingetragen: dann zählen alle Sätze
  const counted = allSets.filter((s) => (anyDone ? s.done : s.reps > 0));
  const volume = counted.reduce((sum, s) => sum + s.reps * s.weight, 0);
  const valid = exercises.length > 0 && (duration ?? 0) > 0;

  const save = () => {
    if (!valid) return;
    const finalExercises = exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.reps > 0).map((s) => ({ ...s, done: anyDone ? s.done : true })) }))
      .filter((e) => e.sets.length);
    saveStrength({
      id: workout?.id,
      name: name.trim() || 'Krafttraining',
      date,
      time: startTime,
      durationMin: duration ?? 60,
      exercises: finalExercises,
      kcal: Math.round(strengthKcal(duration ?? 60, profile?.weightKg ?? 75))
    });
    toast({ title: workout ? 'Training aktualisiert' : 'Krafttraining gespeichert', body: `${counted.length} Sätze, ${fmtInt(volume)} kg Volumen` });
    close();
  };

  if (picking) {
    return (
      <Sheet
        title="Übung hinzufügen"
        onClose={close}
        tall
        action={
          <button className="link-btn" onClick={() => setPicking(false)}>
            Fertig
          </button>
        }
      >
        <ExercisePicker
          custom={customExercises}
          used={exercises.map((e) => e.name)}
          onPick={addExercise}
          onCreate={(n) => {
            addCustomExercise(n);
            addExercise(n);
          }}
          onBack={() => setPicking(false)}
        />
      </Sheet>
    );
  }

  return (
    <Sheet
      title={workout ? 'Training bearbeiten' : 'Krafttraining'}
      onClose={close}
      tall
      action={
        <button className="link-btn" onClick={save} disabled={!valid}>
          Sichern
        </button>
      }
      footer={
        <div className="strength-foot">
          <div className="strength-sum">
            <span className="num">{counted.length}</span> Sätze
            <span className="num">{fmtInt(volume)}</span> kg Volumen
          </div>
          <button className="btn btn-primary" onClick={save} disabled={!valid}>
            Training speichern
          </button>
        </div>
      }
    >
      <div className="stack">
        <Field label="Name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Oberkörper, Push, Beine" />
        </Field>
        <div className="strength-meta">
          <Field label="Datum">
            <div className="input-wrap">
              <input className="input" type="date" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </div>
          </Field>
          <Field label="Start">
            <div className="input-wrap">
              <input className="input num" type="time" value={startTime} onChange={(e) => e.target.value && setTime(e.target.value)} />
            </div>
          </Field>
          <Field label="Dauer">
            <NumberInput value={duration} onChange={setDuration} unit="min" />
          </Field>
        </div>

        {exercises.map((e) => {
          const prev = lastExercise(strength, e.name, workout?.id);
          const hint = !workout && prev ? progressSets(prev.sets).hint : null;
          return (
            <div key={e.id} className="exercise glass">
              <div className="exercise-head">
                <div>
                  <h3 className="exercise-name">{e.name}</h3>
                  {prev && (
                    <p className="exercise-prev">
                      Letztes Mal ({relativeDay(prev.date).toLowerCase()}): {prev.sets.map((s) => `${s.reps}×${fmt1(s.weight)}`).join(', ')} kg
                    </p>
                  )}
                  {hint && <p className="exercise-next">Heute vorgeschlagen: {hint}</p>}
                </div>
                <button className="icon-btn" aria-label={`${e.name} entfernen`} onClick={() => setExercises((xs) => xs.filter((x) => x.id !== e.id))}>
                  <Icon name="trash-bin" size={18} />
                </button>
              </div>
              <div className="sets">
                <div className="set set-labels" aria-hidden="true">
                  <span>Satz</span>
                  <span>kg</span>
                  <span>Wdh.</span>
                  <span />
                  <span />
                </div>
                {e.sets.map((s, i) => (
                  <div key={s.id} className={`set ${s.done ? 'done' : ''}`}>
                    <span className="set-no num">{i + 1}</span>
                    <NumberInput value={s.weight} onChange={(v) => updateSet(e.id, s.id, { weight: v ?? 0 })} decimal ariaLabel={`Satz ${i + 1} Gewicht`} />
                    <NumberInput value={s.reps} onChange={(v) => updateSet(e.id, s.id, { reps: v ?? 0 })} ariaLabel={`Satz ${i + 1} Wiederholungen`} />
                    <button
                      className={`set-check ${s.done ? 'on' : ''}`}
                      aria-pressed={s.done}
                      aria-label={`Satz ${i + 1} abhaken`}
                      onClick={() => updateSet(e.id, s.id, { done: !s.done })}
                    >
                      <Check size={17} strokeWidth={3} />
                    </button>
                    <button className="set-remove" aria-label={`Satz ${i + 1} entfernen`} onClick={() => removeSet(e.id, s.id)}>
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button className="btn btn-small btn-glass add-set" onClick={() => addSet(e.id)}>
                <Plus size={16} /> Satz
              </button>
            </div>
          );
        })}

        <button className="btn btn-glass glass btn-block" onClick={() => setPicking(true)}>
          <Plus size={18} /> Übung hinzufügen
        </button>
        {exercises.length > 0 && (
          <p className="hint-text">Abhaken ist optional. Wenn du keinen Satz abhakst, zählen alle eingetragenen Sätze.</p>
        )}

        {workout && (
          <button
            className="btn btn-danger btn-block"
            onClick={() => {
              removeStrength(workout.id);
              toast({ title: 'Training gelöscht' });
              close();
            }}
          >
            Training löschen
          </button>
        )}
      </div>
    </Sheet>
  );
}

function ExercisePicker({
  custom,
  used,
  onPick,
  onCreate,
  onBack
}: {
  custom: string[];
  used: string[];
  onPick: (n: string) => void;
  onCreate: (n: string) => void;
  onBack: () => void;
}) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const all = [...(custom.length ? [{ group: 'Eigene', items: custom }] : []), ...EXERCISE_GROUPS];
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.map((g) => ({ ...g, items: g.items.filter((i) => i.toLowerCase().includes(needle)) })).filter((g) => g.items.length);
  }, [q, custom]);
  const exact = groups.some((g) => g.items.some((i) => i.toLowerCase() === q.trim().toLowerCase()));

  return (
    <div className="stack">
      <button className="link-btn back-link" onClick={onBack}>
        <ChevronLeft size={18} /> Zurück zum Training
      </button>
      <div className="input-wrap search">
        <Search size={18} />
        <input className="input" placeholder="Übung suchen" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      {q.trim() && !exact && (
        <button className="btn btn-glass glass btn-block" onClick={() => onCreate(q.trim())}>
          <Plus size={18} /> „{q.trim()}“ als eigene Übung anlegen
        </button>
      )}
      {groups.map((g) => (
        <div key={g.group}>
          <h3 className="group-label">{g.group}</h3>
          <div className="list glass">
            {g.items.map((i) => (
              <button key={i} className="row" onClick={() => onPick(i)}>
                <span className="row-main">
                  <span className="row-title">{i}</span>
                </span>
                {used.includes(i) ? <Check size={18} className="faint" /> : <Plus size={18} className="faint" />}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
