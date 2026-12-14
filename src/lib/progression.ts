import { fmt1 } from './format';
import type { StrengthSet } from './types';

/** Gewichtssprung: Langhantel 2,5 kg, Kurzhantel 2 kg, leichte Gewichte 1 kg */
const stepFor = (weight: number) => (weight >= 40 ? 2.5 : weight >= 12 ? 2 : 1);

const TOP_REPS = 12;

/**
 * Schlägt die Sätze fürs nächste Mal vor (doppelte Progression):
 * - alle Sätze mit 12 Wiederholungen geschafft: mehr Gewicht, zurück auf 8 Wiederholungen
 * - schweres Training mit 5–6 Wiederholungen geschafft: mehr Gewicht, gleiche Wiederholungen
 * - sonst: eine Wiederholung mehr pro Satz
 * Bei unterschiedlichen Gewichten (Pyramide) bleibt alles wie beim letzten Mal.
 */
export function progressSets(last: Pick<StrengthSet, 'reps' | 'weight'>[]) {
  if (!last.length) return { sets: [], hint: null as string | null };
  const reps = last.map((s) => s.reps);
  const minReps = Math.min(...reps);
  const maxReps = Math.max(...reps);
  const weight = last[0].weight;
  const sameWeight = last.every((s) => s.weight === weight);

  if (!sameWeight) return { sets: last.map((s) => ({ ...s })), hint: null };

  if (weight > 0 && (minReps >= TOP_REPS || (maxReps <= 6 && minReps >= 5))) {
    const step = stepFor(weight);
    const next = Math.round((weight + step) * 100) / 100;
    const nextReps = minReps >= TOP_REPS ? 8 : null;
    return {
      sets: last.map((s) => ({ reps: nextReps ?? s.reps, weight: next })),
      hint: `+${fmt1(step)} kg${nextReps ? `, dafür ${nextReps} Wdh.` : ''}`
    };
  }
  if (minReps >= 1 && minReps < TOP_REPS) {
    return {
      sets: last.map((s) => ({ reps: Math.min(TOP_REPS, s.reps + 1), weight: s.weight })),
      hint: '+1 Wiederholung pro Satz'
    };
  }
  return { sets: last.map((s) => ({ ...s })), hint: null };
}
