import { ArrowUp, Check, RotateCcw, Square } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { cancelUnload, loadCrashed, loadEngine, modelMb, modelSizeText, refreshStatus, scheduleUnload, useEngine } from '../../lib/coach/engine';
import type { FoodProposal } from '../../lib/coach/food';
import { dateFromKey, todayKey, weekdayLong } from '../../lib/date';
import { fmt1, fmtInt } from '../../lib/format';
import { plural } from '../../lib/portions';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { MEAL_LABEL } from '../nutrition/meals';
import { useCoach, type CoachItem } from './useCoach';

const dayName = (d: string) => (d === todayKey() ? 'heute' : `${weekdayLong(d)}, ${dateFromKey(d).getDate()}.${dateFromKey(d).getMonth() + 1}.`);

/** **fett**, Absätze und Listen mit „- “, mehr Markdown schreibt der Coach nicht */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>
  );
}

function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let para: string[] = [];
  const flushList = () => {
    if (list.length) blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
    list = [];
  };
  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length}>{inline(para.join(' '))}</p>);
    para = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const item = line.match(/^(?:[-•*]|\d+\.)\s+(.*)$/);
    if (item) {
      flushPara();
      list.push(item[1]);
    } else if (!line) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line.replace(/^#+\s*/, ''));
    }
  }
  flushPara();
  flushList();
  return <>{blocks}</>;
}

function FoodCard({ proposal, status, onDecide }: { proposal: FoodProposal; status: 'open' | 'saved' | 'skipped'; onDecide: (save: boolean) => void }) {
  const kcal = proposal.entries.reduce((n, e) => n + e.kcal, 0);
  const protein = proposal.entries.reduce((n, e) => n + e.protein, 0);
  return (
    <div className={`coach-food glass ${status}`}>
      <p className="coach-food-head">
        <Icon name="cutlery" size={16} />
        <span>
          {MEAL_LABEL[proposal.meal]}, {dayName(proposal.date)}
          {proposal.time ? ` um ${proposal.time}` : ''}
        </span>
      </p>
      <ul className="coach-food-list">
        {proposal.entries.map((e, i) => (
          <li key={i}>
            <span className="coach-food-name">
              {e.name}
              <small>
                {e.pieces ? `${fmt1(e.pieces.n)} ${plural(e.pieces.label, e.pieces.n <= 1 ? 1 : e.pieces.n)}, ` : ''}
                {fmtInt(e.grams)} {e.unit}
                {e.estimated ? ', geschätzt' : ''}
              </small>
            </span>
            <span className="num">{fmtInt(e.kcal)} kcal</span>
          </li>
        ))}
      </ul>
      <p className="coach-food-sum">
        Zusammen <strong className="num">{fmtInt(kcal)} kcal</strong> und <span className="num">{fmtInt(protein)} g</span> Protein
      </p>
      {status === 'open' ? (
        <div className="coach-food-actions">
          <button className="btn btn-primary btn-small" onClick={() => onDecide(true)}>
            Eintragen
          </button>
          <button className="btn btn-glass glass btn-small" onClick={() => onDecide(false)}>
            Nicht eintragen
          </button>
        </div>
      ) : (
        <p className="coach-food-done">
          {status === 'saved' ? (
            <>
              <Check size={16} /> Eingetragen
            </>
          ) : (
            'Nicht eingetragen'
          )}
        </p>
      )}
    </div>
  );
}

