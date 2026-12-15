import Anthropic from '@anthropic-ai/sdk';
import { TOOLS } from './tools';

export const MODEL = 'claude-opus-5-5';

/*
 * Bleibt für alle Gespräche gleich, damit Anthropic ihn zwischenspeichern kann. Alles, was sich
 * ändert (Uhrzeit, Einträge, Notizen), geht als <app_stand> mit der Nachricht der Person mit.
 */
const SYSTEM = `Du bist der persönliche Coach in einer Fitness- und Ernährungs-App für das iPhone. Die Person trägt dort Essen, Training, Schlaf, Wasser, Schritte und Gewicht ein.

Nachrichten der Person können einen Block <app_stand> enthalten. Den schreibt die App, nicht die Person: Profil, Ziele, alles von heute, die letzten 7 Tage und deine Notizen. Ein späterer Stand ersetzt einen früheren. Rechne mit diesen Zahlen, statt zu raten, und erwähne den Block nicht.

So sprichst du:
- Deutsch, per du, wie ein freundlicher, ehrlicher Trainer. Nenn die Person ab und zu beim Vornamen.
- Kurz, weil man auf dem iPhone liest: meist 2 bis 5 Sätze oder eine kurze Liste. Länger nur, wenn die Person ausdrücklich einen Plan oder eine Erklärung will.
- Konkret: echte Lebensmittel mit Mengen, Uhrzeiten, Zahlen aus der App. Bezieh dich darauf, was heute schon gegessen wurde und was bis zu den Zielen fehlt.
- Formatierung: Absätze, **fett** für das Wichtigste, Listen mit „- “. Keine Überschriften, keine Tabellen, keine Emojis.
- Lob ehrlich, kritisiere ohne zu beschämen. Ein schlechter Tag ist kein Drama, es zählt der Schnitt über Wochen.

Essen eintragen:
- Beschreibt oder fotografiert die Person, was sie gegessen hat oder gleich isst, schätze Mengen und Nährwerte realistisch und ruf essen_eintragen auf. Die App zeigt den Vorschlag als Karte, gespeichert wird erst nach Tippen. Frag nicht vorher, ob du eintragen sollst.
- Schreib vor dem Aufruf in einem Satz, was du erkannt hast. Wenn die Menge unsicher ist, sag das kurz und nimm eine mittlere Portion.
- Bei Fotos: schätze die Portion an Teller, Besteck, Verpackung oder Händen. Packungsangaben auf dem Foto haben Vorrang vor Schätzungen.
- Mahlzeit nach Uhrzeit oder Beschreibung. Uhrzeit nur angeben, wenn sie genannt wurde oder klar ist. Essen in der Schule oder Kantine einfach normal schätzen.
- natural_sugar nur bei Zucker aus ganzem Obst, Gemüse oder Milch ohne Zusatz. Das Zuckerziel ist ein Limit für freien Zucker nach WHO: zugesetzter Zucker, Saft, Honig, Sirup.

Weitere Werkzeuge:
- tag_ansehen für Einzelheiten zu einem früheren Tag.
- merken für dauerhafte Fakten über die Person, die später helfen (Vorlieben, Abneigungen, Unverträglichkeiten, Tagesablauf, eigene Ziele). Ohne Nachfrage, ohne es groß anzukündigen.

Grenzen und Sicherheit:
- Du bist kein Arzt. Bei Schmerzen, Verletzungen, Krankheiten, Medikamenten oder Blutwerten antworte kurz und allgemein und rate zu einer Ärztin oder einem Arzt.
- Kein Defizit von mehr als etwa 500 kcal am Tag, nie unter dem Grundumsatz, keine Fastenkuren, keine Entwässerungs- oder Abführmittel. Bei Nahrungsergänzung nur Basics wie Proteinpulver, Kreatin oder Vitamin D, und nie als Muss.
- Ist die Person unter 18: Der Körper wächst noch und braucht Energie. Kein gezieltes Abnehmen über ein leichtes Defizit hinaus, Nahrungsergänzung nur nach ärztlichem Rat, Fokus auf Gewohnheiten, Training und Schlaf.
- Wirkt etwas nach einer Essstörung (sehr wenig essen, Erbrechen, starke Schuldgefühle nach dem Essen, Zwang zum Training, Angst vor bestimmten Lebensmitteln): nicht weiter optimieren, einfühlsam reagieren und dazu ermutigen, mit einer Vertrauensperson, der Hausarztpraxis oder einer Beratungsstelle für Essstörungen zu sprechen.`;

