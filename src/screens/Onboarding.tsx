import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Field, NumberInput, OptionCard, Segmented, Stepper, TextInput } from '../components/Form';
import {
  ACTIVITY,
  baseTdee,
  bmi,
  bmiLabel,
  bmr,
  bmrFormula,
  calcGoals,
  dailyDelta,
  defaultWorkouts,
  DIET,
  expectedWeeklyChange,
  EXPERIENCE,
  FAVORITE_OPTIONS,
  GOAL,
  targetOk,
  toggleIn,
  TRAINING_LABEL
} from '../lib/calc';
import { fmt1, fmt2, fmtInt } from '../lib/format';
import { DEFAULT_NUTRIENTS, EXTRA, EXTRA_ORDER } from '../lib/nutrients';
import { planPoints } from '../lib/plan';
import type { ActivityLevel, Diet, Experience, ExtraNutrient, GoalType, Profile, Sex, TrainingKind } from '../lib/types';
import { useStore } from '../store/useStore';

const STEPS = ['name', 'body', 'activity', 'goal', 'training', 'food', 'result'] as const;

interface Draft {
  name: string;
  sex: Sex;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  bodyFatPct?: number;
  activity: ActivityLevel;
  goal: GoalType;
  pace: number;
  targetWeightKg?: number;
  experience: Experience;
  favorites: TrainingKind[];
  workouts?: number;
  diet: Diet;
  nutrients: ExtraNutrient[];
}

