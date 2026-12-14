import { useState } from 'react';
import { Field, NumberInput } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { CARDIO, cardioKcal } from '../../lib/calc';
import { minutesToTime, nowTime, timeToMinutes, todayKey } from '../../lib/date';
import { fmt1, fmtInt, fmtPace } from '../../lib/format';
import type { CardioEntry, CardioType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { CardioIcon } from './CardioIcon';

const FEEL = ['Sehr leicht', 'Leicht', 'Mittel', 'Hart', 'Am Limit'];

export function CardioSheet({ entry, type: initialType }: { entry?: CardioEntry; type?: CardioType }) {
  const { saveCardio, removeCardio, profile } = useStore();
  const { close, toast } = useUI();

  const [type, setType] = useState<CardioType>(entry?.type ?? initialType ?? 'run');
  const [date, setDate] = useState(entry?.date ?? todayKey());
  const [time, setTime] = useState<string | null>(entry?.time ?? null);
  const [km, setKm] = useState<number | undefined>(entry?.distanceKm);
  const total = Math.round((entry?.durationMin ?? 0) * 60);
  const [h, setH] = useState<number | undefined>(entry ? Math.floor(total / 3600) || undefined : undefined);
  const [m, setM] = useState<number | undefined>(entry ? Math.floor((total % 3600) / 60) : undefined);
  const [sec, setSec] = useState<number | undefined>(entry ? total % 60 || undefined : undefined);
  // Beim Bearbeiten einen manuell angepassten Kalorienwert übernehmen
  const [kcalOverride, setKcalOverride] = useState<number | undefined>(() => {
    if (!entry) return undefined;
    const est = cardioKcal(entry.type, CARDIO[entry.type].hasDistance ? entry.distanceKm : undefined, entry.durationMin, profile?.weightKg ?? 75);
    return Math.abs(est - entry.kcal) > 1 ? entry.kcal : undefined;
  });
  const [feel, setFeel] = useState<number | undefined>(entry?.feel);
  const [note, setNote] = useState(entry?.note ?? '');

  const meta = CARDIO[type];
  const durationMin = (h ?? 0) * 60 + (m ?? 0) + (sec ?? 0) / 60;
  // Ohne eigene Angabe: Training endet jetzt
  const startTime = time ?? minutesToTime(timeToMinutes(nowTime()) - Math.round(durationMin));
  const estimate = Math.round(cardioKcal(type, meta.hasDistance ? km : undefined, durationMin, profile?.weightKg ?? 75));
  const kcal = kcalOverride ?? estimate;
  const valid = durationMin > 0 && (!km || km > 0);

  const save = () => {
    if (!valid) return;
    saveCardio({
      id: entry?.id,
      type,
      date,
      time: startTime,
      distanceKm: meta.hasDistance && km ? km : undefined,
      durationMin,
      kcal,
      feel,
      note: note.trim() || undefined
    });
    toast({ title: entry ? 'Training aktualisiert' : `${meta.verb} gespeichert`, body: km ? `${fmt1(km)} km` : `${fmtInt(durationMin)} min` });
    close();
  };

  return (
    <Sheet
      title={entry ? 'Training bearbeiten' : `${meta.verb} eintragen`}
      onClose={close}
      tall
      action={
        <button className="link-btn" onClick={save} disabled={!valid}>
          Sichern
        </button>
      }
      footer={
        <button className="btn btn-primary btn-block" onClick={save} disabled={!valid}>
          {entry ? 'Änderungen speichern' : `${meta.verb} speichern`}
        </button>
      }
    >
      <div className="stack">
        <div className="chips">
          {(Object.keys(CARDIO) as CardioType[]).map((t) => (
            <button key={t} className="chip" aria-pressed={t === type} onClick={() => setType(t)}>
              <CardioIcon type={t} size={17} />
              {CARDIO[t].label}
            </button>
          ))}
        </div>

        <div className="cardio-live glass card">
          <div>
            <span className="faint">{type === 'bike' ? 'Tempo' : 'Pace'}</span>
            <strong className="num">
              {meta.hasDistance && km && durationMin
                ? type === 'bike'
                  ? `${fmt1(km / (durationMin / 60))} km/h`
                  : `${fmtPace(durationMin, km)} /km`
                : '–'}
            </strong>
          </div>
          <div>
            <span className="faint">Kalorien (geschätzt)</span>
            <strong className="num">{durationMin ? `${fmtInt(kcal)} kcal` : '–'}</strong>
          </div>
        </div>

        {meta.hasDistance && (
          <Field label="Distanz">
            <NumberInput value={km} onChange={setKm} unit="km" decimal placeholder="5,0" big />
          </Field>
        )}

        <Field label="Dauer">
          <div className="duration">
            <NumberInput value={h} onChange={setH} unit="h" placeholder="0" ariaLabel="Stunden" />
            <NumberInput value={m} onChange={setM} unit="min" placeholder="30" ariaLabel="Minuten" />
            <NumberInput value={sec} onChange={setSec} unit="s" placeholder="0" ariaLabel="Sekunden" />
          </div>
        </Field>

        <div className="grid-2">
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
        </div>

        <Field label="Wie hat es sich angefühlt?">
          <div className="quality">
            {FEEL.map((f, i) => (
              <button key={f} className="chip" aria-pressed={feel === i + 1} onClick={() => setFeel(feel === i + 1 ? undefined : i + 1)}>
                {f}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Kalorien anpassen" hint="Leer lassen, um die Schätzung zu verwenden. Werte von deiner Uhr sind genauer.">
          <NumberInput value={kcalOverride} onChange={setKcalOverride} unit="kcal" placeholder={String(estimate || '')} />
        </Field>

        <Field label="Notiz">
          <div className="input-wrap">
            <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Strecke, Wetter, Schuhe …" />
          </div>
        </Field>

        {entry && (
          <button
            className="btn btn-danger btn-block"
            onClick={() => {
              removeCardio(entry.id);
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
