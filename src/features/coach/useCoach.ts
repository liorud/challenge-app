import { create } from 'zustand';
import { appAnswer } from '../../lib/coach/answers';
import { looksLikeFood, recognizeFood, type FoodProposal } from '../../lib/coach/food';
import { CHAT_KEY, idbDel, idbGet, idbSet, OLD_KEYS } from '../../lib/coach/db';
import { loadEngine, stopChat, streamChat, unloadEngine, useEngine, type Msg } from '../../lib/coach/engine';
import { snapshot } from '../../lib/coach/snapshot';
import { todayKey, uid } from '../../lib/date';
import { fmtInt } from '../../lib/format';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { isFuture, MEAL_TO, suggestTime } from '../nutrition/meals';

export type CoachItem =
  | { kind: 'user'; id: string; text: string }
  | { kind: 'coach'; id: string; text: string }
  | { kind: 'food'; id: string; proposal: FoodProposal; status: 'open' | 'saved' | 'skipped' }
  | { kind: 'note'; id: string; text: string };

export interface Convo {
  items: CoachItem[];
  updated: string;
}

export interface CoachError {
  text: string;
  retry: boolean;
  /** Die technische Meldung, klein darunter, damit man sie weitergeben kann */
  detail?: string;
}

const fresh = (): Convo => ({ items: [], updated: new Date().toISOString() });

/** Ein neuer Tag nach längerer Pause beginnt ein neues Gespräch. Deine Einträge kennt der Coach trotzdem. */
const stale = (c: Convo) =>
  !Array.isArray(c.items) ||
  (c.updated.slice(0, 10) !== new Date().toISOString().slice(0, 10) && Date.now() - Date.parse(c.updated) > 6 * 3600_000);

/** Was gerade passiert, für die Anzeige */
export type Phase = 'idle' | 'food' | 'thinking' | 'writing';

function systemPrompt() {
  const p = useStore.getState().profile;
  const name = p?.name || 'die Person';
  const young = p && p.age < 18;
  return [
    `Du bist der persönliche Coach in einer Fitness- und Ernährungs-App und sprichst mit ${name}.`,
    'Antworte auf Deutsch, per du und freundlich, in höchstens 3 kurzen, einfachen Sätzen. Komm direkt zur Sache, ohne Einleitung.',
    'Die Daten aus der App stehen in der Nachricht. Nutze nur diese Zahlen und erfinde keine.',
    'Du bist kein Arzt: Bei Schmerzen, Krankheit oder Medikamenten rätst du, zum Arzt zu gehen.',
    'Rate nie zu Crash-Diäten, Fasten oder weniger Essen als im Tagesziel.',
    ...(young ? [`${name} ist ${p.age} und wächst noch.`] : [])
  ].join(' ');
}

/** Klingt die Nachricht wie eine Nachfrage zur letzten Antwort? */
const FOLLOW_UP = /^(und|aber|warum|wieso|weshalb|echt|wirklich|ok|okay|was meinst|wie meinst|dann|also|genauer|erklär|und wenn|was ist mit|was wenn)\b/i;
const isFollowUp = (text: string) => FOLLOW_UP.test(text.trim()) || text.trim().split(/\s+/).length <= 3;

/**
 * Die letzte Frage und Antwort als Verlauf für die KI, aber nur bei Nachfragen. Sonst kopiert
 * die kleine KI gern Sätze aus ihren alten Antworten. Essenskarten werden zu einem Satz.
 */
function history(items: CoachItem[], text: string): Msg[] {
  if (!isFollowUp(text)) return [];
  const msgs: Msg[] = [];
  for (const it of items.slice(-3, -1)) {
    if (it.kind === 'user') msgs.push({ role: 'user', content: it.text });
    else if (it.kind === 'coach') msgs.push({ role: 'assistant', content: it.text });
    else if (it.kind === 'food') {
      const kcal = it.proposal.entries.reduce((n, e) => n + e.kcal, 0);
      const what = it.proposal.entries.map((e) => e.name).join(', ');
      const done = it.status === 'saved' ? 'eingetragen' : it.status === 'skipped' ? 'nicht eingetragen' : 'noch nicht bestätigt';
      msgs.push({ role: 'assistant', content: `Vorschlag zum Eintragen: ${what}, zusammen ${fmtInt(kcal)} kcal (${done}).` });
    }
  }
  // Die KI erwartet abwechselnd Person und Coach, beginnend mit der Person
  const merged: Msg[] = [];
  for (const m of msgs) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content = `${last.content}\n${m.content}`;
    else merged.push({ ...m } as Msg);
  }
  while (merged[0]?.role === 'assistant') merged.shift();
  while (merged[merged.length - 1]?.role === 'user') merged.pop();
  return merged;
}

