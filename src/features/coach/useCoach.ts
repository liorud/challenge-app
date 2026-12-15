import type Anthropic from '@anthropic-ai/sdk';
import { create } from 'zustand';
import { costOf, describeError, makeClient, streamReply, type Msg } from '../../lib/coach/api';
import { dayDetail, snapshotBody, snapshotHeader } from '../../lib/coach/context';
import { CONVO_KEY, idbDel, idbGet, idbSet } from '../../lib/coach/db';
import { useCoachKey } from '../../lib/coach/key';
import { invalid, parseDate, parseFood, parseNote } from '../../lib/coach/tools';
import { todayKey } from '../../lib/date';
import { fmtInt } from '../../lib/format';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { isFuture, suggestTime } from '../nutrition/meals';

type ToolResult = Anthropic.Beta.BetaToolResultBlockParam;
type Block = Anthropic.Beta.BetaContentBlockParam;

export interface Convo {
  messages: Msg[];
  /** Ergebnisse von Werkzeugen, die mit der nächsten Nachricht mitgehen */
  pending: ToolResult[];
  /** Was aus den Essensvorschlägen wurde, nach ID des Werkzeugaufrufs */
  decisions: Record<string, 'saved' | 'skipped'>;
  /** Der zuletzt geschickte Stand der App, ohne Uhrzeit */
  lastBody?: string;
  /** Ungefähre Kosten in US-Dollar */
  cost: number;
  updated: string;
}

export interface CoachError {
  text: string;
  retry: boolean;
  key?: boolean;
}

const fresh = (): Convo => ({ messages: [], pending: [], decisions: {}, cost: 0, updated: new Date().toISOString() });

/** Ein neuer Tag nach längerer Pause beginnt ein neues Gespräch. Deine Einträge kennt der Coach trotzdem. */
const stale = (c: Convo) =>
  c.updated.slice(0, 10) !== new Date().toISOString().slice(0, 10) && Date.now() - Date.parse(c.updated) > 6 * 3600_000;

const r1 = (n: number) => Math.round(n * 10) / 10;

interface CoachState {
  convo: Convo;
  busy: boolean;
  /** Text der Antwort, die gerade hereinkommt */
  live: string;
  error: CoachError | null;
  load: () => Promise<void>;
  send: (text: string, images: string[]) => Promise<void>;
  retry: () => Promise<void>;
  stop: () => void;
  decide: (toolUseId: string, save: boolean) => void;
  reset: () => void;
}

let controller: AbortController | null = null;

