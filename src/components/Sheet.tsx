import { motion, useDragControls, type PanInfo } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

interface SheetProps {
  title?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Fast volle Höhe (z. B. für Formulare mit vielen Feldern) */
  tall?: boolean;
  /** Rechts im Kopf, z. B. ein "Speichern"-Button */
  action?: ReactNode;
  /** Fester Bereich unten (z. B. Haupt-Button) */
  footer?: ReactNode;
  className?: string;
  bare?: boolean;
}

export function Sheet({ title, onClose, children, tall, action, footer, className = '', bare }: SheetProps) {
  const controls = useDragControls();
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose();
  };

  return (
    <div className="sheet-layer" role="dialog" aria-modal="true">
      <motion.div
        className="sheet-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        onClick={onClose}
      />
      <motion.div
        className={`sheet glass-strong ${tall ? 'tall' : ''} ${bare ? 'bare' : ''} ${className}`}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }}
        drag="y"
        dragListener={false}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.7 }}
        onDragEnd={onDragEnd}
      >
        <div className="sheet-grab" onPointerDown={(e) => controls.start(e)}>
          <span />
        </div>
        {!bare && (
          <div className="sheet-head" onPointerDown={(e) => controls.start(e)}>
            <button className="icon-btn plain" aria-label="Schließen" onClick={onClose}>
              <X size={20} />
            </button>
            <h2 className="sheet-title">{title}</h2>
            <div className="sheet-action">{action}</div>
          </div>
        )}
        <div className="sheet-body" ref={bodyRef}>
          {children}
        </div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </motion.div>
    </div>
  );
}
