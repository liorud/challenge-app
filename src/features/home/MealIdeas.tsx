import { RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { nowTime, timeToMinutes, todayKey } from '../../lib/date';
import { fmt1, fmtInt } from '../../lib/format';
import { planDay, type Idea, type Slot } from '../../lib/ideas';
import { scaleNutrients } from '../../lib/openfoodfacts';
import { piecesText } from '../../lib/portions';
import type { MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { MEAL_LABEL, MEAL_TO, MEALS } from '../nutrition/meals';

/** „2 Scheiben Vollkornbrot, 150 g Skyr“ */
function itemsText(idea: Idea) {
  if (idea.entries) return idea.entries.map((e) => e.name).join(', ');
  return idea.items!
    .map((i) => (i.pieces ? `${piecesText(i.pieces)} ${i.item.name}` : `${fmt1(i.grams)} ${i.item.unit ?? 'g'} ${i.item.name}`))
    .join(', ');
}

/**
 * Vorschläge für Frühstück, Mittag und Abend, damit du heute deine Ziele erreichst.
 * Eine Mahlzeit, die noch kommt, wird für ihre übliche Uhrzeit vorgemerkt.
 */
export function MealIdeas() {
  const s = useStore();
  const { toast } = useUI();
  const [pick, setPick] = useState<Partial<Record<MealType, number>>>({});
  const today = todayKey();
  const now = nowTime();
  const plan = useMemo(
    () => planDay(s, today, timeToMinutes(now)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s.foods, s.library, s.goals, s.profile, s.settings, today, now.slice(0, 2)]
  );
  if (!plan.slots.length) return null;

  const add = (slot: Slot, idea: Idea) => {
    const usual = MEALS.find((m) => m.id === slot.meal)!.defaultTime;
    const later = slot.meal !== 'snack' && timeToMinutes(usual) - timeToMinutes(nowTime()) > 30;
    const time = later ? usual : nowTime();
    if (idea.entries) {
      for (const { id: _id, createdAt: _c, scanned: _s, planned: _p, ...e } of idea.entries) {
        s.addFood({ ...e, date: today, meal: slot.meal, time, planned: later || undefined });
      }
    } else {
      for (const i of idea.items!) {
        const saved = s.saveLibraryItem(i.item);
        s.addFood({
          date: today,
          meal: slot.meal,
          time,
          name: i.item.name,
          grams: i.grams,
          unit: i.item.unit ?? 'g',
          itemId: saved.id,
          pieces: i.pieces,
          planned: later || undefined,
          naturalSugar: i.item.naturalSugar || undefined,
          ...scaleNutrients(i.item.per100, i.grams)
        });
      }
    }
    const body = `${idea.entries ? itemsText(idea) : idea.name}, ${fmtInt(idea.totals.kcal)} kcal`;
    toast(later ? { title: `Vorgemerkt für ${time} Uhr`, body: `${body}. Zählt ab dann.` } : { title: `${MEAL_TO[slot.meal]} hinzugefügt`, body });
  };

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Ideen für heute</h2>
      </div>
      <p className="hint-text section-sub">
        Noch offen bis zu deinem Ziel: <span className="num">{fmtInt(plan.left.kcal)}</span> kcal und{' '}
        <span className="num">{fmtInt(plan.left.protein)}</span> g Protein. Die Mengen sind darauf abgestimmt.
      </p>
      <div className="stack">
        {plan.slots.map((slot) => {
          const i = (pick[slot.meal] ?? 0) % slot.ideas.length;
          const idea = slot.ideas[i];
          if (!idea) return null;
          const usual = MEALS.find((m) => m.id === slot.meal)!.defaultTime;
          const later = slot.meal !== 'snack' && timeToMinutes(usual) - timeToMinutes(now) > 30;
          return (
            <div key={slot.meal} className="glass card idea">
              <div className="idea-head">
                <span className="idea-meal">{slot.meal === 'snack' ? 'Snack' : MEAL_LABEL[slot.meal]}</span>
                <span className="num muted">
                  {fmtInt(idea.totals.kcal)} kcal, {fmtInt(idea.totals.protein)} g Protein
                </span>
              </div>
              <h3 className="idea-name">{idea.name}</h3>
              <p className="idea-items">{itemsText(idea)}</p>
              <div className="idea-actions">
                <button className="btn btn-small btn-primary" onClick={() => add(slot, idea)}>
                  {later ? `Für ${usual} vormerken` : 'Eintragen'}
                </button>
                {slot.ideas.length > 1 && (
                  <button
                    className="btn btn-small btn-glass glass"
                    onClick={() => setPick((x) => ({ ...x, [slot.meal]: i + 1 }))}
                    aria-label={`Andere Idee für ${MEAL_LABEL[slot.meal]}`}
                  >
                    <RefreshCw size={15} /> Andere Idee
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
