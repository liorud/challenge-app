import { AnimatePresence } from 'motion/react';
import { lazy, Suspense, useEffect } from 'react';
import { useUI, type OpenSheet } from '../store/useUI';
import { CardioSheet } from './fitness/CardioSheet';
import { FitnessAddSheet } from './fitness/FitnessAddSheet';
import { StrengthSheet } from './fitness/StrengthSheet';
import { SleepSheet } from './home/SleepSheet';
import { StepsSheet } from './home/StepsSheet';
import { WeightSheet } from './home/WeightSheet';
import { AddFoodSheet } from './nutrition/AddFoodSheet';
import { ManualFoodSheet } from './nutrition/ManualFoodSheet';
import { ProductSheet } from './nutrition/ProductSheet';
import { GoalsSheet } from './settings/GoalsSheet';
import { ProfileSheet } from './settings/ProfileSheet';

// Der Scanner (ZXing) ist groß und wird erst beim ersten Öffnen geladen
const ScannerSheet = lazy(() => import('./nutrition/ScannerSheet').then((m) => ({ default: m.ScannerSheet })));
// Der Coach wird ebenfalls erst bei Bedarf geladen, seine KI-Bibliothek sogar erst beim Start der KI
const CoachSheet = lazy(() => import('./coach/CoachSheet').then((m) => ({ default: m.CoachSheet })));

function render(s: OpenSheet) {
  switch (s.kind) {
    case 'food-add':
      return <AddFoodSheet date={s.date} meal={s.meal} />;
    case 'scanner':
      return (
        <Suspense fallback={null}>
          <ScannerSheet date={s.date} meal={s.meal} />
        </Suspense>
      );
    case 'product':
      return <ProductSheet item={s.item} date={s.date} meal={s.meal} entry={s.entry} scanned={s.scanned} />;
    case 'food-manual':
      return <ManualFoodSheet date={s.date} meal={s.meal} entry={s.entry} barcode={s.barcode} name={s.name} />;
    case 'fitness-add':
      return <FitnessAddSheet />;
    case 'cardio':
      return <CardioSheet entry={s.entry} type={s.type} />;
    case 'strength':
      return <StrengthSheet workout={s.workout} template={s.template} />;
    case 'sleep':
      return <SleepSheet date={s.date} />;
    case 'weight':
      return <WeightSheet />;
    case 'steps':
      return <StepsSheet />;
    case 'profile':
      return <ProfileSheet />;
    case 'goals':
      return <GoalsSheet />;
    case 'coach':
      return (
        <Suspense fallback={null}>
          <CoachSheet />
        </Suspense>
      );
  }
}

export function SheetHost() {
  const sheets = useUI((s) => s.sheets);

  // Hintergrund nicht mitscrollen, solange ein Sheet offen ist
  useEffect(() => {
    document.body.style.overflow = sheets.length ? 'hidden' : '';
  }, [sheets.length]);

  return (
    <AnimatePresence>
      {sheets.map((s) => (
        <div key={s.key}>{render(s)}</div>
      ))}
    </AnimatePresence>
  );
}
