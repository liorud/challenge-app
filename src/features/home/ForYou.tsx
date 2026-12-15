import { X } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { calcGoals } from '../../lib/calc';
import { fmtInt } from '../../lib/format';
import { buildTips, type Tip, type TipAction } from '../../lib/suggest';
import type { DayKey, MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { MEAL_TO } from '../nutrition/meals';

/** Höchstens zwei persönliche Hinweise, mit einem Tipp erledigt */
export function ForYou({ today, meal }: { today: DayKey; meal: MealType }) {
  const s = useStore();
  const { open, toast } = useUI();
  const tips = buildTips(s, today, meal).slice(0, 2);
  if (!tips.length) return null;

  const run = (a: TipAction) => {
    switch (a.kind) {
      case 'copy-meal': {
        s.copyFoods(a.entries, today, a.meal);
        const kcal = a.entries.reduce((sum, f) => sum + f.kcal, 0);
        toast({ title: `${MEAL_TO[a.meal]} hinzugefügt`, body: `${a.entries.length === 1 ? '1 Eintrag' : `${a.entries.length} Einträge`}, ${fmtInt(kcal)} kcal` });
        break;
      }
      case 'open-product':
        open({ kind: 'product', item: a.item, date: today, meal: a.meal });
        break;
      case 'open-food':
        open({ kind: 'food-add', date: today, meal: a.meal });
        break;
      case 'open-strength':
      case 'open-fitness':
        open({ kind: 'fitness-add' });
        break;
      case 'open-weight':
        open({ kind: 'weight' });
        break;
      case 'open-steps':
        open({ kind: 'steps' });
        break;
      case 'add-water':
        s.addWater(today, a.ml);
        break;
      case 'apply-tdee': {
        s.updateProfile({ tdeeMeasured: a.tdee });
        const next = calcGoals({ ...s.profile!, tdeeMeasured: a.tdee }, s.goals);
        toast({ title: 'Ziele angepasst', body: `Neues Tagesziel: ${fmtInt(next.kcal)} kcal` });
        break;
      }
    }
  };

  const dismiss = (t: Tip) => {
    if (t.id === 'tdee') s.setSettings({ tdeeHintDismissed: today });
  };

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Für dich</h2>
      </div>
      <div className="list glass tips">
        {tips.map((t) => (
          <div key={t.id} className="row tip">
            <span className="row-icon" style={{ color: t.color }}>
              <Icon name={t.icon} size={19} />
            </span>
            <span className="row-main">
              <span className="row-title tip-title">{t.title}</span>
              <span className="row-sub wrap">{t.body}</span>
              {t.action && (
                <span className="tip-actions">
                  <button className="btn btn-small btn-primary" onClick={() => run(t.action!.do)}>
                    {t.action.label}
                  </button>
                </span>
              )}
            </span>
            {t.dismissable && (
              <button className="icon-btn plain tip-close" aria-label="Hinweis ausblenden" onClick={() => dismiss(t)}>
                <X size={16} />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
