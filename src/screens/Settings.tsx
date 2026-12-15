import { ChevronRight, Download, Info, Upload, X } from 'lucide-react';
import { Icon } from '../components/Icon';
import { useEffect, useRef, useState } from 'react';
import { Segmented, Toggle } from '../components/Form';
import { ACTIVITY, baseTdee, bmr, bmrFormula, DIET, EXPERIENCE, GOAL, toggleIn } from '../lib/calc';
import { EXTRA, EXTRA_ORDER, extraText, glassSize, trackedNutrients } from '../lib/nutrients';
import { CHAT_KEY, idbDel } from '../lib/coach/db';
import { deleteModel, modelSizeText, refreshStatus, useEngine, type EngineStatus } from '../lib/coach/engine';
import { todayKey } from '../lib/date';
import { fmt1, fmtInt } from '../lib/format';
import { useSystemReducedMotion } from '../lib/motionPref';
import type { ThemePref } from '../lib/types';
import { exportableState, useStore, type DataState } from '../store/useStore';
import { useUI } from '../store/useUI';

const AI_STATUS: Record<EngineStatus, string> = {
  checking: 'Läuft direkt auf deinem iPhone',
  unsupported: 'Braucht iOS 26 oder neuer',
  absent: 'Läuft direkt auf deinem iPhone, kostenlos',
  stored: 'Bereit, läuft direkt auf deinem iPhone',
  downloading: 'Wird geladen',
  loading: 'Wird gestartet',
  ready: 'Bereit, läuft direkt auf deinem iPhone',
  error: 'Ließ sich nicht starten'
};