export const useCoach = create<CoachState>((set, get) => {
  const persist = () => {
    const convo = { ...get().convo, updated: new Date().toISOString() };
    set({ convo });
    idbSet(CONVO_KEY, convo).catch((e) => console.warn('Gespräch nicht gespeichert', e));
  };
  const update = (fn: (c: Convo) => Convo) => set((s) => ({ convo: fn(s.convo) }));

  /** Holt Antworten, bis der Coach fertig ist oder auf eine Bestätigung wartet */
  async function run() {
    const key = useCoachKey.getState().key;
    if (!key) return;
    const client = makeClient(key);
    controller = new AbortController();
    set({ busy: true, live: '', error: null });
    try {
      for (let round = 0; round < 8; round++) {
        let live = '';
        const msg = await streamReply(
          client,
          get().convo.messages,
          (d) => {
            live += d;
            set({ live });
          },
          controller.signal
        );
        update((c) => ({ ...c, cost: c.cost + costOf(msg.usage) }));

        // Eine Ablehnung kann einen Werkzeugaufruf mitten in der Eingabe abschneiden: nichts davon ausführen
        if (msg.stop_reason === 'refusal') {
          set({ error: { text: 'Darauf kann der Coach nicht antworten. Versuch es mit einer anderen Frage.', retry: false } });
          return;
        }
        const calls = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
        if (msg.stop_reason === 'max_tokens' && calls.length) {
          set({ error: { text: 'Die Antwort wurde abgeschnitten. Versuch es nochmal.', retry: true } });
          return;
        }
        update((c) => ({ ...c, messages: [...c.messages, { role: 'assistant', content: msg.content }] }));
        set({ live: '' });
        if (msg.stop_reason !== 'tool_use' || !calls.length) return;

        const results: ToolResult[] = [];
        let waiting = false;
        for (const call of calls) {
          const fail = (content: string): ToolResult => ({ type: 'tool_result', tool_use_id: call.id, is_error: true, content });
          if (call.name === 'essen_eintragen') {
            // Wartet auf „Eintragen“ oder „Nicht eintragen“
            if (parseFood(call.input)) waiting = true;
            else results.push(fail(invalid(call.input)));
          } else if (call.name === 'tag_ansehen') {
            const date = parseDate(call.input);
            if (date) results.push({ type: 'tool_result', tool_use_id: call.id, content: `${date}:\n${dayDetail(useStore.getState(), date)}` });
            else results.push(fail(invalid(call.input)));
          } else if (call.name === 'merken') {
            const note = parseNote(call.input);
            if (note) {
              useStore.getState().addCoachNote(note);
              results.push({ type: 'tool_result', tool_use_id: call.id, content: 'Gemerkt.' });
            } else results.push(fail(invalid(call.input)));
          } else {
            results.push(fail('Dieses Werkzeug gibt es nicht.'));
          }
        }
        if (waiting) {
          update((c) => ({ ...c, pending: [...c.pending, ...results] }));
          return;
        }
        update((c) => ({ ...c, messages: [...c.messages, { role: 'user', content: results }] }));
      }
    } catch (err) {
      const e = describeError(err);
      if (e) set({ error: e });
    } finally {
      controller = null;
      set({ busy: false, live: '' });
      persist();
    }
  }

  return {
    convo: fresh(),
    busy: false,
    live: '',
    error: null,

    load: async () => {
      if (get().busy) return;
      try {
        const saved = await idbGet<Convo>(CONVO_KEY);
        if (get().busy) return;
        set({ convo: saved && !stale(saved) ? saved : fresh() });
      } catch (e) {
        console.warn('Gespräch nicht geladen', e);
      }
    },

    send: async (text, images) => {
      if (get().busy || (!text && !images.length)) return;
      const c = structuredClone(get().convo);
      const content: Block[] = [];

      // Offene Werkzeugaufrufe abschließen: wer weiterschreibt, hat den Vorschlag nicht bestätigt
      const last = c.messages[c.messages.length - 1];
      if (last?.role === 'assistant' && Array.isArray(last.content)) {
        const answered = new Set(c.pending.map((r) => r.tool_use_id));
        for (const b of last.content) {
          if (b.type !== 'tool_use' || answered.has(b.id)) continue;
          c.pending.push({ type: 'tool_result', tool_use_id: b.id, content: 'Nicht eingetragen: Die Person hat nicht bestätigt und stattdessen weitergeschrieben.' });
          c.decisions[b.id] = 'skipped';
        }
      }
      content.push(...c.pending);
      c.pending = [];

      const s = useStore.getState();
      const body = snapshotBody(s);
      const stand = body === c.lastBody ? 'Sonst unverändert seit dem letzten Stand.' : body;
      content.push({ type: 'text', text: `<app_stand>\n${snapshotHeader()}\n${stand}\n</app_stand>` });
      c.lastBody = body;

      for (const data of images) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } });
      if (text) content.push({ type: 'text', text });
      c.messages.push({ role: 'user', content });
      set({ convo: c, error: null });
      persist();
      await run();
    },

    retry: async () => {
      if (!get().busy) await run();
    },

    stop: () => controller?.abort(),

    decide: (id, save) => {
      const c = get().convo;
      if (c.decisions[id]) return;
      const call = c.messages
        .flatMap((m) => (m.role === 'assistant' && Array.isArray(m.content) ? m.content : []))
        .find((b): b is Anthropic.Beta.BetaToolUseBlockParam => b.type === 'tool_use' && b.id === id);
      const input = call && parseFood(call.input);
      if (!input) return;

      let content = 'Nicht eingetragen: Die Person hat den Vorschlag abgelehnt.';
      if (save) {
        const date = input.date ?? todayKey();
        const { addFood } = useStore.getState();
        let planned: string | undefined;
        for (const e of input.entries) {
          // Ohne eigene Uhrzeit gilt die einer anderen Zeile derselben Mahlzeit
          const time = e.time ?? input.entries.find((x) => x.meal === e.meal && x.time)?.time ?? suggestTime(date, e.meal);
          const later = date > todayKey() || isFuture(date, time);
          if (later) planned = time;
          addFood({
            date,
            time,
            meal: e.meal,
            name: e.name,
            grams: r1(e.grams),
            unit: e.unit,
            pieces: e.pieces ? { n: e.pieces, label: e.pieceLabel ?? 'Stück' } : undefined,
            planned: later || undefined,
            naturalSugar: e.naturalSugar || undefined,
            kcal: Math.round(e.kcal),
            protein: r1(e.protein),
            carbs: r1(e.carbs),
            fat: r1(e.fat),
            fiber: e.fiber === undefined ? undefined : r1(e.fiber),
            sugar: e.sugar === undefined ? undefined : r1(e.sugar)
          });
        }
        const kcal = input.entries.reduce((n, e) => n + e.kcal, 0);
        content = `Eingetragen für ${date}: ${input.entries.length} ${input.entries.length === 1 ? 'Eintrag' : 'Einträge'}, zusammen ${Math.round(kcal)} kcal.${
          planned ? ` Vorgemerkt für ${planned} Uhr, zählt ab dann.` : ''
        }`;
        useUI.getState().toast({
          title: planned ? `Vorgemerkt für ${planned} Uhr` : 'Eingetragen',
          body: `${input.entries.map((e) => e.name).join(', ')}, ${fmtInt(kcal)} kcal`
        });
      }
      update((cv) => ({
        ...cv,
        pending: [...cv.pending, { type: 'tool_result', tool_use_id: id, content }],
        decisions: { ...cv.decisions, [id]: save ? 'saved' : 'skipped' }
      }));
      persist();
    },

    reset: () => {
      controller?.abort();
      set({ convo: fresh(), error: null, live: '' });
      idbDel(CONVO_KEY).catch(() => {});
    }
  };
});
