import { Icon } from '../components/Icon';
import { useMemo } from 'react';
import { Heatmap } from '../components/Charts';
import { CATEGORY_LABEL, evaluate, type AchievementCategory, type EvaluatedAchievement } from '../lib/achievements';
import { addDays, startOfWeek, todayKey } from '../lib/date';
import { fmt1, fmtInt } from '../lib/format';
import { activeDays, currentStreak, longestStreak } from '../lib/stats';
import { useStore } from '../store/useStore';

const fmtValue = (a: EvaluatedAchievement, v: number) => (a.target >= 1000 ? fmtInt(v) : Number.isInteger(a.target) ? fmtInt(Math.floor(v)) : fmt1(v));

export function Achievements() {
  const s = useStore();
  const today = todayKey();
  const list = useMemo(() => evaluate(s), [s]);
  const days = useMemo(() => activeDays(s), [s]);
  const workoutDays = useMemo(() => new Set([...s.cardio.map((c) => c.date), ...s.strength.map((w) => w.date)]), [s.cardio, s.strength]);
  const current = currentStreak(days);
  const longest = longestStreak(days);
  const doneCount = list.filter((a) => a.done).length;

  // 16 Wochen, beginnend an einem Montag
  const firstDay = addDays(startOfWeek(today), -15 * 7);
  const calendar = Array.from({ length: 16 * 7 }, (_, i) => addDays(firstDay, i));

  const nextUp = list.filter((a) => !a.done && a.ratio > 0).sort((a, b) => b.ratio - a.ratio)[0];
  const categories = Object.keys(CATEGORY_LABEL) as AchievementCategory[];

  return (
    <div className="screen">
      <header className="screen-head">
        <h1 className="large-title">Erfolge</h1>
        <span className="badge">
          <span className="num">{doneCount}</span>
          <span>von {list.length}</span>
        </span>
      </header>

      <div className="glass card streak-card">
        <div className="streak-main">
          <span className={`streak-flame ${current > 0 ? 'lit' : ''}`}>
            <Icon name="fire" size={30} />
          </span>
          <div>
            <span className="num streak-num">{current}</span>
            <span className="streak-unit">{current === 1 ? 'Tag in Folge' : 'Tage in Folge'}</span>
          </div>
        </div>
        <dl className="streak-facts">
          <div>
            <dt>Längste Serie</dt>
            <dd className="num">{longest} Tage</dd>
          </div>
          <div>
            <dt>Aktive Tage</dt>
            <dd className="num">{days.size}</dd>
          </div>
        </dl>
        <p className="hint-text">
          {days.has(today)
            ? 'Heute zählt schon. Ein Tag zählt, wenn du Essen einträgst oder trainierst.'
            : current > 0
              ? 'Trag heute noch etwas ein, damit deine Serie weiterläuft.'
              : 'Ein Tag zählt, wenn du Essen einträgst oder trainierst.'}
        </p>
        <div className="divider" />
        <Heatmap days={calendar} today={today} level={(d) => (!days.has(d) ? 0 : workoutDays.has(d) ? 2 : 1)} />
      </div>

      {nextUp && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Als Nächstes</h2>
          </div>
          <AchievementCard a={nextUp} wide />
        </section>
      )}

      {categories.map((c) => {
        const items = list.filter((a) => a.category === c);
        if (!items.length) return null;
        return (
          <section key={c} className="section">
            <div className="section-head">
              <h2 className="section-title">{CATEGORY_LABEL[c]}</h2>
              <span className="muted num">
                {items.filter((a) => a.done).length}/{items.length}
              </span>
            </div>
            <div className="ach-grid">
              {items.map((a) => (
                <AchievementCard key={a.id} a={a} unlockedAt={s.unlocked[a.id]} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function AchievementCard({ a, unlockedAt, wide }: { a: EvaluatedAchievement; unlockedAt?: string; wide?: boolean }) {
  return (
    <article className={`ach glass ${a.done ? 'done' : 'locked'} ${wide ? 'wide' : ''} cat-${a.category}`}>
      <span className="ach-medal" aria-hidden="true">
        <Icon name={a.icon} size={22} />
        {!a.done && (
          <span className="ach-lock">
            <Icon name="lock" size={10} />
          </span>
        )}
      </span>
      <div className="ach-text">
        <h3 className="ach-title">{a.title}</h3>
        <p className="ach-desc">{a.description}</p>
      </div>
      {a.done ? (
        <p className="ach-meta">
          {unlockedAt ? `Freigeschaltet am ${new Date(unlockedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Freigeschaltet'}
        </p>
      ) : (
        <div className="ach-progress">
          <div className="bar">
            <span style={{ width: `${a.ratio * 100}%` }} />
          </div>
          {a.target > 1 && (
            <span className="ach-meta num">
              {fmtValue(a, a.value)} / {fmtValue(a, a.target)} {a.unit ?? ''}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