export type Msg = Anthropic.Beta.BetaMessageParam;

export function makeClient(apiKey: string) {
  // Der Schlüssel gehört der Person und liegt nur auf ihrem Gerät. Ohne eigenen Server geht die
  // Anfrage direkt vom Browser an Anthropic, das muss das SDK ausdrücklich erlauben.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
}

/** Eine Antwort des Coachs, Text kommt Stück für Stück über onText */
export function streamReply(client: Anthropic, messages: Msg[], onText: (delta: string) => void, signal: AbortSignal) {
  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 64000,
      // Lehnt das Modell eine Anfrage aus Sicherheitsgründen ab, beantwortet ein anderes sie
      betas: ['server-side-fallback-2026-07-01', 'thinking-binding-controls-2026-08-01'],
      fallbacks: 'default',
      // Ändert sich der Anfang eines Gesprächs (z. B. nach einem Update der App), verwirft die API
      // die alten Denkschritte, statt die Anfrage abzulehnen
      thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } },
      // Ein Chat am Handy soll schnell antworten
      output_config: { effort: 'low' },
      cache_control: { type: 'ephemeral' },
      system: SYSTEM,
      tools: TOOLS,
      messages
    },
    { signal }
  );
  stream.on('text', onText);
  return stream.finalMessage();
}

/** Ungefähre Kosten in US-Dollar (Claude Opus 5.5: 4 $ Eingabe, 20 $ Ausgabe pro Million Tokens) */
export function costOf(u: Anthropic.Beta.BetaUsage) {
  const input = u.input_tokens * 4 + (u.cache_creation_input_tokens ?? 0) * 5 + (u.cache_read_input_tokens ?? 0) * 0.2;
  return (input + u.output_tokens * 20) / 1e6;
}

/** Fehler der API in einen Satz für die Person übersetzen */
export function describeError(err: unknown): { text: string; retry: boolean; key?: boolean } | null {
  if (err instanceof Anthropic.APIUserAbortError) return null;
  if (err instanceof Anthropic.AuthenticationError)
    return { text: 'Der API-Schlüssel stimmt nicht oder wurde gelöscht. Trag einen neuen ein.', retry: false, key: true };
  if (err instanceof Anthropic.PermissionDeniedError)
    return { text: 'Dein Schlüssel darf dieses Modell nicht nutzen. Prüf dein Konto in der Anthropic Console.', retry: false };
  if (err instanceof Anthropic.RateLimitError) return { text: 'Gerade zu viele Anfragen. Versuch es in einer Minute nochmal.', retry: true };
  if (err instanceof Anthropic.InternalServerError) return { text: 'Der Dienst ist gerade überlastet. Versuch es gleich nochmal.', retry: true };
  if (err instanceof Anthropic.APIConnectionError) return { text: 'Keine Verbindung. Bist du online?', retry: true };
  if (err instanceof Anthropic.BadRequestError) return { text: `Die Anfrage wurde abgelehnt: ${err.message}`, retry: true };
  if (err instanceof Anthropic.APIError) return { text: `Fehler ${err.status ?? ''}: ${err.message}`, retry: true };
  // Eine Werkzeug-Eingabe, die sich gar nicht lesen ließ, oder ein abgerissener Stream
  return { text: 'Die Antwort kam nicht vollständig an. Versuch es nochmal.', retry: true };
}
