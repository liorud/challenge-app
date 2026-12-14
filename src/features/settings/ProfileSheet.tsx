import { ChevronRight } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { useState } from 'react';
import { Field, NumberInput, Segmented, TextInput } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { ACTIVITY, calcGoals, DIET, EXPERIENCE, FAVORITE_OPTIONS, GOAL, targetOk, tdee, toggleIn, TRAINING_LABEL } from '../../lib/calc';
import { fmt1, fmt2, fmtInt } from '../../lib/format';
import type { ActivityLevel, Diet, Experience, GoalType, Sex, TrainingKind } from '../../lib/types';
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
  const [bodyFat, setBodyFat] = useState<number | undefined>(p.bodyFatPct);
  const [activity, setActivity] = useState<ActivityLevel>(p.activity);
  const [goal, setGoal] = useState<GoalType>(p.goal);
  const [pace, setPace] = useState(p.pace || 0.5);
  const [target, setTarget] = useState<number | undefined>(p.targetWeightKg);
  const [experience, setExperience] = useState<Experience>(p.experience ?? 'beginner');
  const [favorites, setFavorites] = useState<TrainingKind[]>(p.favorites ?? []);
  const [diet, setDiet] = useState<Diet>(p.diet ?? 'omnivore');
  const [learned, setLearned] = useState(p.tdeeMeasured);

  const bodyFatOk = bodyFat === undefined || (bodyFat >= 4 && bodyFat <= 60);
  const targetValid = targetOk(goal, p.weightKg, target);
  const valid = name.trim() && age && age >= 12 && age <= 100 && height && height >= 120 && height <= 230 && bodyFatOk && targetValid;
  const draft = valid
    ? {
        ...p,
        name: name.trim(),
        sex,
        age: age!,
        heightCm: height!,
        bodyFatPct: bodyFat,
        activity,
        goal,
        pace: goal === 'lose' || goal === 'gain' ? pace : 0,
        targetWeightKg: goal === 'maintain' ? undefined : target,
        experience,
        favorites,
        diet,
        tdeeMeasured: learned
      }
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

        <Field label="Körperfett (optional)" hint={bodyFatOk ? 'Macht Grundumsatz und Protein genauer.' : 'Bitte einen Wert zwischen 4 und 60 % eingeben.'}>
          <NumberInput value={bodyFat} onChange={setBodyFat} unit="%" decimal placeholder="unbekannt" />
        </Field>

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
          <div className="chips wrap">
            {(Object.keys(GOAL) as GoalType[]).map((g) => (
              <button key={g} className="chip" aria-pressed={g === goal} onClick={() => setGoal(g)}>
                {GOAL[g].short}
              </button>
            ))}
          </div>
        </Field>
        <p className="hint-text">{GOAL[goal].hint}</p>
        {goal !== 'maintain' && (
          <div className="grid-2">
            {(goal === 'lose' || goal === 'gain') && (
              <Field label="Tempo pro Woche">
                <Segmented
                  value={String(pace)}
                  onChange={(v) => setPace(Number(v))}
                  options={(goal === 'lose' ? [0.25, 0.5, 0.75] : [0.25, 0.5]).map((x) => ({ value: String(x), label: fmt2(x) }))}
                />
              </Field>
            )}
            <Field label="Zielgewicht" hint={!targetValid ? (goal === 'gain' ? 'Muss über deinem Gewicht liegen.' : 'Muss unter deinem Gewicht liegen.') : undefined}>
              <NumberInput value={target} onChange={setTarget} unit="kg" decimal placeholder="optional" />
            </Field>
          </div>
        )}

        <Field label="Trainingserfahrung">
          <div className="chips wrap">
            {(Object.keys(EXPERIENCE) as Experience[]).map((x) => (
              <button key={x} className="chip" aria-pressed={x === experience} onClick={() => setExperience(x)}>
                {EXPERIENCE[x].label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Lieblingstrainings">
          <div className="chips wrap">
            {FAVORITE_OPTIONS.map((t) => (
              <button key={t} className="chip" aria-pressed={favorites.includes(t)} onClick={() => setFavorites((f) => toggleIn(f, t))}>
                {TRAINING_LABEL[t]}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Ernährungsweise">
          <Segmented value={diet} onChange={setDiet} options={(Object.keys(DIET) as Diet[]).map((x) => ({ value: x, label: DIET[x] }))} />
        </Field>

        {learned && (
          <div className="list glass">
            <div className="row">
              <span className="row-main">
                <span className="row-title">Verbrauch aus deinen Daten</span>
                <span className="row-sub wrap">
                  Die App rechnet mit {fmtInt(learned)} kcal statt mit der Formel ({fmtInt(tdee(draft ?? p))} kcal).
                </span>
              </span>
              <button className="link-btn small" onClick={() => setLearned(undefined)}>
                Formel nutzen
              </button>
            </div>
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
