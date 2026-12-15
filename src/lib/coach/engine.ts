import type { ChatCompletionMessageParam, WebWorkerMLCEngine } from '@mlc-ai/web-llm';
import { create } from 'zustand';

/*
 * Die KI des Coachs läuft komplett auf dem Gerät: ein kleines Sprachmodell (LFM2.5 mit
 * 1,2 Milliarden Parametern) rechnet über WebGPU in einem eigenen Worker. Es wird einmal
 * geladen und bleibt im Speicher des Browsers. Kostet nichts, braucht kein Konto, und nichts
 * von dem, was du schreibst, verlässt das Gerät.
 *
 * Gewählt, weil es gut Deutsch kann und trotzdem mit wenig Grafikspeicher auskommt: Safari gibt
 * einer Webseite auf dem iPhone nur etwa 1,5 GB und beendet sie sonst.
 *
 * Die Bibliothek wird erst geladen, wenn sie gebraucht wird, damit die App schnell startet.
 */

export type Msg = ChatCompletionMessageParam;

/** Kurzes Gedächtnis reicht: Stand der App, die Frage und die Antwort. Spart Grafikspeicher. */
const CONTEXT = 2048;

/** Mit 16-Bit-Rechnung, wenn die Grafik das kann, sonst die Variante mit 32 Bit */
const MODEL = { f16: 'LFM2.5-1.2B-Instruct-q4f16_1-MLC', f32: 'LFM2.5-1.2B-Instruct-q4f32_1-MLC' };
/** Ungefähre Downloadgröße in MB, für den Hinweis vor dem Laden */
const MODEL_MB = 660;

/** Frühere KIs des Coachs. Liegen sie noch im Speicher, werden sie gelöscht. */
const OLD_MODELS = ['Qwen3.5-2B-q4f16_1-MLC', 'Qwen3.5-2B-q4f32_1-MLC', 'Qwen3.5-0.8B-q4f16_1-MLC', 'Qwen3.5-0.8B-q4f32_1-MLC'];
const ALL_MODELS = [MODEL.f16, MODEL.f32, ...OLD_MODELS];

export const modelMb = () => MODEL_MB;
/** Downloadgröße zum Lesen */
export const modelSizeText = () => `${MODEL_MB} MB`;

/** Löscht heruntergeladene KIs, die gerade nicht verwendet werden, damit sie keinen Platz belegen */
async function dropOthers(keep: string) {
  const webllm = await import('@mlc-ai/web-llm');
  for (const m of ALL_MODELS) {
    if (m !== keep && (await webllm.hasModelInCache(m).catch(() => false))) await webllm.deleteModelAllInfoInCache(m).catch(() => {});
  }
}

/*
 * Passt die KI nicht in den Arbeitsspeicher, beendet iOS die ganze Seite, ohne Fehlermeldung.
 * Darum merkt sich die App vor dem Laden den Versuch. Ist er zweimal nicht fertig geworden,
 * startet die KI nicht mehr von selbst, sonst stürzt die App bei jedem Öffnen des Coachs ab.
 */
const GUARD_KEY = 'challenge-coach-loading';
function guardStart() {
  const tries = Number(localStorage.getItem(GUARD_KEY) ?? 0);
  localStorage.setItem(GUARD_KEY, String(tries + 1));
}
const guardEnd = () => localStorage.removeItem(GUARD_KEY);
/** Ist das Laden zuletzt zweimal abgestürzt? */
export const loadCrashed = () => Number(localStorage.getItem(GUARD_KEY) ?? 0) >= 2;

export type EngineStatus =
  /** Wird gerade geprüft */
  | 'checking'
  /** Kein WebGPU, z. B. iOS vor Version 26 */
  | 'unsupported'
  /** Noch nicht heruntergeladen */
  | 'absent'
  /** Heruntergeladen, aber gerade nicht im Speicher */
  | 'stored'
  | 'downloading'
  | 'loading'
  | 'ready'
  | 'error';