export function SettingsScreen() {
  const s = useStore();
  const { open, toast } = useUI();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmModel, setConfirmModel] = useState(false);
  const aiStatus = useEngine((e) => e.status);
  useEffect(() => {
    refreshStatus(true);
  }, []);
  const systemReduced = useSystemReducedMotion();
  const tracked = trackedNutrients(s.settings);
  const p = s.profile!;

  const exportData = async () => {
    const json = JSON.stringify({ app: 'challenge', version: 1, exportedAt: new Date().toISOString(), data: exportableState() }, null, 2);
    const name = `challenge-backup-${todayKey()}.json`;
    const file = new File([json], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Challenge Backup' });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast({ title: 'Backup exportiert' });
  };

  const importData = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text());
      const data = (parsed.data ?? parsed) as Partial<DataState>;
      if (!data || typeof data !== 'object' || !('foods' in data || 'profile' in data)) throw new Error('format');
      s.importData(data);
      toast({ title: 'Backup importiert', body: 'Alle Daten wurden wiederhergestellt.' });
    } catch {
      toast({ tone: 'error', title: 'Import fehlgeschlagen', body: 'Die Datei ist kein gültiges Backup dieser App.' });
    }
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <h1 className="large-title">Einstellungen</h1>
      </header>

      <button className="profile-card glass card" onClick={() => open({ kind: 'profile' })}>
        <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>
        <span className="row-main">
          <span className="profile-name">{p.name}</span>
          <span className="row-sub">
            {p.age} Jahre, {p.heightCm} cm, {fmt1(p.weightKg)} kg
          </span>
          <span className="row-sub wrap">
            {GOAL[p.goal].short}, {ACTIVITY[p.activity].label.toLowerCase()}
          </span>
          <span className="row-sub">
            {EXPERIENCE[p.experience ?? 'beginner'].label}, isst {DIET[p.diet ?? 'omnivore'].toLowerCase()}
          </span>
        </span>
        <ChevronRight size={18} className="faint" />
      </button>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Ziele</h2>
          <span className="muted">{s.autoGoals ? 'Automatisch' : 'Manuell'}</span>
        </div>
        <div className="list glass">
          <GoalRow label="Kalorien" value={`${fmtInt(s.goals.kcal)} kcal`} onClick={() => open({ kind: 'goals' })} />
          <GoalRow label="Makros" value={`${fmtInt(s.goals.protein)} P, ${fmtInt(s.goals.carbs)} K, ${fmtInt(s.goals.fat)} F`} onClick={() => open({ kind: 'goals' })} />
          <GoalRow label="Wasser" value={`${fmt1(s.goals.waterMl / 1000)} l`} onClick={() => open({ kind: 'goals' })} />
          <GoalRow label="Schlaf" value={`${fmt1(s.goals.sleepHours)} h`} onClick={() => open({ kind: 'goals' })} />
          <GoalRow label="Trainings pro Woche" value={String(s.goals.workoutsPerWeek)} onClick={() => open({ kind: 'goals' })} />
          {tracked.map((n) => (
            <GoalRow
              key={n}
              label={EXTRA[n].label}
              value={`${EXTRA[n].kind === 'min' ? 'mind.' : 'max.'} ${extraText(n, s.goals[n])}`}
              onClick={() => open({ kind: 'goals' })}
            />
          ))}
        </div>
        <p className="hint-text section-note">
          Grundumsatz {fmtInt(bmr(p))} kcal ({bmrFormula(p)}), Gesamtumsatz {fmtInt(baseTdee(p))} kcal
          {p.tdeeMeasured ? ', aus deinen Daten gelernt.' : '.'}
        </p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Ernährung</h2>
        </div>
        <div className="stack">
          <div>
            <h3 className="group-label">Zusätzlich mitzählen</h3>
            <div className="chips wrap">
              {EXTRA_ORDER.map((n) => (
                <button
                  key={n}
                  className="chip"
                  aria-pressed={tracked.includes(n)}
                  onClick={() => s.setSettings({ nutrients: toggleIn(tracked, n) })}
                >
                  {EXTRA[n].label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 className="group-label">Ein Glas Wasser</h3>
            <Segmented
              value={String(glassSize(s.settings))}
              onChange={(v) => s.setSettings({ glassMl: Number(v) })}
              options={[200, 250, 330, 500].map((ml) => ({ value: String(ml), label: `${ml} ml` }))}
              ariaLabel="Glasgröße"
            />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Darstellung</h2>
        </div>
        <Segmented<ThemePref>
          value={s.settings.theme}
          onChange={(theme) => s.setSettings({ theme })}
          options={[
            { value: 'system', label: <><Icon name="system" size={16} /> System</> },
            { value: 'light', label: <><Icon name="sun" size={16} /> Hell</> },
            { value: 'dark', label: <><Icon name="moon" size={16} /> Dunkel</> }
          ]}
          ariaLabel="Erscheinungsbild"
        />
        {/* Nur sichtbar, wenn am iPhone „Bewegung reduzieren“ an ist */}
        {systemReduced && (
          <div className="list glass" style={{ marginTop: 12 }}>
            <div className="row">
              <span className="row-main">
                <span className="row-title">Animationen trotzdem zeigen</span>
                <span className="row-sub wrap">Auf deinem iPhone ist „Bewegung reduzieren“ an. Ausgeschaltet zeigt die App kaum Animationen.</span>
              </span>
              <Toggle checked={s.settings.forceMotion !== false} onChange={(v) => s.setSettings({ forceMotion: v })} label="Animationen trotzdem zeigen" />
            </div>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Training</h2>
        </div>
        <div className="list glass">
          <div className="row">
            <span className="row-main">
              <span className="row-title">Trainingskalorien addieren</span>
              <span className="row-sub wrap">Eingetragenes Training erhöht dein Tagesziel. Nur einschalten, wenn dein Aktivitätslevel „Kaum aktiv“ ist, sonst zählt dein Training doppelt.</span>
            </span>
            <Toggle checked={s.settings.addExerciseKcal} onChange={(v) => s.setSettings({ addExerciseKcal: v })} label="Trainingskalorien addieren" />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">KI-Coach</h2>
        </div>
        <div className="list glass">
          <button className="row" onClick={() => open({ kind: 'coach' })}>
            <span className="row-icon">
              <Icon name="ai" size={18} />
            </span>
            <span className="row-main">
              <span className="row-title">Coach öffnen</span>
              <span className="row-sub">{AI_STATUS[aiStatus]}</span>
            </span>
            <ChevronRight size={18} className="faint" />
          </button>
          {(aiStatus === 'stored' || aiStatus === 'ready') && (
            <button
              className="row danger-row"
              onClick={async () => {
                if (!confirmModel) {
                  setConfirmModel(true);
                  setTimeout(() => setConfirmModel(false), 4000);
                  return;
                }
                setConfirmModel(false);
                await deleteModel();
                toast({ title: 'KI gelöscht', body: `Etwa ${modelSizeText()} frei. Du kannst sie jederzeit neu laden.` });
              }}
            >
              <span className="row-icon">
                <Icon name="trash-bin" size={18} />
              </span>
              <span className="row-main">
                <span className="row-title">{confirmModel ? 'Nochmal tippen zum Löschen' : 'KI vom iPhone löschen'}</span>
                <span className="row-sub">Macht etwa {modelSizeText()} frei</span>
              </span>
            </button>
          )}
        </div>
        {s.coachNotes.length > 0 ? (
          <>
            <p className="hint-text section-note">Das hat sich der Coach über dich gemerkt. Tipp aufs Kreuz, um etwas zu löschen.</p>
            <div className="list glass coach-notes">
              {s.coachNotes.map((note, i) => (
                <div key={note} className="row">
                  <span className="row-main">
                    <span className="row-sub wrap">{note}</span>
                  </span>
                  <button className="icon-btn plain small" aria-label={`Notiz löschen: ${note}`} onClick={() => s.removeCoachNote(i)}>
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="hint-text section-note">
            Schreib dem Coach „Merk dir …“, zum Beispiel „Merk dir, dass ich keinen Fisch mag“. Er denkt dann bei seinen Antworten daran, und die Notiz steht hier.
          </p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Daten</h2>
        </div>
        <div className="list glass">
          <button className="row" onClick={exportData}>
            <span className="row-icon">
              <Download size={18} />
            </span>
            <span className="row-main">
              <span className="row-title">Backup exportieren</span>
              <span className="row-sub">Als JSON-Datei sichern</span>
            </span>
          </button>
          <button className="row" onClick={() => fileRef.current?.click()}>
            <span className="row-icon">
              <Upload size={18} />
            </span>
            <span className="row-main">
              <span className="row-title">Backup importieren</span>
              <span className="row-sub">Ersetzt alle aktuellen Daten</span>
            </span>
          </button>
          <button
            className="row danger-row"
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                setTimeout(() => setConfirmReset(false), 4000);
                return;
              }
              s.resetAll();
              idbDel(CHAT_KEY).catch(() => {});
              useUI.getState().setTab('home');
            }}
          >
            <span className="row-icon">
              <Icon name="trash-bin" size={18} />
            </span>
            <span className="row-main">
              <span className="row-title">{confirmReset ? 'Nochmal tippen zum Löschen' : 'Alle Daten löschen'}</span>
              <span className="row-sub">Kann nicht rückgängig gemacht werden</span>
            </span>
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importData(f);
            e.target.value = '';
          }}
        />
      </section>

      <section className="section about">
        <Info size={16} />
        <p>
          Alle Daten bleiben auf diesem Gerät. Nur Barcodes und Suchbegriffe gehen an Open Food Facts, die offene Datenbank für
          Nährwerte. Die KI des Coachs läuft auf dem Gerät: Sie wird einmal von Hugging Face geladen, deine Daten gehen dabei nirgendwohin. Kalorien- und Bedarfswerte sind Schätzungen und ersetzen keine ärztliche Beratung.
        </p>
      </section>
    </div>
  );
}

function GoalRow({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button className="row" onClick={onClick}>
      <span className="row-main">
        <span className="row-title">{label}</span>
      </span>
      <span className="row-end num">{value}</span>
      <ChevronRight size={18} className="faint" />
    </button>
  );
}
