import type Anthropic from '@anthropic-ai/sdk';
import { ArrowUp, Camera, Check, RotateCcw, Square, X } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Field } from '../../components/Form';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { shrinkImage } from '../../lib/coach/image';
import { looksLikeKey, useCoachKey } from '../../lib/coach/key';
import { parseFood, parseNote, type FoodInput } from '../../lib/coach/tools';
import { dateFromKey, todayKey, weekdayLong } from '../../lib/date';
import { fmt1, fmt2, fmtInt } from '../../lib/format';
import { plural } from '../../lib/portions';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { MEAL_LABEL } from '../nutrition/meals';
import { useCoach, type Convo } from './useCoach';

type Item =
  | { kind: 'user'; key: string; text: string; images: string[] }
  | { kind: 'coach'; key: string; text: string }
  | { kind: 'food'; key: string; id: string; input: FoodInput; status: 'open' | 'saved' | 'skipped' }
  | { kind: 'note'; key: string; text: string };

const dayName = (d: string) => (d === todayKey() ? 'heute' : `${weekdayLong(d)}, ${dateFromKey(d).getDate()}.${dateFromKey(d).getMonth() + 1}.`);

/** Der Verlauf, wie er im Chat erscheint: ohne Stand der App, Denkschritte und Werkzeug-Ergebnisse */
function toItems(c: Convo): Item[] {
  const items: Item[] = [];
  c.messages.forEach((m, i) => {
    if (typeof m.content === 'string') {
      if (m.role !== 'system') items.push({ kind: m.role === 'user' ? 'user' : 'coach', key: `${i}`, text: m.content, images: [] } as Item);
      return;
    }
    if (m.role === 'user') {
      const blocks = m.content as Anthropic.Beta.BetaContentBlockParam[];
      const text = blocks
        .filter((b): b is Anthropic.Beta.BetaTextBlockParam => b.type === 'text' && !b.text.startsWith('<app_stand>'))
        .map((b) => b.text)
        .join('\n');
      const images = blocks.flatMap((b) => (b.type === 'image' && b.source.type === 'base64' ? [b.source.data] : []));
      if (text || images.length) items.push({ kind: 'user', key: `${i}`, text, images });
      return;
    }
    if (m.role !== 'assistant') return;
    let text = '';
    const flush = (j: number) => {
      if (text.trim()) items.push({ kind: 'coach', key: `${i}-${j}`, text: text.trim() });
      text = '';
    };
    (m.content as Anthropic.Beta.BetaContentBlockParam[]).forEach((b, j) => {
      if (b.type === 'text') text += b.text;
      if (b.type !== 'tool_use') return;
      flush(j);
      if (b.name === 'essen_eintragen') {
        const input = parseFood(b.input);
        if (input) items.push({ kind: 'food', key: b.id, id: b.id, input, status: c.decisions[b.id] ?? 'open' });
      } else if (b.name === 'merken') {
        const note = parseNote(b.input);
        if (note) items.push({ kind: 'note', key: b.id, text: `Gemerkt: ${note}` });
      } else if (b.name === 'tag_ansehen') {
        const date = (b.input as { date?: string }).date;
        if (date) items.push({ kind: 'note', key: b.id, text: `Hat sich ${dayName(date)} angesehen` });
      }
    });
    flush(-1);
  });
  return items;
}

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

