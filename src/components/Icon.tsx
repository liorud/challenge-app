import type { CSSProperties } from 'react';

// Eigene Icons aus "app icons/" (verkleinert per `npm run icons:ui`).
// Sie werden als Maske gezeichnet und übernehmen so die Textfarbe (currentColor).
const files = import.meta.glob('../assets/icons/*.png', { eager: true, import: 'default' }) as Record<string, string>;

const URLS: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([p, url]) => [p.split('/').pop()!.replace('.png', ''), url])
);

export type IconName =
  | 'ai'
  | 'balance'
  | 'bed'
  | 'box'
  | 'calendar'
  | 'crown'
  | 'cutlery'
  | 'cycling'
  | 'drop'
  | 'dumbbel'
  | 'fire'
  | 'flash'
  | 'footprint'
  | 'heartbeat'
  | 'home'
  | 'lock'
  | 'medal'
  | 'moon'
  | 'mountain'
  | 'pen'
  | 'repeat'
  | 'running'
  | 'scanner'
  | 'setting'
  | 'speedometer'
  | 'sun'
  | 'swimmer'
  | 'system'
  | 'target'
  | 'trash-bin'
  | 'trophy'
  | 'water-glass';

export function Icon({ name, size = 20, className = '', style }: { name: IconName; size?: number; className?: string; style?: CSSProperties }) {
  const url = `url("${URLS[name]}")`;
  return (
    <span
      className={`icon ${className}`}
      aria-hidden="true"
      style={{ width: size, height: size, WebkitMaskImage: url, maskImage: url, ...style }}
    />
  );
}
