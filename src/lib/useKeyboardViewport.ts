import { useEffect } from 'react';

/*
  iOS legt die Tastatur über die Seite, statt sie zu verkleinern. Fest positionierte
  Elemente (unsere Sheets) bleiben dann unter Tastatur und Eingabeleiste liegen.
  Der Visual Viewport ist der tatsächlich sichtbare Bereich über der Tastatur.
  Wir geben seine Größe und Lage als CSS-Variablen weiter:
    --vvh  sichtbare Höhe
    --vvt  Abstand des sichtbaren Bereichs vom oberen Rand (wenn iOS die Seite verschiebt)
  und setzen data-kb="open" am <html>, solange die Tastatur offen ist.
*/
export function useKeyboardViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let wasOpen = false;

    const update = () => {
      root.style.setProperty('--vvh', `${vv.height}px`);
      root.style.setProperty('--vvt', `${vv.offsetTop}px`);
      const open = window.innerHeight - vv.height > 120;
      if (open) root.dataset.kb = 'open';
      else delete root.dataset.kb;
      // Beim Öffnen der Tastatur das aktive Feld in die Mitte des Sheets holen
      if (open && !wasOpen) revealFocused();
      wasOpen = open;
    };

    const onFocusIn = () => {
      if (root.dataset.kb === 'open') revealFocused();
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);
}

/** Holt das aktive Feld in die Mitte des Sheets. Scrollt nur das Sheet, nie die Seite dahinter. */
function revealFocused() {
  const el = document.activeElement as HTMLElement | null;
  const body = el?.closest<HTMLElement>('.sheet-body');
  if (!el || !body) return;
  // Erst nach dem Umbau des Layouts messen (die Höhe-Animation des Sheets dauert 0,2 s)
  setTimeout(() => {
    const r = el.getBoundingClientRect();
    const b = body.getBoundingClientRect();
    const target = body.scrollTop + (r.top - b.top) - (b.height - r.height) / 2;
    body.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }, 220);
}
