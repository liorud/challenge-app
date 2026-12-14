import { Smartphone } from 'lucide-react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Ambient } from './components/Ambient';
import { TabBar } from './components/TabBar';
import { Toasts } from './components/Toasts';
import { SheetHost } from './features/SheetHost';
import { evaluate } from './lib/achievements';
import { useMotionAttribute } from './lib/motionPref';
import { useKeyboardViewport } from './lib/useKeyboardViewport';
import { Achievements } from './screens/Achievements';
import { Fitness } from './screens/Fitness';
import { Home } from './screens/Home';
import { Nutrition } from './screens/Nutrition';
import { Onboarding } from './screens/Onboarding';
import { SettingsScreen } from './screens/Settings';
import { useStore } from './store/useStore';
import { tabScroll, useUI } from './store/useUI';

function useResolvedTheme() {
  const pref = useStore((s) => s.settings.theme);
  const [system, setSystem] = useState<'dark' | 'light'>(() =>
    window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const on = () => setSystem(mq.matches ? 'light' : 'dark');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const theme = pref === 'system' ? system : pref;
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#EEF0F3');
  }, [theme]);
  return theme;
}

/** Prüft nach jeder Änderung, ob neue Erfolge freigeschaltet wurden */
function useAchievementWatcher() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const state = useStore.getState();
      if (!state.profile) return;
      const fresh = evaluate(state).filter((a) => a.done && !state.unlocked[a.id]);
      if (!fresh.length) return;
      state.markUnlocked(fresh.map((a) => a.id));
      const { toast } = useUI.getState();
      fresh.slice(0, 2).forEach((a) => toast({ tone: 'trophy', title: a.title, body: 'Erfolg freigeschaltet' }));
      const more = fresh.length - 2;
      if (more > 0) toast({ tone: 'trophy', title: more === 1 ? 'Ein weiterer Erfolg' : `${more} weitere Erfolge`, body: 'Schau bei Erfolge vorbei.' });
    };
    const unsub = useStore.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(check, 500);
    });
    check();
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, []);
}

const SCREENS = {
  home: Home,
  fitness: Fitness,
  nutrition: Nutrition,
  achievements: Achievements,
  settings: SettingsScreen
};

export default function App() {
  const hasProfile = useStore((s) => s.profile !== null);
  const tab = useUI((s) => s.tab);
  useResolvedTheme();
  useAchievementWatcher();
  useKeyboardViewport();
  useMotionAttribute();

  // Vor dem Zeichnen an die richtige Stelle scrollen, sonst springt die Seite sichtbar
  useLayoutEffect(() => {
    window.scrollTo({ top: tabScroll[tab] ?? 0 });
  }, [tab]);

  const Screen = SCREENS[tab];

  return (
    <>
      <Ambient />
      <div className="app">
        {!hasProfile ? (
          <Onboarding />
        ) : (
          <>
            {/* Sofortiger Wechsel wie bei iOS. Ein Einblenden über die Deckkraft lässt auf iOS
                den Milchglas-Effekt kurz wegfallen, das sieht wie Flackern aus. */}
            <main key={tab}>
              <Screen />
            </main>
            <TabBar />
          </>
        )}
      </div>
      <SheetHost />
      <Toasts />
      {/* iOS ignoriert die Ausrichtung im Manifest. Im Querformat steht daher nur dieser Hinweis. */}
      <div className="portrait-only" role="alert">
        <Smartphone size={40} strokeWidth={1.6} />
        <p>Dreh dein iPhone ins Hochformat</p>
      </div>
    </>
  );
}
