import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { CameraOff, Flashlight, LoaderCircle, X } from 'lucide-react';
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
  | { s: 'error'; message: string; code: string; kind: OffError['kind']; name?: string }
  | { s: 'no-camera'; message: string };

/** Nach so vielen Sekunden ohne Treffer gibt es Tipps und den Weg ohne Barcode */
const SLOW_AFTER_MS = 9000;

type TrackCaps = MediaTrackCapabilities & { zoom?: { min: number; max: number }; torch?: boolean; focusMode?: string[] };

export function ScannerSheet({ date, meal }: { date: DayKey; meal: MealType }) {
  const { close, replace } = useUI();
  const library = useStore((s) => s.library);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);
  const [status, setStatus] = useState<Status>({ s: 'starting' });
  const [manual, setManual] = useState('');
  const [slow, setSlow] = useState(false);
  const [torch, setTorch] = useState<boolean | null>(null);

  const stopCamera = () => {
    controlsRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
  };

  const lookup = async (code: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    navigator.vibrate?.(30);
    // Schon mal gescannt oder selbst angelegt? Dann direkt aus „Meine Lebensmittel“.
    // Ältere Einträge kennen die Einheit (g oder ml) noch nicht und werden einmal neu geladen.
    const known = library.find((l) => l.barcode === code);
    if (known && (known.unit || known.source !== 'off')) {
      stopCamera();
      replace({ kind: 'product', item: known, date, meal, scanned: true });
      return;
    }
    setStatus({ s: 'loading', code });
    try {
      const item = await fetchProduct(code);
      stopCamera();
      replace({ kind: 'product', item, date, meal, scanned: true });
    } catch (e) {
      if (known) {
        stopCamera();
        replace({ kind: 'product', item: known, date, meal, scanned: true });
        return;
      }
      const err = e as OffError;
      setStatus({ s: 'error', message: err.message, code, kind: err.kind ?? 'network', name: err.productName });
    }
  };

  useEffect(() => {
    let cancelled = false;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
    // Gründlicher suchen, auch schräg gehaltene Codes
    hints.set(DecodeHintType.TRY_HARDER, true);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 80 });

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus({ s: 'no-camera', message: 'Die Kamera ist hier nicht verfügbar. Gib die Zahlen unter dem Barcode ein.' });
      return;
    }

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as TrackCaps;
        // Neuere iPhones stellen ganz nah nicht scharf. Mit etwas Zoom hält man das Handy weiter weg.
        const advanced: Record<string, unknown>[] = [];
        if (caps.zoom && caps.zoom.max >= 1.5) advanced.push({ zoom: Math.min(caps.zoom.max, Math.max(caps.zoom.min, 2)) });
        if (caps.focusMode?.includes('continuous')) advanced.push({ focusMode: 'continuous' });
        if (advanced.length) await track.applyConstraints({ advanced } as MediaTrackConstraints).catch(() => {});
        if (caps.torch) setTorch(false);

        const controls = await reader.decodeFromStream(stream, videoRef.current!, (result) => {
          if (result && !cancelled) lookup(result.getText());
        });
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
        setStatus((s) => (s.s === 'starting' ? { s: 'scanning' } : s));
      } catch (e) {
        if (cancelled) return;
        const denied = (e as Error).name === 'NotAllowedError';
        setStatus({
          s: 'no-camera',
          message: denied
            ? 'Kein Zugriff auf die Kamera. Erlaube ihn in den iPhone-Einstellungen oder gib die Zahlen unter dem Barcode ein.'
            : 'Die Kamera konnte nicht gestartet werden. Gib die Zahlen unter dem Barcode ein.'
        });
      }
    })();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dauert es zu lange, Hilfe anbieten
  useEffect(() => {
    if (status.s !== 'scanning') return;
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [status.s]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || torch === null) return;
    const next = !torch;
    await track.applyConstraints({ advanced: [{ torch: next }] } as unknown as MediaTrackConstraints).catch(() => {});
    setTorch(next);
  };

  const retry = () => {
    busyRef.current = false;
    setSlow(false);
    setStatus({ s: 'scanning' });
  };

  const withoutBarcode = () => {
    stopCamera();
    replace({ kind: 'food-add', date, meal });
  };

  const createProduct = (code: string, name?: string) => {
    stopCamera();
    replace({ kind: 'food-manual', date, meal, barcode: code, name });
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
        {torch !== null && (
          <button
            className={`icon-btn glass scanner-torch ${torch ? 'on' : ''}`}
            aria-label={torch ? 'Licht aus' : 'Licht an'}
            aria-pressed={torch}
            onClick={toggleTorch}
          >
            <Flashlight size={19} />
          </button>
        )}

        <div className="scanner-panel glass-strong">
          {status.s === 'starting' && <p className="muted">Kamera wird gestartet …</p>}
          {status.s === 'scanning' && !slow && (
            <p>
              Halte den Barcode in den Rahmen, mit etwa 15 bis 20 cm Abstand.
            </p>
          )}
          {status.s === 'scanning' && slow && (
            <div className="stack" style={{ gap: 10 }}>
              <p>Klappt nicht? Etwas mehr Abstand und gutes Licht helfen. Oder tipp die Zahlen unter dem Barcode ein.</p>
              <div className="scanner-actions">
                <button className="btn btn-small btn-primary" onClick={withoutBarcode}>
                  Ohne Barcode eintragen
                </button>
              </div>
            </div>
          )}
          {status.s === 'loading' && (
            <p className="scanner-loading">
              <LoaderCircle size={18} className="spin" /> Suche Produkt {status.code} …
            </p>
          )}
          {status.s === 'error' && (
            <div className="stack" style={{ gap: 10 }}>
              <p>{status.message}</p>
              {status.kind !== 'network' && (
                <p className="muted scanner-sub">Leg es einmal an, dann erkennt die App es beim nächsten Scan sofort.</p>
              )}
              <div className="scanner-actions">
                {status.kind === 'network' ? (
                  <button
                    className="btn btn-small btn-primary"
                    onClick={() => {
                      busyRef.current = false;
                      lookup(status.code);
                    }}
                  >
                    Nochmal versuchen
                  </button>
                ) : (
                  <button className="btn btn-small btn-primary" onClick={() => createProduct(status.code, status.name)}>
                    Produkt anlegen
                  </button>
                )}
                <button className="btn btn-small btn-glass glass" onClick={withoutBarcode}>
                  Ohne Barcode
                </button>
                <button className="btn btn-small btn-glass glass" onClick={retry}>
                  Neu scannen
                </button>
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
                placeholder="Zahlen unter dem Barcode"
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