function FoodCard({ item, onDecide }: { item: Extract<Item, { kind: 'food' }>; onDecide: (save: boolean) => void }) {
  const { input, status } = item;
  const date = input.date ?? todayKey();
  const kcal = input.entries.reduce((n, e) => n + e.kcal, 0);
  const protein = input.entries.reduce((n, e) => n + e.protein, 0);
  const meals = [...new Set(input.entries.map((e) => MEAL_LABEL[e.meal]))].join(' und ');
  const time = input.entries.find((e) => e.time)?.time;
  return (
    <div className={`coach-food glass ${status}`}>
      <p className="coach-food-head">
        <Icon name="cutlery" size={16} />
        <span>
          {meals}, {dayName(date)}
          {time ? ` um ${time}` : ''}
        </span>
      </p>
      <ul className="coach-food-list">
        {input.entries.map((e, i) => (
          <li key={i}>
            <span className="coach-food-name">
              {e.name}
              <small>
                {e.pieces ? `${fmt1(e.pieces)} ${plural(e.pieceLabel ?? 'Stück', e.pieces <= 1 ? 1 : e.pieces)}, ` : ''}
                {fmtInt(e.grams)} {e.unit}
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

function KeySetup() {
  const setKey = useCoachKey((s) => s.setKey);
  const [value, setValue] = useState('');
  const ok = looksLikeKey(value);
  return (
    <div className="stack coach-setup">
      <span className="coach-avatar big">
        <Icon name="ai" size={26} />
      </span>
      <h3 className="coach-setup-title">Dein persönlicher Coach</h3>
      <p>
        Der Coach ist Claude, eine KI von Anthropic. Er kennt dein Profil, deine Ziele und alles, was du einträgst. Er beantwortet Fragen zu
        Essen, Training und Schlaf und trägt Essen für dich ein, auch von einem Foto.
      </p>
      <p className="hint-text">
        Dafür braucht die App einen eigenen API-Schlüssel von Anthropic. Bezahlt wird pro Nachricht, meist 2 bis 5 Cent, mit Foto etwas mehr.
      </p>
      <ol className="coach-steps">
        <li>In der Anthropic Console anmelden und unter Billing Guthaben aufladen, zum Beispiel 5 $.</li>
        <li>Unter API Keys einen Schlüssel erstellen und kopieren.</li>
        <li>Hier einfügen und speichern.</li>
      </ol>
      <a className="btn btn-glass glass btn-block coach-link" href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">
        Anthropic Console öffnen
      </a>
      <Field label="API-Schlüssel">
        <div className="input-wrap">
          <input
            className="input"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="sk-ant-…"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
      </Field>
      {value && !ok && <p className="hint-text warn">Ein Schlüssel beginnt mit sk-ant- und ist ziemlich lang.</p>}
      <button className="btn btn-primary btn-block" disabled={!ok} onClick={() => setKey(value)}>
        Schlüssel speichern
      </button>
      <p className="hint-text">
        Der Schlüssel bleibt nur auf diesem Gerät und kommt nicht ins Backup. Für die Antworten schickt die App deine Einträge, die Notizen des
        Coachs und deine Fotos an Anthropic. Leg in der Console am besten ein monatliches Ausgabenlimit fest.
      </p>
    </div>
  );
}

const SUGGESTIONS = ['Was soll ich heute noch essen?', 'Wie lief meine Woche?', 'Wie komme ich auf mein Protein?'];

function Intro({ name, onPick, onPhoto }: { name: string; onPick: (q: string) => void; onPhoto: () => void }) {
  return (
    <div className="coach-intro">
      <span className="coach-avatar big">
        <Icon name="ai" size={26} />
      </span>
      <p className="coach-hello">Hi {name}! Ich kenne deine Ziele und alles, was du einträgst.</p>
      <p className="hint-text">Frag mich etwas oder schick ein Foto von deinem Essen, dann trage ich es für dich ein.</p>
      <div className="coach-suggest">
        {SUGGESTIONS.map((q) => (
          <button key={q} className="chip" onClick={() => onPick(q)}>
            {q}
          </button>
        ))}
        <button className="chip" onClick={onPhoto}>
          <Camera size={15} /> Foto vom Essen
        </button>
      </div>
    </div>
  );
}

export function CoachSheet() {
  const { close, toast } = useUI();
  const apiKey = useCoachKey((s) => s.key);
  const setKey = useCoachKey((s) => s.setKey);
  const name = useStore((s) => s.profile?.name ?? '');
  const { convo, busy, live, error, load, send, retry, stop, decide, reset } = useCoach();
  const [text, setText] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [confirmNew, setConfirmNew] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    load();
  }, [load]);

  const items = useMemo(() => toItems(convo), [convo]);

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
    if (busy || (!msg && !images.length)) return;
    send(msg, images);
    setText('');
    setImages([]);
  };

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const room = 3 - images.length;
    try {
      const shrunk = await Promise.all([...files].slice(0, room).map((f) => shrinkImage(f)));
      setImages((prev) => [...prev, ...shrunk].slice(0, 3));
      inputRef.current?.focus();
    } catch {
      toast({ title: 'Foto ließ sich nicht öffnen', body: 'Versuch es mit einem anderen Foto.' });
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const startNew = () => {
    if (!confirmNew) return setConfirmNew(true);
    setConfirmNew(false);
    reset();
  };

  if (!apiKey) {
    return (
      <Sheet title="KI-Coach" onClose={close} tall>
        <KeySetup />
      </Sheet>
    );
  }

  const canSend = !busy && (text.trim().length > 0 || images.length > 0);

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
          {images.length > 0 && (
            <div className="coach-attach">
              {images.map((data, i) => (
                <div key={i} className="coach-thumb">
                  <img src={`data:image/jpeg;base64,${data}`} alt={`Foto ${i + 1}`} />
                  <button aria-label="Foto entfernen" onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}>
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="coach-bar">
            <button className="icon-btn plain" aria-label="Foto hinzufügen" onClick={() => fileRef.current?.click()} disabled={images.length >= 3}>
              <Camera size={20} />
            </button>
            <textarea
              ref={inputRef}
              className="coach-input"
              rows={1}
              value={text}
              placeholder={images.length ? 'Was ist das? (optional)' : 'Frag deinen Coach'}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Am Computer schickt Enter ab, Umschalt+Enter macht eine neue Zeile
                if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            {busy ? (
              <button className="icon-btn accent" aria-label="Antwort stoppen" onClick={stop}>
                <Square size={15} fill="currentColor" />
              </button>
            ) : (
              <button className="icon-btn accent" aria-label="Senden" onClick={() => submit()} disabled={!canSend}>
                <ArrowUp size={21} />
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
        </div>
      }
    >
      <div className="coach-thread">
        {items.length === 0 && !busy && <Intro name={name} onPick={(q) => submit(q)} onPhoto={() => fileRef.current?.click()} />}
        {items.map((it) => {
          switch (it.kind) {
            case 'user':
              return (
                <div key={it.key} className="coach-msg me">
                  {it.images.length > 0 && (
                    <div className="coach-photos">
                      {it.images.map((data, i) => (
                        <img key={i} src={`data:image/jpeg;base64,${data}`} alt="Dein Foto" />
                      ))}
                    </div>
                  )}
                  {it.text && <div className="coach-bubble">{it.text}</div>}
                </div>
              );
            case 'coach':
              return (
                <div key={it.key} className="coach-msg">
                  <div className="coach-bubble">
                    <RichText text={it.text} />
                  </div>
                </div>
              );
            case 'food':
              return <FoodCard key={it.key} item={it} onDecide={(save) => decide(it.id, save)} />;
            case 'note':
              return (
                <p key={it.key} className="coach-note">
                  {it.text}
                </p>
              );
          }
        })}
        {busy && (
          <div className="coach-msg">
            {live ? (
              <div className="coach-bubble">
                <RichText text={live} />
              </div>
            ) : (
              <div className="coach-typing" aria-label="Der Coach schreibt">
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
                <RotateCcw size={15} /> Nochmal versuchen
              </button>
            )}
            {error.key && (
              <button className="btn btn-glass glass btn-small" onClick={() => setKey(null)}>
                Schlüssel ändern
              </button>
            )}
          </div>
        )}
        {convo.cost >= 0.005 && <p className="coach-cost">Dieses Gespräch hat bisher etwa {fmtUsd(convo.cost)} gekostet.</p>}
        <div ref={endRef} />
      </div>
    </Sheet>
  );
}

const fmtUsd = (usd: number) => `${fmt2(usd)} $`;
