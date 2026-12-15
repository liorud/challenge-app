import { useState } from 'react';
import { Field, NumberInput } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { stepsKcal, stepsKm } from '../../lib/burn';
import { todayKey } from '../../lib/date';
import { fmt1, fmtInt } from '../../lib/format';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

/** Schritte von heute eintragen, z. B. abgelesen aus der Health-App */
export function StepsSheet() {
  const { steps, profile, setSteps } = useStore();
  const { close, toast } = useUI();
  const today = todayKey();
  const current = steps[today];
  const [n, setN] = useState<number | undefined>(current?.n);

  const valid = n !== undefined && n > 0 && n < 150000;
  const save = () => {
    if (!valid) return;
    setSteps(today, Math.round(n!));
    toast({ title: 'Schritte gespeichert', body: profile ? `${fmtInt(n!)} Schritte, etwa ${fmtInt(stepsKcal(profile, n!))} kcal` : undefined });
    close();
  };

  return (
    <Sheet title="Schritte heute" onClose={close} action={<button className="link-btn" onClick={save} disabled={!valid}>Sichern</button>}>
      <div className="stack">
        <Field label="Schritte bis jetzt">
          <NumberInput value={n} onChange={setN} unit="Schritte" autoFocus big />
        </Field>
        {profile && valid && (
          <p className="steps-result">
            Etwa <strong className="num">{fmt1(stepsKm(profile, n!))} km</strong> und{' '}
            <strong className="num">{fmtInt(stepsKcal(profile, n!))} kcal</strong> zusätzlich zum Grundumsatz.
          </p>
        )}
        <button className="btn btn-primary btn-block" disabled={!valid} onClick={save}>
          Schritte speichern
        </button>
        <p className="hint-text">
          Die Zahl zeigt dein iPhone in der Health-App unter Schritte. Am schnellsten geht es mit dem Health- oder Fitness-Widget auf dem
          Home-Bildschirm. Du kannst sie über den Tag öfter eintragen, es zählt immer die neueste Zahl.
        </p>
        <p className="hint-text">
          Spaziergänge und Läufe mit Strecke, die du schon als Training eingetragen hast, zieht die App ab, damit nichts doppelt zählt.
        </p>
        {current && (
          <button
            className="btn btn-danger btn-block"
            onClick={() => {
              setSteps(today, null);
              toast({ title: 'Schritte gelöscht' });
              close();
            }}
          >
            Eintrag löschen
          </button>
        )}
      </div>
    </Sheet>
  );
}