const NOTE = /^\s*merk(?:e)?\s+dir\s*[:,]?\s*(.+)$/i;

/**
 * Macht aus „dass ich keinen Fisch mag“ einen ganzen Satz: „Ich mag keinen Fisch.“
 * Im Nebensatz steht das Verb am Ende, im Hauptsatz an zweiter Stelle.
 */
export function noteText(raw: string) {
  let text = raw.trim().replace(/[.!\s]+$/, '');
  const clause = text.match(/^(?:dass|das)\s+(.+)$/i);
  if (clause) {
    const words = clause[1].split(/\s+/);
    const subject = /^(mein|meine|meinen|meiner|unser|unsere)$/i.test(words[0]) ? 2 : 1;
    if (words.length > subject + 1) {
      const verb = words.pop()!;
      words.splice(subject, 0, verb);
    }
    text = words.join(' ');
  }
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

interface CoachState {
  convo: Convo;
  busy: boolean;
  phase: Phase;
  /** Text der Antwort, die gerade entsteht */
  live: string;
  error: CoachError | null;
  load: () => Promise<void>;
  send: (text: string) => Promise<void>;
  retry: () => Promise<void>;
  stop: () => void;
  decide: (id: string, save: boolean) => void;
  reset: () => void;
}

export const useCoach = create<CoachState>((set, get) => {
  const persist = () => {
    const convo = { ...get().convo, updated: new Date().toISOString() };
    set({ convo });
    idbSet(CHAT_KEY, convo).catch((e) => console.warn('Gespräch nicht gespeichert', e));
  };
  const push = (item: CoachItem) => set((s) => ({ convo: { ...s.convo, items: [...s.convo.items, item] } }));

  /** Antwort der KI auf die letzte Nachricht. Die Daten stehen direkt bei der Frage, das versteht die kleine KI am besten. */
  async function answer(text: string) {
    set({ phase: 'thinking', live: '' });
    const data = snapshot(useStore.getState());
    const messages: Msg[] = [
      { role: 'system', content: systemPrompt() },
      ...history(get().convo.items, text),
      { role: 'user', content: `Daten aus der App:\n${data}\n\nFrage: ${text}` }
    ];
    const reply = await streamChat(messages, (t) => set({ live: t, phase: 'writing' }));
    if (reply) push({ kind: 'coach', id: uid(), text: reply });
  }

  /**
   * Die KI ist abgestürzt, auf dem iPhone meist, weil Safari zu wenig Grafikspeicher hergibt.
   * Kein automatischer Neustart, sonst passiert es immer wieder: Der Coach macht ohne KI weiter,
   * bis du sie neu startest.
   */
  async function crashed(err: unknown) {
    console.warn('Coach-Fehler', err);
    const detail = String((err as Error)?.message ?? err).slice(0, 200);
    useEngine.setState({ withoutAi: true });
    await unloadEngine().catch(() => {});
    set({
      error: {
        text: 'Die KI ist abgestürzt, wahrscheinlich hatte Safari nicht genug Speicher frei. Ich mache erst mal ohne KI weiter: Essensideen, Fragen zu Woche, Protein und Wasser und das Eintragen von Essen klappen trotzdem.',
        retry: true,
        detail
      }
    });
  }

  async function handle(text: string) {
    set({ busy: true, error: null, live: '' });
    try {
      const note = text.match(NOTE);
      if (note) {
        const fact = noteText(note[1]);
        useStore.getState().addCoachNote(fact.slice(0, 200));
        push({ kind: 'note', id: uid(), text: `Gemerkt: ${fact}` });
        return;
      }

      let aiReady = useEngine.getState().status === 'ready' && !useEngine.getState().withoutAi;
      const { library } = useStore.getState();
      if (looksLikeFood(text, library)) {
        set({ phase: 'food' });
        // Stürzt die KI dabei ab, erkennt die App das Essen eben selbst aus ihrer Lebensmittelliste
        const proposal = await recognizeFood(text, library, aiReady).catch(async (err) => {
          await crashed(err);
          aiReady = false;
          return recognizeFood(text, library, false);
        });
        if (proposal) {
          const missing = proposal.unknown.length ? ` ${proposal.unknown.join(', ')} kenne ich nicht, das kannst du selbst eintragen.` : '';
          const guessed = proposal.entries.some((e) => e.estimated) ? ' Was ich geschätzt habe, steht dabei.' : '';
          push({ kind: 'coach', id: uid(), text: `Das habe ich erkannt.${guessed}${missing}` });
          push({ kind: 'food', id: uid(), proposal, status: 'open' });
          // Steht noch eine Frage dabei, antwortet der Coach zusätzlich
          if (!text.includes('?') || !aiReady) return;
        }
      }

      // Häufige Fragen beantwortet die App selbst, mit genauen Zahlen
      const fixed = appAnswer(text, useStore.getState());
      if (fixed) {
        push({ kind: 'coach', id: uid(), text: fixed });
        return;
      }

      if (!aiReady) {
        if (!get().error)
          push({
            kind: 'coach',
            id: uid(),
            text: 'Diese Frage kann ich nur mit der KI beantworten. Ohne KI helfe ich dir bei Essensideen, deiner Woche, Protein und Wasser, und ich trage Essen ein, wenn du schreibst, was du gegessen hast.'
          });
        return;
      }
      await answer(text);
    } catch (err) {
      await crashed(err);
    } finally {
      const partial = get().live.trim();
      // Abgebrochene Antworten bleiben stehen, soweit sie schon da waren
      if (partial && get().convo.items[get().convo.items.length - 1]?.kind === 'user') push({ kind: 'coach', id: uid(), text: partial });
      set({ busy: false, phase: 'idle', live: '' });
      persist();
    }
  }

  return {
    convo: fresh(),
    busy: false,
    phase: 'idle',
    live: '',
    error: null,

    load: async () => {
      if (get().busy) return;
      try {
        for (const k of OLD_KEYS) idbDel(k).catch(() => {});
        const saved = await idbGet<Convo>(CHAT_KEY);
        if (get().busy) return;
        set({ convo: saved && !stale(saved) ? saved : fresh() });
      } catch (e) {
        console.warn('Gespräch nicht geladen', e);
      }
    },

    send: async (text) => {
      const msg = text.trim();
      if (get().busy || !msg) return;
      push({ kind: 'user', id: uid(), text: msg });
      persist();
      await handle(msg);
    },

    retry: async () => {
      if (get().busy) return;
      set({ error: null });
      // Ohne KI: erst die KI neu starten, dann die letzte Frage nochmal stellen
      if (useEngine.getState().withoutAi) {
        useEngine.setState({ withoutAi: false });
        try {
          await loadEngine();
        } catch {
          return;
        }
      }
      const last = [...get().convo.items].reverse().find((i) => i.kind === 'user');
      if (last && last.kind === 'user') await handle(last.text);
    },

    stop: () => stopChat(),

    decide: (id, save) => {
      const item = get().convo.items.find((i) => i.id === id);
      if (!item || item.kind !== 'food' || item.status !== 'open') return;
      if (save) {
        const { date, meal, entries } = item.proposal;
        const time = item.proposal.time ?? suggestTime(date, meal);
        const later = isFuture(date, time) || date > todayKey();
        const { addFood, saveLibraryItem } = useStore.getState();
        for (const e of entries) {
          const saved = e.item ? saveLibraryItem(e.item) : undefined;
          addFood({
            date,
            time,
            meal,
            name: e.name,
            brand: e.item?.brand,
            grams: e.grams,
            unit: e.unit,
            itemId: saved?.id,
            pieces: e.pieces,
            planned: later || undefined,
            naturalSugar: e.naturalSugar,
            kcal: e.kcal,
            protein: e.protein,
            carbs: e.carbs,
            fat: e.fat,
            fiber: e.fiber,
            sugar: e.sugar,
            satFat: e.satFat,
            salt: e.salt,
            potassium: e.potassium
          });
        }
        const kcal = entries.reduce((n, e) => n + e.kcal, 0);
        const body = `${entries.map((e) => e.name).join(', ')}, ${fmtInt(kcal)} kcal`;
        useUI.getState().toast(later ? { title: `Vorgemerkt für ${time} Uhr`, body: `${body}. Zählt ab dann.` } : { title: `${MEAL_TO[meal]} hinzugefügt`, body });
      }
      set((s) => ({
        convo: { ...s.convo, items: s.convo.items.map((i) => (i.id === id && i.kind === 'food' ? { ...i, status: save ? 'saved' : 'skipped' } : i)) }
      }));
      persist();
    },

    reset: () => {
      stopChat();
      set({ convo: fresh(), error: null, live: '' });
      idbDel(CHAT_KEY).catch(() => {});
    }
  };
});