interface EngineState {
  status: EngineStatus;
  /** 0 bis 1 */
  progress: number;
  /** Bisher geladene MB beim ersten Download */
  mb: number;
  error?: string;
  /** Der Coach läuft ohne KI: nur die Antworten der App und Essen aus der Lebensmittelliste */
  withoutAi?: boolean;
}

export const useEngine = create<EngineState>(() => ({ status: 'checking', progress: 0, mb: 0 }));
const set = useEngine.setState;

interface GpuLike {
  requestAdapter(): Promise<{ features: { has(f: string): boolean } } | null>;
}

let chosen: string | null | undefined;

/** Welches Modell passt: mit 16-Bit-Rechnung, wenn die Grafik das kann, sonst die etwas größere Variante */
async function pickModel() {
  if (chosen !== undefined) return chosen;
  const gpu = (navigator as Navigator & { gpu?: GpuLike }).gpu;
  try {
    const adapter = gpu ? await gpu.requestAdapter() : null;
    chosen = adapter ? (adapter.features.has('shader-f16') ? MODEL.f16 : MODEL.f32) : null;
  } catch {
    chosen = null;
  }
  return chosen;
}

/** Nur beim Entwickeln: eine nachgespielte KI zum Testen der Oberfläche, im fertigen Build nicht enthalten */
const fake = () => (import.meta.env.DEV ? (window as Window & { __coachFakeEngine?: WebWorkerMLCEngine }).__coachFakeEngine : undefined);

let engine: WebWorkerMLCEngine | null = null;
let worker: Worker | null = null;
let loading: Promise<WebWorkerMLCEngine> | null = null;

/**
 * Liest, ob das Modell schon da ist, ohne es zu laden. `quick` schaut nur in den Speicher
 * des Browsers, ohne die große Bibliothek zu laden, das reicht für die Einstellungen.
 */
export async function refreshStatus(quick = false) {
  if (engine) return set({ status: 'ready' });
  if (fake()) return set({ status: 'stored' });
  if (loading) return;
  const model = await pickModel();
  if (!model) return set({ status: 'unsupported' });
  try {
    if (quick) {
      const keys = (await caches.has('webllm/model')) ? await (await caches.open('webllm/model')).keys() : [];
      return set({ status: keys.some((k) => k.url.includes(model)) ? 'stored' : 'absent' });
    }
    const webllm = await import('@mlc-ai/web-llm');
    set({ status: (await webllm.hasModelInCache(model)) ? 'stored' : 'absent' });
  } catch {
    set({ status: 'absent' });
  }
}

function describe(err: unknown) {
  const text = String((err as Error)?.message ?? err);
  if (/quota|storage|space/i.test(text)) return 'Auf dem Gerät ist nicht genug Platz. Mach etwas Speicher frei und versuch es nochmal.';
  if (/fetch|network|load failed|internet/i.test(text)) return 'Der Download hat nicht geklappt. Prüf die Internetverbindung und versuch es nochmal.';
  if (/memory|device.*lost|out of|allocation/i.test(text))
    return 'Für die KI war gerade nicht genug Arbeitsspeicher frei. Schließ andere Apps und versuch es nochmal.';
  return 'Die KI ließ sich nicht starten. Versuch es nochmal.';
}

