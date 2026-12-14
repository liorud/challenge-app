import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Field, NumberInput, OptionCard, Segmented, TextInput } from '../components/Form';
import { ACTIVITY, bmi, bmiLabel, bmr, calcGoals, GOAL, tdee } from '../lib/calc';
import { fmt1, fmt2, fmtInt } from '../lib/format';
import type { ActivityLevel, GoalType, Profile, Sex } from '../lib/types';
import { useStore } from '../store/useStore';

const STEPS = ['name', 'body', 'activity', 'goal', 'result'] as const;

interface Draft {
  name: string;
  sex: Sex;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  activity: ActivityLevel;
  goal: GoalType;
  pace: number;
  targetWeightKg?: number;
}

export function Onboarding() {
  const complete = useStore((s) => s.completeOnboarding);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [d, setD] = useState<Draft>({ name: '', sex: 'male', activity: 'moderate', goal: 'maintain', pace: 0.5 });
  const up = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));

  const bodyValid =
    d.age !== undefined && d.age >= 12 && d.age <= 100 &&
    d.heightCm !== undefined && d.heightCm >= 120 && d.heightCm <= 230 &&
    d.weightKg !== undefined && d.weightKg >= 30 && d.weightKg <= 300;

  const targetValid =
    d.targetWeightKg === undefined ||
    (d.goal === 'lose' && d.weightKg !== undefined && d.targetWeightKg < d.weightKg && d.targetWeightKg >= 30) ||
    (d.goal === 'gain' && d.weightKg !== undefined && d.targetWeightKg > d.weightKg && d.targetWeightKg <= 300) ||
    d.goal === 'maintain';

  const canNext = [d.name.trim().length > 0, bodyValid, true, targetValid, true][step];

  const profile: Profile | null = useMemo(() => {
    if (!bodyValid) return null;
    return {
      name: d.name.trim(),
      sex: d.sex,
      age: d.age!,
      heightCm: d.heightCm!,
      weightKg: d.weightKg!,
      startWeightKg: d.weightKg!,
      activity: d.activity,
      goal: d.goal,
      pace: d.goal === 'maintain' ? 0 : d.pace,
      targetWeightKg: d.goal === 'maintain' ? undefined : d.targetWeightKg,
      createdAt: new Date().toISOString()
    };
  }, [d, bodyValid]);

  const next = () => {
    if (step === STEPS.length - 1) {
      if (profile) complete(profile);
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
                  Ein paar Angaben zu dir, dann berechnet die App deinen Kalorienbedarf, deine Makros und dein Wasserziel.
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
                    <OptionCard key={g} selected={d.goal === g} onClick={() => up({ goal: g, targetWeightKg: undefined })} title={GOAL[g].label} hint={GOAL[g].hint} />
                  ))}
                  {d.goal !== 'maintain' && (
                    <>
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
                      <Field
                        label="Zielgewicht (optional)"
                        hint={!targetValid ? (d.goal === 'lose' ? 'Muss unter deinem aktuellen Gewicht liegen.' : 'Muss über deinem aktuellen Gewicht liegen.') : undefined}
                      >
                        <NumberInput value={d.targetWeightKg} onChange={(targetWeightKg) => up({ targetWeightKg })} unit="kg" decimal placeholder={d.weightKg ? fmt1(d.goal === 'lose' ? d.weightKg - 5 : d.weightKg + 5) : ''} />
                      </Field>
                    </>
                  )}
                </div>
              </>
            )}

            {step === 4 && profile && <Result profile={profile} />}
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

function Result({ profile }: { profile: Profile }) {
  const g = calcGoals(profile);
  const weeks =
    profile.targetWeightKg && profile.pace ? Math.ceil(Math.abs(profile.weightKg - profile.targetWeightKg) / profile.pace) : null;
  return (
    <>
      <h1 className="onb-title">Dein Tagesbedarf</h1>
      <p className="onb-lead">
        {profile.goal === 'maintain'
          ? 'So viel brauchst du, um dein Gewicht zu halten.'
          : profile.goal === 'lose'
            ? `Mit diesem Ziel verlierst du etwa ${fmt2(profile.pace)} kg pro Woche.`
            : `Mit diesem Ziel nimmst du etwa ${fmt2(profile.pace)} kg pro Woche zu.`}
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
        <div className="divider" />
        <dl className="onb-facts">
          <div>
            <dt>Grundumsatz</dt>
            <dd className="num">{fmtInt(bmr(profile))} kcal</dd>
          </div>
          <div>
            <dt>Gesamtumsatz</dt>
            <dd className="num">{fmtInt(tdee(profile))} kcal</dd>
          </div>
          <div>
            <dt>Wasser</dt>
            <dd className="num">{fmt1(g.waterMl / 1000)} l</dd>
          </div>
        </dl>
      </div>
      <p className="onb-note">Alle Werte sind Schätzungen. Du kannst sie jederzeit in den Einstellungen anpassen.</p>
    </>
  );
}

function Macro({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="onb-macro">
      <span className="dot" style={{ color }} />
      <span className="num">{fmtInt(value)} g</span>
      <span className="faint">{label}</span>
    </div>
  );
}
