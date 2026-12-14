import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { CameraOff, LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { fetchProduct, OffError } from '../../lib/openfoodfacts';
import type { DayKey, MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';

type Status =
  | { s: 'starting' }
  | { s: 'scanning' }
  | { s: 'loading'; code: string }
  | { s: 'error'; message: string; code?: string; canManual?: boolean }
  | { s: 'no-camera'; message: string };

export function ScannerSheet({ date, meal }: { date: DayKey; meal: MealType }) {
  const { close, replace } = useUI();
  const library = useStore((s) => s.library);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const busyRef = useRef(false);
  const [status, setStatus] = useState<Status>({ s: 'starting' });
  const [manual, setManual] = useState('');

  const lookup = async (code: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    navigator.vibrate?.(30);
    // Schon mal gescannt? Dann direkt aus "Meine Lebensmittel".
    // Ältere Einträge kennen die Einheit (g oder ml) noch nicht und werden einmal neu geladen.
    const known = library.find((l) => l.barcode === code);
    if (known && (known.unit || known.source !== 'off')) {
      controlsRef.current?.stop();
      replace({ kind: 'product', item: known, date, meal, scanned: true });
      return;
    }
    setStatus({ s: 'loading', code });
    try {
      const item = await fetchProduct(code);
      controlsRef.current?.stop();
      replace({ kind: 'product', item, date, meal, scanned: true });
    } catch (e) {
      if (known) {
        controlsRef.current?.stop();
        replace({ kind: 'product', item: known, date, meal, scanned: true });
        return;
      }
      const err = e as OffError;
      setStatus({ s: 'error', message: err.message, code, canManual: err.kind !== 'network' });
      busyRef.current = false;
    }
  };

  useEffect(() => {
    let cancelled = false;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E
    ]);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus({ s: 'no-camera', message: 'Die Kamera ist hier nicht verfügbar. Öffne die App über HTTPS oder gib den Barcode unten ein.' });
      return;
    }

    reader
      .decodeFromConstraints(
        { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
        videoRef.current!,
        (result) => {
          if (result && !cancelled) lookup(result.getText());
        }
      )
      .then((controls) => {
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
        setStatus((s) => (s.s === 'starting' ? { s: 'scanning' } : s));
      })
      .catch((e: Error) => {
        if (cancelled) return;
        const denied = e.name === 'NotAllowedError';
        setStatus({
          s: 'no-camera',
          message: denied
            ? 'Kein Zugriff auf die Kamera. Erlaube ihn in den iPhone-Einstellungen oder gib den Barcode unten ein.'
            : 'Die Kamera konnte nicht gestartet werden. Gib den Barcode unten ein.'
        });
      });

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = () => {
    busyRef.current = false;
    setStatus({ s: 'scanning' });
  };

  return (
    <Sheet onClose={close} tall bare className="scanner-sheet">
      <div className="scanner">
        <video ref={videoRef} className="scanner-video" playsInline muted autoPlay />
        <div className="scanner-shade" aria-hidden="true" style={{ opacity: status.s === 'no-camera' ? 0.35 : 1 }}>
          <div className="scanner-frame">
            <i />
          </div>
        </div>

        <button className="icon-btn glass scanner-close" aria-label="Scanner schließen" onClick={close}>
          <X size={20} />
        </button>

        <div className="scanner-panel glass-strong">
          {status.s === 'starting' && <p className="muted">Kamera wird gestartet …</p>}
          {status.s === 'scanning' && <p>Halte den Barcode in den Rahmen.</p>}
          {status.s === 'loading' && (
            <p className="scanner-loading">
              <LoaderCircle size={18} className="spin" /> Suche Produkt {status.code} …
            </p>
          )}
          {status.s === 'error' && (
            <div className="stack" style={{ gap: 10 }}>
              <p>{status.message}</p>
              <div className="scanner-actions">
                <button className="btn btn-small btn-glass glass" onClick={retry}>
                  Nochmal scannen
                </button>
                {status.canManual && (
                  <button className="btn btn-small btn-primary" onClick={() => replace({ kind: 'food-manual', date, meal })}>
                    Manuell eintragen
                  </button>
                )}
              </div>
            </div>
          )}
          {status.s === 'no-camera' && (
            <p className="scanner-nocam">
              <CameraOff size={18} /> {status.message}
            </p>
          )}

          <form
            className="scanner-manual"
            onSubmit={(e) => {
              e.preventDefault();
              const code = manual.replace(/\D/g, '');
              if (code.length >= 8) {
                busyRef.current = false;
                lookup(code);
              }
            }}
          >
            <div className="input-wrap">
              <input
                className="input num"
                inputMode="numeric"
                placeholder="Barcode eintippen"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                enterKeyHint="search"
              />
            </div>
            <button className="btn btn-small btn-primary" type="submit" disabled={manual.replace(/\D/g, '').length < 8}>
              Suchen
            </button>
          </form>
        </div>
      </div>
    </Sheet>
  );
}