/** Lädt das Modell (beim ersten Mal aus dem Internet) und hält es im Speicher */
export function loadEngine(): Promise<WebWorkerMLCEngine> {
  if (engine) return Promise.resolve(engine);
  const f = fake();
  if (f) {
    engine = f;
    set({ status: 'ready', progress: 1 });
    return Promise.resolve(f);
  }
  loading ??= (async () => {
    const model = await pickModel();
    if (!model) {
      set({ status: 'unsupported' });
      throw new Error('unsupported');
    }
    const webllm = await import('@mlc-ai/web-llm');
    const cached = await webllm.hasModelInCache(model).catch(() => false);
    set({ status: cached ? 'loading' : 'downloading', progress: 0, mb: 0, error: undefined });
    // Bitte den Browser, das Modell nicht bei Platzmangel zu löschen
    navigator.storage?.persist?.().catch(() => {});
    worker = new Worker(new URL('./llm.worker.ts', import.meta.url), { type: 'module' });
    guardStart();
    try {
      engine = await webllm.CreateWebWorkerMLCEngine(
        worker,
        model,
        {
          initProgressCallback: (r) => {
            const mb = Number(r.text.match(/(\d+)\s*MB fetched/i)?.[1] ?? 0);
            set((s) => ({ progress: Math.max(s.progress, r.progress), mb: Math.max(s.mb, mb) }));
          }
        },
        { context_window_size: CONTEXT }
      );
      guardEnd();
      set({ status: 'ready', progress: 1 });
      dropOthers(model).catch(() => {});
      return engine;
    } catch (err) {
      guardEnd();
      worker.terminate();
      worker = null;
      set({ status: 'error', error: describe(err) });
      throw err;
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/** Gibt den Speicher frei. Nach einem Fehler startet die KI beim nächsten Mal neu. */
export async function unloadEngine() {
  const e = engine;
  engine = null;
  try {
    await e?.unload();
  } catch {
    // egal, der Worker wird ohnehin beendet
  }
  worker?.terminate();
  worker = null;
  await refreshStatus();
}

let idle: ReturnType<typeof setTimeout> | undefined;

/** Nach dem Schließen des Coachs bleibt die KI noch ein paar Minuten im Speicher, falls du gleich wiederkommst */
export function scheduleUnload(ms = 3 * 60_000) {
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (engine) unloadEngine();
  }, ms);
}

export const cancelUnload = () => clearTimeout(idle);

/** Löscht das heruntergeladene Modell vom Gerät */
export async function deleteModel() {
  await unloadEngine();
  const webllm = await import('@mlc-ai/web-llm');
  for (const m of ALL_MODELS) await webllm.deleteModelAllInfoInCache(m).catch(() => {});
  await refreshStatus();
}

/** Denkblöcke und Steuerzeichen entfernen, falls das Modell welche schreibt */
const clean = (s: string) =>
  s
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, '')
    .replace(/<\|[^|]*\|>/g, '')
    .trimStart();

/** Eine Antwort Stück für Stück. Gibt den fertigen Text zurück. */
export async function streamChat(messages: Msg[], onText: (text: string) => void) {
  const e = await loadEngine();
  const stream = await e.chat.completions.create({
    messages,
    stream: true,
    temperature: 0.4,
    top_p: 0.9,
    presence_penalty: 0.2,
    max_tokens: MAX_REPLY,
    extra_body: { enable_thinking: false }
  });
  let out = '';
  let finish: string | null | undefined;
  for await (const chunk of stream) {
    out += chunk.choices[0]?.delta?.content ?? '';
    finish = chunk.choices[0]?.finish_reason ?? finish;
    onText(clean(out));
  }
  const text = clean(out).trim();
  return finish === 'length' ? untilLastSentence(text) : text;
}

/** Kurze Antworten: Die KI hört nach etwa 4 Sätzen auf */
const MAX_REPLY = 220;

/** Wurde die Antwort abgeschnitten, endet sie nach dem letzten ganzen Satz */
function untilLastSentence(text: string) {
  const end = Math.max(text.lastIndexOf('. '), text.lastIndexOf('! '), text.lastIndexOf('.\n'), text.lastIndexOf('!\n'));
  return end > text.length / 2 ? text.slice(0, end + 1) : text;
}

/** Eine Antwort, die als JSON in ein festes Schema passt. Null, wenn nichts Brauchbares kam. */
export async function jsonChat<T>(messages: Msg[], schema: object, maxTokens: number): Promise<T | null> {
  const e = await loadEngine();
  const r = await e.chat.completions.create({
    messages,
    stream: false,
    temperature: 0,
    max_tokens: maxTokens,
    response_format: { type: 'json_object', schema: JSON.stringify(schema) },
    extra_body: { enable_thinking: false }
  });
  try {
    return JSON.parse(clean(r.choices[0]?.message?.content ?? '')) as T;
  } catch {
    return null;
  }
}

export const stopChat = () => {
  engine?.interruptGenerate();
};
