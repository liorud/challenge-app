import { nowTime, todayKey } from '../../lib/date';
import type { DayKey } from '../../lib/types';

/**
 * Wann gegessen? Für Nachgetragenes die richtige Zeit, für später (z. B. das Pausenbrot
 * für die Schule) eine Zeit, die noch kommt: Dann wird es vorgemerkt.
 */
export function EatenAt({ date, time, onChange }: { date: DayKey; time: string; onChange: (t: string) => void }) {
  const today = date === todayKey();
  const now = nowTime();
  const future = today && time > now;
  return (
    <div className="field">
      <span className="field-label">Uhrzeit</span>
      <div className="time-row">
        <div className="input-wrap">
          <input className="input num" type="time" aria-label="Uhrzeit" value={time} onChange={(e) => e.target.value && onChange(e.target.value)} />
        </div>
        {today && time !== now && (
          <button type="button" className="chip" onClick={() => onChange(now)}>
            Jetzt
          </button>
        )}
      </div>
      <span className="field-hint">
        {future
          ? `Wird vorgemerkt und zählt ab ${time} Uhr. Danach fragt die App kurz, ob du alles gegessen hast.`
          : today
            ? 'Eine spätere Uhrzeit merkt das Essen vor, z. B. das Pausenbrot für die Schule.'
            : 'Die Uhrzeit, zu der du gegessen hast.'}
      </span>
    </div>
  );
}
