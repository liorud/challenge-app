import { useState } from 'react';
import { DayBars } from '../../components/Charts';
import { Field } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { sleepBurn } from '../../lib/burn';
import { sleepHours } from '../../lib/calc';
import { addDays, todayKey, weekdayShort } from '../../lib/date';
import { fmt1, fmtHoursMin, fmtInt, fmtMinutes } from '../../lib/format';
import type { DayKey } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

export const QUALITY = ['Mies', 'Schlecht', 'Okay', 'Gut', 'Super'];

export function SleepSheet({ date: initialDate }: { date?: DayKey }) {
  const { sleep, goals, saveSleep, removeSleep, profile } = useStore();
  const { close, toast } = useUI();
  const today = todayKey();
  const [date, setDate] = useState<DayKey>(initialDate ?? today);
  const existing = sleep.find((x) => x.date === date);
  const [bedtime, setBedtime] = useState(existing?.bedtime ?? sleep[0]?.bedtime ?? '23:00');
  const [wake, setWake] = useState(existing?.wake ?? sleep[0]?.wake ?? '07:00');
  const [quality, setQuality] = useState(existing?.quality ?? 3);

  const pickDate = (d: DayKey) => {
    setDate(d);
    const e = sleep.find((x) => x.date === d);
    if (e) {
      setBedtime(e.bedtime);
      setWake(e.wake);
      setQuality(e.quality);
    }
  };

  const hours = sleepHours(bedtime, wake);
  const nights = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    const e = sleep.find((x) => x.date === d);
    return { key: d, label: `${weekdayShort(d)} ${e ? fmtHoursMin(e.hours) : '–'}`, value: e?.hours ?? 0, highlight: d === date };
  });

  const save = () => {
    saveSleep({ date, bedtime, wake, hours, quality });
    toast({ title: 'Schlaf gespeichert', body: `${fmtHoursMin(hours)}, ${QUALITY[quality - 1]}` });
    close();
  };

  return (
    <Sheet
      title="Schlaf"
      onClose={close}
      action={
        <button className="link-btn" onClick={save}>
          Sichern
        </button>
      }
    >
      <div className="stack">
        <div className="chips" role="radiogroup" aria-label="Nacht">
          {[0, -1, -2, -3].map((o) => {
            const d = addDays(today, o);
            return (
              <button key={d} className="chip" aria-pressed={d === date} onClick={() => pickDate(d)}>
                {o === 0 ? 'Letzte Nacht' : o === -1 ? 'Vorletzte Nacht' : `Nacht auf ${weekdayShort(d)}`}
              </button>
            );
          })}
        </div>

        <div className="sleep-hero glass card">
          <span className="num sleep-hours">{fmtHoursMin(hours)}</span>
          <span className="muted">
            {hours >= goals.sleepHours - 0.25 ? 'Schlafziel erreicht' : `${fmtMinutes((goals.sleepHours - hours) * 60)} unter deinem Ziel`}
          </span>
          {profile && <span className="muted">Im Schlaf verbrannt: etwa {fmtInt(sleepBurn(profile, hours))} kcal</span>}
        </div>

        <div className="grid-2">
          <Field label="Eingeschlafen">
            <div className="input-wrap">
              <input className="input num" type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value || bedtime)} />
            </div>
          </Field>
          <Field label="Aufgewacht">
            <div className="input-wrap">
              <input className="input num" type="time" value={wake} onChange={(e) => setWake(e.target.value || wake)} />
            </div>
          </Field>
        </div>

        <Field label="Wie hast du geschlafen?">
          <div className="quality">
            {QUALITY.map((q, i) => (
              <button key={q} className="chip" aria-pressed={quality === i + 1} onClick={() => setQuality(i + 1)}>
                {q}
              </button>
            ))}
          </div>
        </Field>

        <button className="btn btn-primary btn-block" onClick={save}>
          Schlaf speichern
        </button>
        {existing && (
          <button
            className="btn btn-danger btn-block"
            onClick={() => {
              removeSleep(date);
              toast({ title: 'Eintrag gelöscht' });
              close();
            }}
          >
            Eintrag löschen
          </button>
        )}

        <div className="glass card" style={{ marginTop: 8 }}>
          <h3 className="card-title">Letzte 7 Nächte</h3>
          <DayBars data={nights} goal={goals.sleepHours} color="var(--sleep)" format={(v) => fmtHoursMin(v)} height={96} goalLabel={`Gestrichelt: Ziel ${fmt1(goals.sleepHours)} h`} />
        </div>
      </div>
    </Sheet>
  );
}
