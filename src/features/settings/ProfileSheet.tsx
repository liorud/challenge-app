import { ChevronRight } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { useState } from 'react';
import { Field, NumberInput, Segmented, TextInput } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { ACTIVITY, calcGoals, GOAL } from '../../lib/calc';
import { fmt1, fmt2, fmtInt } from '../../lib/format';
import type { ActivityLevel, GoalType, Sex } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

export function ProfileSheet() {
  const { profile, updateProfile, autoGoals, goals } = useStore();
  const { close, open, toast } = useUI();
  const p = profile!;
  const [name, setName] = useState(p.name);
  const [sex, setSex] = useState<Sex>(p.sex);
  const [age, setAge] = useState<number | undefined>(p.age);
  const [height, setHeight] = useState<number | undefined>(p.heightCm);
  const [activity, setActivity] = useState<ActivityLevel>(p.activity);
  const [goal, setGoal] = useState<GoalType>(p.goal);
  const [pace, setPace] = useState(p.pace || 0.5);
  const [target, setTarget] = useState<number | undefined>(p.targetWeightKg);

  const valid = name.trim() && age && age >= 12 && age <= 100 && height && height >= 120 && height <= 230;
  const draft = valid
    ? { ...p, name: name.trim(), sex, age: age!, heightCm: height!, activity, goal, pace: goal === 'maintain' ? 0 : pace, targetWeightKg: goal === 'maintain' ? undefined : target }
    : null;
  const preview = draft ? calcGoals(draft, goals) : null;

  const save = () => {
    if (!draft) return;
    updateProfile(draft);
    toast({ title: 'Profil gespeichert', body: autoGoals ? 'Deine Ziele wurden neu berechnet.' : undefined });
    close();
  };

  return (
    <Sheet
      title="Profil"
      onClose={close}
      tall
      action={
        <button className="link-btn" onClick={save} disabled={!valid}>
          Sichern
        </button>
      }
      footer={
        <button className="btn btn-primary btn-block" onClick={save} disabled={!valid}>
          Profil speichern
        </button>
      }
    >
      <div className="stack">
        <Field label="Name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Geschlecht">
          <Segmented value={sex} onChange={setSex} options={[{ value: 'male', label: 'Männlich' }, { value: 'female', label: 'Weiblich' }]} />
        </Field>
        <div className="grid-2">
          <Field label="Alter">
            <NumberInput value={age} onChange={setAge} unit="Jahre" />
          </Field>
          <Field label="Größe">
            <NumberInput value={height} onChange={setHeight} unit="cm" />
          </Field>
        </div>

        <div className="list glass">
          <button className="row" onClick={() => open({ kind: 'weight' })}>
            <span className="row-icon" style={{ color: 'var(--weight)' }}>
              <Icon name="balance" size={18} />
            </span>
            <span className="row-main">
              <span className="row-title">Gewicht</span>
              <span className="row-sub">Über die Gewichtskurve eintragen</span>
            </span>
            <span className="row-end num">{fmt1(p.weightKg)} kg</span>
            <ChevronRight size={18} className="faint" />
          </button>
        </div>

        <Field label="Aktivität">
          <div className="chips wrap">
            {(Object.keys(ACTIVITY) as ActivityLevel[]).map((a) => (
              <button key={a} className="chip" aria-pressed={a === activity} onClick={() => setActivity(a)}>
                {ACTIVITY[a].label}
              </button>
            ))}
          </div>
        </Field>
        <p className="hint-text">{ACTIVITY[activity].hint}</p>

        <Field label="Ziel">
          <Segmented
            value={goal}
            onChange={setGoal}
            options={(Object.keys(GOAL) as GoalType[]).map((g) => ({ value: g, label: g === 'maintain' ? 'Halten' : g === 'lose' ? 'Abnehmen' : 'Aufbauen' }))}
          />
        </Field>
        {goal !== 'maintain' && (
          <div className="grid-2">
            <Field label="Tempo pro Woche">
              <Segmented
                value={String(pace)}
                onChange={(v) => setPace(Number(v))}
                options={(goal === 'lose' ? [0.25, 0.5, 0.75] : [0.25, 0.5]).map((x) => ({ value: String(x), label: fmt2(x) }))}
              />
            </Field>
            <Field label="Zielgewicht">
              <NumberInput value={target} onChange={setTarget} unit="kg" decimal placeholder="optional" />
            </Field>
          </div>
        )}

        {preview && autoGoals && (
          <div className="glass card preview">
            <span className="muted">Neues Tagesziel</span>
            <strong className="num">{fmtInt(preview.kcal)} kcal</strong>
            <span className="faint num">
              {fmtInt(preview.protein)} g Protein, {fmtInt(preview.carbs)} g Kohlenhydrate, {fmtInt(preview.fat)} g Fett
            </span>
          </div>
        )}
        {!autoGoals && <p className="hint-text">Deine Ziele sind manuell gesetzt und ändern sich nicht automatisch.</p>}
      </div>
    </Sheet>
  );
}
