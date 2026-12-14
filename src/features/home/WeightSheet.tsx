import { Icon } from '../../components/Icon';
import { useState } from 'react';
import { Sparkline } from '../../components/Charts';
import { Field, NumberInput } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { bmi, bmiLabel } from '../../lib/calc';
import { relativeDay, todayKey } from '../../lib/date';
import { fmt1 } from '../../lib/format';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

export function WeightSheet() {
  const { weights, profile, logWeight, removeWeight } = useStore();
  const { close, toast } = useUI();
  const [kg, setKg] = useState<number | undefined>(weights[0]?.kg ?? profile?.weightKg);
  const [date, setDate] = useState(todayKey());

  const valid = kg !== undefined && kg >= 30 && kg <= 300;
  const save = () => {
    if (!valid) return;
    logWeight(date, kg!);
    toast({ title: 'Gewicht gespeichert', body: `${fmt1(kg!)} kg` });
    close();
  };

  const start = profile?.startWeightKg ?? weights[weights.length - 1]?.kg;
  const current = profile?.weightKg ?? 0;
  const change = start ? current - start : 0;
  const series = [...weights].reverse().slice(-60).map((w) => w.kg);

  return (
    <Sheet title="Gewicht" onClose={close} action={<button className="link-btn" onClick={save} disabled={!valid}>Sichern</button>}>
      <div className="stack">
        <div className="grid-2">
          <Field label="Gewicht">
            <NumberInput value={kg} onChange={setKg} unit="kg" decimal autoFocus big />
          </Field>
          <Field label="Datum">
            <div className="input-wrap">
              <input className="input" type="date" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </div>
          </Field>
        </div>
        <button className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
          Gewicht speichern
        </button>

        {profile && (
          <div className="glass card weight-summary">
            <div className="weight-stats">
              <div>
                <span className="faint">Aktuell</span>
                <strong className="num">{fmt1(current)} kg</strong>
              </div>
              <div>
                <span className="faint">Seit Start</span>
                <strong className="num">
                  {change > 0 ? '+' : change < 0 ? '−' : '±'}
                  {fmt1(Math.abs(change))} kg
                </strong>
              </div>
              <div>
                <span className="faint">BMI</span>
                <strong className="num">{fmt1(bmi(current, profile.heightCm))}</strong>
              </div>
            </div>
            {series.length > 1 && <Sparkline values={series} color="var(--weight)" height={70} width={320} />}
            <p className="faint" style={{ fontSize: 13 }}>
              {bmiLabel(bmi(current, profile.heightCm))}
              {profile.targetWeightKg ? `, Zielgewicht ${fmt1(profile.targetWeightKg)} kg` : ''}
            </p>
          </div>
        )}

        {weights.length > 0 && (
          <div className="list glass">
            {weights.slice(0, 20).map((w) => (
              <div className="row" key={w.date}>
                <div className="row-main">
                  <div className="row-title">{relativeDay(w.date)}</div>
                </div>
                <span className="row-end num">{fmt1(w.kg)} kg</span>
                {weights.length > 1 && (
                  <button className="icon-btn" aria-label={`Eintrag vom ${w.date} löschen`} onClick={() => removeWeight(w.date)}>
                    <Icon name="trash-bin" size={17} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}
