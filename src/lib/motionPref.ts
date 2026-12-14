import { useLayoutEffect, useSyncExternalStore } from 'react';
import { useStore } from '../store/useStore';

/*
  Die App richtet sich nach der iPhone-Einstellung „Bewegung reduzieren“
  (Bedienungshilfen > Bewegung). In den Einstellungen der App lässt sie sich
  überstimmen (settings.forceMotion), dann laufen alle Animationen trotzdem.
*/
const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

/** true, wenn Animationen ausbleiben sollen. Günstig genug für jeden Frame. */
export const isReducedMotion = () => !!mq?.matches && !useStore.getState().settings.forceMotion;

const subscribe = (cb: () => void) => {
  mq?.addEventListener('change', cb);
  return () => mq?.removeEventListener('change', cb);
};

/** Ob das System „Bewegung reduzieren“ meldet */
export const useSystemReducedMotion = () => useSyncExternalStore(subscribe, () => !!mq?.matches, () => false);

/** Setzt data-motion="reduced" am <html>, daran hängt die CSS-Regel für Übergänge */
export function useMotionAttribute() {
  const system = useSystemReducedMotion();
  const force = useStore((s) => !!s.settings.forceMotion);
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (system && !force) root.dataset.motion = 'reduced';
    else delete root.dataset.motion;
  }, [system, force]);
}
