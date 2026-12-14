import { ChevronRight } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { CARDIO } from '../../lib/calc';
import { relativeDay } from '../../lib/date';
import type { CardioType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { CardioIcon } from './CardioIcon';

export function FitnessAddSheet() {
  const strength = useStore((s) => s.strength);
  const favorites = useStore((s) => s.profile?.favorites ?? []);
  const { close, replace } = useUI();
  const templates = strength.slice(0, 4);
  // Lieblingstrainings zuerst, Krafttraining oben, wenn es dazugehört
  const cardioTypes = (Object.keys(CARDIO) as CardioType[]).sort(
    (a, b) => Number(favorites.includes(b)) - Number(favorites.includes(a))
  );
  const strengthFirst = favorites.includes('strength');

  const cardio = (
    <>
      <h3 className="group-label">Cardio</h3>
      <div className="cardio-grid">
        {cardioTypes.map((t) => (
            <button key={t} className="cardio-pick glass" onClick={() => replace({ kind: 'cardio', type: t })}>
              <CardioIcon type={t} size={24} />
              <span>{CARDIO[t].label}</span>
            </button>
          ))}
      </div>
    </>
  );

  return (
    <Sheet title="Training eintragen" onClose={close}>
      <div className="stack">
        {!strengthFirst && cardio}
        <h3 className="group-label">Kraft</h3>
        <div className="list glass">
          <button className="row" onClick={() => replace({ kind: 'strength' })}>
            <span className="row-icon" style={{ color: 'var(--move)' }}>
              <Icon name="dumbbel" size={19} />
            </span>
            <span className="row-main">
              <span className="row-title">Neues Krafttraining</span>
              <span className="row-sub">Übungen und Sätze eintragen</span>
            </span>
            <ChevronRight size={18} className="faint" />
          </button>
          {templates.map((w) => (
            <button key={w.id} className="row" onClick={() => replace({ kind: 'strength', template: w })}>
              <span className="row-icon">
                <Icon name="repeat" size={19} />
              </span>
              <span className="row-main">
                <span className="row-title">{w.name || 'Krafttraining'} wiederholen</span>
                <span className="row-sub">
                  {w.exercises.length === 1 ? '1 Übung' : `${w.exercises.length} Übungen`}, zuletzt {relativeDay(w.date).toLowerCase()}
                </span>
              </span>
              <ChevronRight size={18} className="faint" />
            </button>
          ))}
        </div>
        {strengthFirst && cardio}
      </div>
    </Sheet>
  );
}