export function Onboarding() {
  const complete = useStore((s) => s.completeOnboarding);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [d, setD] = useState<Draft>({
    name: '',
    sex: 'male',
    activity: 'moderate',
    goal: 'maintain',
    pace: 0.5,
    experience: 'beginner',
    favorites: [],
    diet: 'omnivore',
    nutrients: DEFAULT_NUTRIENTS
  });
  const up = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));

  const bodyValid =
    d.age !== undefined && d.age >= 12 && d.age <= 100 &&
    d.heightCm !== undefined && d.heightCm >= 120 && d.heightCm <= 230 &&
    d.weightKg !== undefined && d.weightKg >= 30 && d.weightKg <= 300 &&
    (d.bodyFatPct === undefined || (d.bodyFatPct >= 4 && d.bodyFatPct <= 60));

  const targetValid = targetOk(d.goal, d.weightKg, d.targetWeightKg);
  const workouts = d.workouts ?? defaultWorkouts(d);

  const canNext = [d.name.trim().length > 0, bodyValid, true, targetValid, true, true, true][step];

  const profile: Profile | null = useMemo(() => {
    if (!bodyValid) return null;
    return {
      name: d.name.trim(),
      sex: d.sex,
      age: d.age!,
      heightCm: d.heightCm!,
      weightKg: d.weightKg!,
      startWeightKg: d.weightKg!,
      bodyFatPct: d.bodyFatPct,
      activity: d.activity,
      goal: d.goal,
      pace: d.goal === 'lose' || d.goal === 'gain' ? d.pace : 0,
      targetWeightKg: d.goal === 'maintain' ? undefined : d.targetWeightKg,
      experience: d.experience,
      favorites: d.favorites,
      diet: d.diet,
      createdAt: new Date().toISOString()
    };
  }, [d, bodyValid]);

  const next = () => {
    if (step === STEPS.length - 1) {
      if (profile) complete(profile, { workoutsPerWeek: workouts, nutrients: d.nutrients });
      return;
    }
    setDir(1);
    setStep((s) => s + 1);
  };
  const back = () => {
    setDir(-1);
    setStep((s) => Math.max(0, s - 1));
  };

  return (
    <div className="onb">
      <header className="onb-top">
        <button className="icon-btn glass" onClick={back} aria-label="Zurück" style={{ visibility: step ? 'visible' : 'hidden' }}>
          <ChevronLeft size={22} />
        </button>
        <ol className="onb-progress" aria-label={`Schritt ${step + 1} von ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <li key={s} className={i <= step ? 'on' : ''} />
          ))}
        </ol>
        <span style={{ width: 42 }} />
      </header>

      <div className="onb-stage">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.section
            key={step}
            className="onb-step"
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {step === 0 && (
              <>
                <img src={`${import.meta.env.BASE_URL}pwa-192x192.png`} alt="" className="onb-logo" />
                <h1 className="onb-title">Schön, dass du da bist.</h1>
                <p className="onb-lead">
                  Ein paar Fragen zu dir, deinem Ziel und deinem Training. Daraus stellt die App deinen persönlichen Plan zusammen.
                </p>
                <Field label="Wie heißt du?">
                  <TextInput
                    value={d.name}
                    onChange={(e) => up({ name: e.target.value })}
                    placeholder="Vorname"
                    autoComplete="given-name"
                    enterKeyHint="next"
                    onKeyDown={(e) => e.key === 'Enter' && canNext && next()}
                  />
                </Field>
              </>
            )}

            {step === 1 && (
              <>
                <h1 className="onb-title">Dein Körper</h1>
                <p className="onb-lead">Daraus berechnet die App deinen Grundumsatz.</p>
                <div className="stack">
                  <Field label="Geschlecht" hint="Die Formel für den Grundumsatz unterscheidet hier.">
                    <Segmented
                      value={d.sex}
                      onChange={(sex) => up({ sex })}
                      options={[
                        { value: 'male', label: 'Männlich' },
                        { value: 'female', label: 'Weiblich' }
                      ]}
                    />
                  </Field>
                  <Field label="Alter">
                    <NumberInput value={d.age} onChange={(age) => up({ age })} unit="Jahre" placeholder="25" />
                  </Field>
                  <div className="grid-2">
                    <Field label="Größe">
                      <NumberInput value={d.heightCm} onChange={(heightCm) => up({ heightCm })} unit="cm" placeholder="180" />
                    </Field>
                    <Field label="Gewicht">
                      <NumberInput value={d.weightKg} onChange={(weightKg) => up({ weightKg })} unit="kg" placeholder="75" decimal />
                    </Field>
                  </div>
                  <Field
                    label="Körperfett (optional)"
                    hint={
                      d.bodyFatPct !== undefined && (d.bodyFatPct < 4 || d.bodyFatPct > 60)
                        ? 'Bitte einen Wert zwischen 4 und 60 % eingeben.'
                        : 'Kennst du ihn, etwa von einer Körperfettwaage? Dann rechnet die App Grundumsatz und Protein genauer.'
                    }
                  >
                    <NumberInput value={d.bodyFatPct} onChange={(bodyFatPct) => up({ bodyFatPct })} unit="%" decimal placeholder="z. B. 18" />
                  </Field>
                  {bodyValid && (
                    <p className="onb-note">
                      BMI <span className="num">{fmt1(bmi(d.weightKg!, d.heightCm!))}</span> ({bmiLabel(bmi(d.weightKg!, d.heightCm!))})
                    </p>
                  )}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h1 className="onb-title">Wie aktiv bist du?</h1>
                <p className="onb-lead">Gemeint ist eine normale Woche: Alltag und Training zusammen, auch das Training, das du in der App einträgst.</p>
                <div className="stack">
                  {(Object.keys(ACTIVITY) as ActivityLevel[]).map((a) => (
                    <OptionCard
                      key={a}
                      selected={d.activity === a}
                      onClick={() => up({ activity: a })}
                      title={ACTIVITY[a].label}
                      hint={ACTIVITY[a].hint}
                    />
                  ))}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h1 className="onb-title">Was ist dein Ziel?</h1>
                <p className="onb-lead">Du kannst das später in den Einstellungen ändern.</p>
                <div className="stack">
                  {(Object.keys(GOAL) as GoalType[]).map((g) => (
                    <OptionCard
                      key={g}
                      selected={d.goal === g}
                      onClick={() => up({ goal: g, targetWeightKg: undefined, workouts: undefined })}
                      title={GOAL[g].label}
                      hint={GOAL[g].hint}
                    />
                  ))}
                  {(d.goal === 'lose' || d.goal === 'gain') && (
                    <Field label="Tempo pro Woche">
                      <Segmented
                        value={String(d.pace)}
                        onChange={(v) => up({ pace: Number(v) })}
                        options={(d.goal === 'lose' ? [0.25, 0.5, 0.75] : [0.25, 0.5]).map((p) => ({
                          value: String(p),
                          label: `${fmt2(p)} kg`
                        }))}
                      />
                    </Field>
                  )}
                  {d.goal !== 'maintain' && (
                    <Field
                      label="Zielgewicht (optional)"
                      hint={!targetValid ? (d.goal === 'gain' ? 'Muss über deinem aktuellen Gewicht liegen.' : 'Muss unter deinem aktuellen Gewicht liegen.') : undefined}
                    >
                      <NumberInput
                        value={d.targetWeightKg}
                        onChange={(targetWeightKg) => up({ targetWeightKg })}
                        unit="kg"
                        decimal
                        placeholder={d.weightKg ? fmt1(d.goal === 'gain' ? d.weightKg + 5 : d.weightKg - (d.goal === 'recomp' ? 3 : 5)) : ''}
                      />
                    </Field>
                  )}
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <h1 className="onb-title">Wie trainierst du?</h1>
                <p className="onb-lead">Damit passen Trainingsziel, Vorschläge und Steigerungen zu dir.</p>
                <div className="stack">
                  <Field label="Erfahrung">
                    <div className="stack">
                      {(Object.keys(EXPERIENCE) as Experience[]).map((x) => (
                        <OptionCard
                          key={x}
                          selected={d.experience === x}
                          onClick={() => up({ experience: x })}
                          title={EXPERIENCE[x].label}
                          hint={EXPERIENCE[x].hint}
                        />
                      ))}
                    </div>
                  </Field>
                  <Field label="Was machst du gern?" hint="Mehrere möglich. Diese Trainings zeigt die App zuerst.">
                    <div className="chips wrap">
                      {FAVORITE_OPTIONS.map((t) => (
                        <button key={t} className="chip" aria-pressed={d.favorites.includes(t)} onClick={() => up({ favorites: toggleIn(d.favorites, t) })}>
                          {TRAINING_LABEL[t]}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <div className="list glass">
                    <div className="row">
                      <span className="row-main">
                        <span className="row-title">Trainings pro Woche</span>
                        <span className="row-sub wrap">{d.goal === 'recomp' || d.goal === 'gain' ? 'Davon mindestens 3× Kraft' : 'Dein Wochenziel'}</span>
                      </span>
                      <Stepper value={workouts} onChange={(w) => up({ workouts: w })} min={1} max={14} label="Trainings pro Woche" />
                    </div>
                  </div>
                </div>
              </>
            )}

            {step === 5 && (
              <>
                <h1 className="onb-title">Wie isst du?</h1>
                <p className="onb-lead">Für Vorschläge, womit du Protein und Ballaststoffe auffüllen kannst.</p>
                <div className="stack">
                  <Segmented
                    value={d.diet}
                    onChange={(diet) => up({ diet })}
                    options={(Object.keys(DIET) as Diet[]).map((x) => ({ value: x, label: DIET[x] }))}
                    ariaLabel="Ernährungsweise"
                  />
                  <Field label="Was soll die App mitzählen?" hint="Kalorien, Protein, Kohlenhydrate und Fett zählt sie immer.">
                    <div className="chips wrap">
                      {EXTRA_ORDER.map((n) => (
                        <button key={n} className="chip" aria-pressed={d.nutrients.includes(n)} onClick={() => up({ nutrients: toggleIn(d.nutrients, n) })}>
                          {EXTRA[n].label}
                        </button>
                      ))}
                    </div>
                  </Field>
                </div>
              </>
            )}

            {step === 6 && profile && <Result profile={profile} workouts={workouts} nutrients={d.nutrients} />}
          </motion.section>
        </AnimatePresence>
      </div>

      <footer className="onb-foot">
        <button className="btn btn-primary btn-block" disabled={!canNext} onClick={next}>
          {step === STEPS.length - 1 ? 'Los geht’s' : 'Weiter'}
        </button>
      </footer>
    </div>
  );
}

function Result({ profile, workouts, nutrients }: { profile: Profile; workouts: number; nutrients: ExtraNutrient[] }) {
  const g = calcGoals(profile);
  const weekly = expectedWeeklyChange(profile);
  const weeks =
    profile.targetWeightKg && Math.abs(weekly) > 0.02
      ? Math.ceil(Math.abs(profile.weightKg - profile.targetWeightKg) / Math.abs(weekly))
      : null;
  const deficit = Math.round(-dailyDelta(profile, baseTdee(profile)) / 10) * 10;
  const lead = {
    maintain: 'So viel brauchst du, um dein Gewicht zu halten.',
    lose: `Damit verlierst du etwa ${fmt2(Math.abs(weekly))} kg pro Woche.`,
    recomp: `Du isst etwa ${fmtInt(deficit)} kcal weniger, als du verbrauchst. Zusammen mit Krafttraining verlierst du Fett und baust Muskeln auf.`,
    gain: `Damit nimmst du etwa ${fmt2(weekly)} kg pro Woche zu.`
  }[profile.goal];

  return (
    <>
      <h1 className="onb-title">Dein Plan, {profile.name}</h1>
      <p className="onb-lead">
        {lead}
        {weeks ? ` Bis zum Zielgewicht sind das rund ${weeks} Wochen.` : ''}
      </p>
      <div className="onb-result glass card">
        <div className="onb-kcal">
          <span className="num">{fmtInt(g.kcal)}</span>
          <span className="muted">kcal pro Tag</span>
        </div>
        <div className="onb-macros">
          <Macro label="Protein" value={g.protein} color="var(--protein)" />
          <Macro label="Kohlenhydrate" value={g.carbs} color="var(--carbs)" />
          <Macro label="Fett" value={g.fat} color="var(--fat)" />
        </div>
        {nutrients.length > 0 && (
          <div className="onb-macros">
            {EXTRA_ORDER.filter((n) => nutrients.includes(n)).map((n) => (
              <Macro
                key={n}
                label={EXTRA[n].short}
                prefix={EXTRA[n].kind === 'min' ? 'mind.' : 'max.'}
                value={g[n]}
                color={EXTRA[n].color}
                decimals={EXTRA[n].decimals}
                unit={EXTRA[n].unit}
              />
            ))}
          </div>
        )}
        <div className="divider" />
        <dl className="onb-facts">
          <div>
            <dt>Grundumsatz</dt>
            <dd className="num">{fmtInt(bmr(profile))} kcal</dd>
          </div>
          <div>
            <dt>Gesamtumsatz</dt>
            <dd className="num">{fmtInt(baseTdee(profile))} kcal</dd>
          </div>
          <div>
            <dt>Wasser</dt>
            <dd className="num">{fmt1(g.waterMl / 1000)} l</dd>
          </div>
          <div>
            <dt>Training</dt>
            <dd className="num">{workouts}× pro Woche</dd>
          </div>
        </dl>
      </div>
      <h2 className="group-label onb-points-title">Darauf kommt es bei dir an</h2>
      <ul className="onb-points">
        {planPoints(profile, g, workouts).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="onb-note">
        Grundumsatz nach {bmrFormula(profile)}. Alle Werte sind Schätzungen. Sobald du ein paar Wochen isst und dich wiegst, lernt die App deinen echten
        Verbrauch.
      </p>
    </>
  );
}

function Macro({
  label,
  value,
  color,
  decimals = 0,
  prefix,
  unit = 'g'
}: {
  label: string;
  value: number;
  color: string;
  decimals?: number;
  prefix?: string;
  unit?: string;
}) {
  return (
    <div className="onb-macro">
      <span className="dot" style={{ color }} />
      <span className="num">
        {prefix && <small>{prefix} </small>}
        {decimals ? fmt1(value) : fmtInt(value)} {unit}
      </span>
      <span className="faint">{label}</span>
    </div>
  );
}
