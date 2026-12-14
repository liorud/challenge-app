import { motion } from 'motion/react';
import { useUI, type Tab } from '../store/useUI';
import { Icon, type IconName } from './Icon';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'fitness', label: 'Fitness', icon: 'dumbbel' },
  { id: 'nutrition', label: 'Ernährung', icon: 'cutlery' },
  { id: 'achievements', label: 'Erfolge', icon: 'trophy' }
];

const lensSpring = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 } as const;

export function TabBar() {
  const tab = useUI((s) => s.tab);
  const setTab = useUI((s) => s.setTab);

  const go = (id: Tab) => {
    if (id === tab) window.scrollTo({ top: 0, behavior: 'smooth' });
    setTab(id);
  };

  return (
    <nav className="tabbar" aria-label="Hauptnavigation">
      <div className="tabbar-pill glass-strong">
        {TABS.map(({ id, label, icon }) => {
          const active = tab === id;
          return (
            <button key={id} className="tab" aria-current={active ? 'page' : undefined} onClick={() => go(id)}>
              {active && <motion.span layoutId="tab-lens" className="tab-lens" transition={lensSpring} />}
              <Icon name={icon} size={21} className="tab-icon" />
              <span className="tab-label">{label}</span>
            </button>
          );
        })}
      </div>
      <button
        className="tabbar-circle glass-strong"
        aria-label="Einstellungen"
        aria-current={tab === 'settings' ? 'page' : undefined}
        onClick={() => go('settings')}
      >
        {tab === 'settings' && <motion.span layoutId="tab-lens" className="tab-lens" transition={lensSpring} />}
        <Icon name="setting" size={23} className="tab-icon" />
      </button>
    </nav>
  );
}
