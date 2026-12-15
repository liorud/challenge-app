import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Field, NumberInput, Stepper } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { calcGoals } from '../../lib/calc';
import { EXTRA, trackedNutrients } from '../../lib/nutrients';
import type { ExtraNutrient } from '../../lib/types';
import { fmt1, fmtInt } from '../../lib/format';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

export function GoalsSheet() {
  const { goals, setGoals, resetGoalsToAuto, autoGoals, profile, settings } = useStore();
  const tracked = trackedNutrients(settings);
  const { close, toast } = useUI();
  const [kcal, setKcal] = useState<number | undefined>(goals.kcal);
  const [protein, setProtein] = useState<number | undefined>(goals.protein);
  const [carbs, setCarbs] = useState<number | undefined>(goals.carbs);
  const [fat, setFat] = useState<number | undefined>(goals.fat);
  const [water, setWater] = useState<number | undefined>(goals.waterMl / 1000);
  const [sleep, setSleep] = useState(goals.sleepHours);
  const [workouts, setWorkouts] = useState(goals.workoutsPerWeek);
  const [extra, setExtra] = useState<Record<ExtraNutrient, number | undefined>>({
    fiber: goals.fiber,
    sugar: goals.sugar,
    satFat: goals.satFat,
    salt: goals.salt,
    potassium: goals.potassium
  });
  const extraChanged = tracked.some((n) => extra[n] !== goals[n]);

  const macroKcal = (protein ?? 0) * 4 + (carbs ?? 0) * 4 + (fat ?? 0) * 9;
  const auto = profile ? calcGoals(profile, goals) : null;
  const valid = (kcal ?? 0) >= 800 && (water ?? 0) > 0 && tracked.every((n) => (extra[n] ?? 0) > 0);

  const nutritionChanged =
    kcal !== goals.kcal || protein !== goals.protein || carbs !== goals.carbs || fat !== goals.fat || Math.round((water ?? 0) * 1000) !== goals.waterMl;

  const save = () => {
    if (!valid) return;
    setGoals(
      {
        ...(nutritionChanged ? { kcal: kcal!, protein: protein ?? 0, carbs: carbs ?? 0, fat: fat ?? 0, waterMl: Math.round(water! * 1000) } : {}),
        ...(extraChanged ? Object.fromEntries(tracked.map((n) => [n, extra[n]!])) : {}),
        sleepHours: sleep,
        workoutsPerWeek: workouts
      },
      true
    );
    toast({ title: 'Ziele gespeichert' });
    close();
  };

  return (
    <Sheet
      title="Ziele"
      onClose={close}
      tall
      action={
        <button className="link-btn" onClick={save} disabled={!valid}>
          Sichern
        </button>
      }
      footer={
        <button className="btn btn-primary btn-block" onClick={save} disabled={!valid}>
          Ziele speichern
        </button>
      }
    >
      <div className="stack">
        <p className="hint-text">
          {autoGoals
            ? 'Deine Ernährungsziele werden aus deinem Profil berechnet. Wenn du sie hier änderst, bleiben sie fest.'
            : 'Deine Ernährungsziele sind manuell gesetzt.'}
        </p>

        <Field label="Kalorien pro Tag">
          <NumberInput value={kcal} onChange={setKcal} unit="kcal" big />
        </Field>
        <div className="grid-3">
          <Field label="Protein">
            <NumberInput value={protein} onChange={setProtein} unit="g" />
          </Field>
          <Field label="Kohlenh.">
            <NumberInput value={carbs} onChange={setCarbs} unit="g" />
          </Field>
          <Field label="Fett">
            <NumberInput value={fat} onChange={setFat} unit="g" />
          </Field>
        </div>
        <p className={`hint-text ${Math.abs(macroKcal - (kcal ?? 0)) > 100 ? 'warn' : ''}`}>
          Deine Makros ergeben <span className="num">{fmtInt(macroKcal)}</span> kcal
          {Math.abs(macroKcal - (kcal ?? 0)) > 100 ? ', das weicht deutlich von deinem Kalorienziel ab.' : '.'}
        </p>

        {tracked.length > 0 && (
          <div className="grid-2">
            {tracked.map((n) => (
              <Field key={n} label={`${EXTRA[n].short}, ${EXTRA[n].kind === 'min' ? 'mind.' : 'max.'}`}>
                <NumberInput value={extra[n]} onChange={(v) => setExtra((x) => ({ ...x, [n]: v }))} unit={EXTRA[n].unit} decimal={EXTRA[n].decimals > 0} />
              </Field>
            ))}
          </div>
        )}
        {tracked.includes('sugar') && (
          <p className="hint-text">
            Zucker zählt wie bei der WHO nur freien Zucker: zugesetzten Zucker, Saft und Honig. Der aus Obst, Gemüse und Milch zählt nicht. Empfohlen
            sind höchstens 50 g am Tag, ideal unter 25 g.
          </p>
        )}

        <Field label="Wasser pro Tag">
          <NumberInput value={water} onChange={setWater} unit="Liter" decimal />
        </Field>

        <div className="list glass">
          <div className="row">
            <span className="row-main">
              <span className="row-title">Schlaf pro Nacht</span>
            </span>
            <Stepper value={sleep} onChange={setSleep} step={0.5} min={4} max={12} format={(v) => `${fmt1(v)} h`} label="Schlafziel" />
          </div>
          <div className="row">
            <span className="row-main">
              <span className="row-title">Trainings pro Woche</span>
            </span>
            <Stepper value={workouts} onChange={setWorkouts} min={1} max={14} label="Trainingsziel" />
          </div>
        </div>

        {!autoGoals && auto && (
          <button
            className="btn btn-glass glass btn-block"
            onClick={() => {
              resetGoalsToAuto();
              toast({ title: 'Ziele neu berechnet', body: `${fmtInt(auto.kcal)} kcal pro Tag` });
              close();
            }}
          >
            <RotateCcw size={17} /> Automatisch berechnen ({fmtInt(auto.kcal)} kcal)
          </button>
        )}
      </div>
    </Sheet>
  );
}
