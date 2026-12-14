import { Icon } from './Icon';
import { useState } from 'react';

/** Produktbild mit Platzhalter, falls kein Bild da ist oder es nicht lädt */
export function Thumb({ src, className, size = 18 }: { src?: string; className: string; size?: number }) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(src ? 'loading' : 'error');
  if (!src || state === 'error') {
    return (
      <span className={`${className} placeholder`}>
        <Icon name="box" size={size} />
      </span>
    );
  }
  return (
    <img
      className={`${className} ${state === 'loading' ? 'loading' : ''}`}
      src={src}
      alt=""
      loading="lazy"
      onLoad={() => setState('ok')}
      onError={() => setState('error')}
    />
  );
}