/** Alles vor dem ersten Gespräch: Gerät prüfen, Modell laden, starten */
function Setup() {
  const { status, progress, mb, error } = useEngine();
  const start = () => loadEngine().catch(() => {});
  // Ist das Laden zuletzt abgestürzt, startet die KI nur noch auf Tippen
  const crashed = loadCrashed();
  const withoutAi = () => useEngine.setState({ withoutAi: true });
  const noAiButton = (
    <>
      <button className="btn btn-glass glass btn-block" onClick={withoutAi}>
        Ohne KI nutzen
      </button>
      <p className="hint-text">Ohne KI schlägt der Coach trotzdem Essen vor, beantwortet Fragen zu Woche, Protein und Wasser und trägt Essen ein.</p>
    </>
  );
  const size = modelMb();
  const busy = status === 'downloading' || status === 'loading';

  return (
    <div className="stack coach-setup">
      <span className="coach-avatar big">
        <Icon name="ai" size={26} />
      </span>
      <h3 className="coach-setup-title">Dein persönlicher Coach</h3>

      {status === 'unsupported' ? (
        <>
          <p>Der Coach ist eine KI, die direkt auf deinem iPhone läuft. Dafür braucht das iPhone iOS 26 oder neuer.</p>
          <p className="hint-text">Unter Einstellungen, Allgemein, Softwareupdate kannst du nachsehen. Nach dem Update funktioniert der Coach hier.</p>
          {noAiButton}
        </>
      ) : busy || (status === 'stored' && !crashed) || status === 'checking' ? (
        <>
          <p>{status === 'downloading' ? 'Der Coach wird geladen. Lass die App dabei offen.' : 'Der Coach wird gestartet.'}</p>
          <div className="coach-progress">
            <div className="bar" style={{ color: 'var(--carbs)' }}>
              <span style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="hint-text num">
              {status === 'downloading' && mb > 0 ? `${fmtInt(mb)} von etwa ${fmtInt(size)} MB` : `${Math.round(progress * 100)} %`}
            </p>
          </div>
        </>
      ) : (
        <>
          <p>
            Er kennt deine Ziele und alles, was du einträgst. Er beantwortet Fragen zu Essen, Training und Schlaf und trägt Essen für dich ein, wenn
            du schreibst, was du gegessen hast.
          </p>
          <p>
            Die KI läuft direkt auf deinem iPhone. Das kostet nichts und braucht kein Konto, und was du schreibst, bleibt auf dem Gerät. Sie ist
            kleiner als große Chat-KIs, antwortet also einfacher und kann sich auch mal irren.
          </p>
          <p className="hint-text">
            Dafür lädt die App einmal etwa {modelSizeText()} herunter, am besten im WLAN. Danach geht der
            Coach auch offline.
          </p>
          {crashed && (
            <p className="hint-text warn">
              Beim Starten der KI ist die App zuletzt abgestürzt, wahrscheinlich war zu wenig Speicher frei. Schließ andere Apps und versuch es nochmal,
              oder nutz den Coach ohne KI.
            </p>
          )}
          {error && <p className="hint-text warn">{error}</p>}
          <button className="btn btn-primary btn-block" onClick={start}>
            {error || crashed ? 'Nochmal versuchen' : status === 'stored' ? 'KI starten' : 'Coach laden'}
          </button>
          {noAiButton}
        </>
      )}
    </div>
  );
}

const SUGGESTIONS = ['Was soll ich heute noch essen?', 'Wie lief meine Woche?', 'Wie komme ich auf mein Protein?'];

function Intro({ name, onPick, onFood }: { name: string; onPick: (q: string) => void; onFood: () => void }) {
  return (
    <div className="coach-intro">
      <span className="coach-avatar big">
        <Icon name="ai" size={26} />
      </span>
      <p className="coach-hello">Hi {name}! Ich kenne deine Ziele und alles, was du einträgst.</p>
      <p className="hint-text">
        Frag mich etwas oder schreib, was du gegessen hast, zum Beispiel „2 Brötchen mit Käse“. Mit „Merk dir …“ merke ich mir etwas über dich.
      </p>
      <div className="coach-suggest">
        {SUGGESTIONS.map((q) => (
          <button key={q} className="chip" onClick={() => onPick(q)}>
            {q}
          </button>
        ))}
        <button className="chip" onClick={onFood}>
          <Icon name="cutlery" size={15} /> Essen eintragen
        </button>
      </div>
    </div>
  );
}

function Message({ item, onDecide }: { item: CoachItem; onDecide: (save: boolean) => void }) {
  switch (item.kind) {
    case 'user':
      return (
        <div className="coach-msg me">
          <div className="coach-bubble">{item.text}</div>
        </div>
      );
    case 'coach':
      return (
        <div className="coach-msg">
          <div className="coach-bubble">
            <RichText text={item.text} />
          </div>
        </div>
      );
    case 'food':
      return <FoodCard proposal={item.proposal} status={item.status} onDecide={onDecide} />;
    case 'note':
      return <p className="coach-note">{item.text}</p>;
  }
}

export function CoachSheet() {
  const { close } = useUI();
  const status = useEngine((s) => s.status);
  const withoutAi = useEngine((s) => !!s.withoutAi);
  const name = useStore((s) => s.profile?.name ?? '');
  const { convo, busy, phase, live, error, load, send, retry, stop, decide, reset } = useCoach();
  const [text, setText] = useState('');
  const [confirmNew, setConfirmNew] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Beim Öffnen: Gespräch laden, KI starten, falls sie schon da ist. Nach dem Schließen gibt sie den Speicher bald frei.
  useEffect(() => {
    load();
    cancelUnload();
    refreshStatus();
    return () => scheduleUnload();
  }, [load]);

  // Ist die KI schon heruntergeladen, startet sie von selbst, auch nach einem Absturz
  useEffect(() => {
    if (status === 'stored' && !withoutAi && !loadCrashed()) loadEngine().catch(() => {});
  }, [status, withoutAi]);

  const items = convo.items;

  // Immer die neueste Nachricht zeigen
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [items.length, live, busy, error]);

  // Das Eingabefeld wächst mit, bis etwa fünf Zeilen
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  useEffect(() => {
    if (!confirmNew) return;
    const t = setTimeout(() => setConfirmNew(false), 3500);
    return () => clearTimeout(t);
  }, [confirmNew]);

  const submit = (q = text) => {
    const msg = q.trim();
    if (busy || !msg) return;
    send(msg);
    setText('');
  };

  const startFood = () => {
    setText('Ich hatte ');
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const startNew = () => {
    if (!confirmNew) return setConfirmNew(true);
    setConfirmNew(false);
    reset();
  };

  if (status !== 'ready' && !withoutAi) {
    return (
      <Sheet title="KI-Coach" onClose={close} tall>
        <Setup />
      </Sheet>
    );
  }

  const canSend = !busy && text.trim().length > 0;

  return (
    <Sheet
      title="Coach"
      onClose={close}
      tall
      className="coach-sheet"
      action={
        items.length > 0 ? (
          <button className="link-btn" onClick={startNew} disabled={busy}>
            {confirmNew ? 'Wirklich neu?' : 'Neu'}
          </button>
        ) : undefined
      }
      footer={
        <div className="coach-compose">
          <div className="coach-bar">
            <textarea
              ref={inputRef}
              className="coach-input"
              rows={1}
              value={text}
              placeholder="Frag deinen Coach"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Am Computer schickt Enter ab, Umschalt+Enter macht eine neue Zeile
                if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            {busy && phase === 'writing' ? (
              <button className="icon-btn accent" aria-label="Antwort stoppen" onClick={stop}>
                <Square size={15} fill="currentColor" />
              </button>
            ) : (
              <button className="icon-btn accent" aria-label="Senden" onClick={() => submit()} disabled={!canSend}>
                <ArrowUp size={21} />
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="coach-thread">
        {withoutAi && !error && (
          <div className="coach-offline">
            <span>Gerade ohne KI</span>
            <button className="link-btn" onClick={retry} disabled={busy}>
              KI starten
            </button>
          </div>
        )}
        {items.length === 0 && !busy && <Intro name={name} onPick={(q) => submit(q)} onFood={startFood} />}
        {items.map((it) => (
          <Message key={it.id} item={it} onDecide={(save) => decide(it.id, save)} />
        ))}
        {busy && (
          <div className="coach-msg">
            {live ? (
              <div className="coach-bubble">
                <RichText text={live} />
              </div>
            ) : (
              <div className="coach-typing" aria-label={phase === 'food' ? 'Der Coach erkennt dein Essen' : 'Der Coach denkt nach'}>
                <span />
                <span />
                <span />
              </div>
            )}
          </div>
        )}
        {error && (
          <div className="coach-error">
            <p>{error.text}</p>
            {error.retry && (
              <button className="btn btn-glass glass btn-small" onClick={retry}>
                <RotateCcw size={15} /> {withoutAi ? 'KI neu starten' : 'Nochmal versuchen'}
              </button>
            )}
            {error.detail && <p className="coach-error-detail">Fehler: {error.detail}</p>}
          </div>
        )}
        <div ref={endRef} />
      </div>
    </Sheet>
  );
}
