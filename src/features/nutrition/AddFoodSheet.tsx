import { ChevronRight, LoaderCircle, Search, X } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { useEffect, useMemo, useState } from 'react';
import { Segmented } from '../../components/Form';
import { Thumb } from '../../components/Thumb';
import { Sheet } from '../../components/Sheet';
import { relativeDay } from '../../lib/date';
import { fmt1, fmtInt } from '../../lib/format';
import { searchProducts } from '../../lib/openfoodfacts';
import type { DayKey, FoodItem, MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { MEAL_OPTIONS } from './meals';

export function AddFoodSheet({ date, meal: initialMeal }: { date: DayKey; meal: MealType }) {
  const { library, removeLibraryItem } = useStore();
  const { close, open, replace } = useUI();
  const [meal, setMeal] = useState<MealType>(initialMeal);
  const [q, setQ] = useState('');
  const [online, setOnline] = useState<{ q: string; items: FoodItem[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const needle = q.trim().toLowerCase();
  const local = useMemo(() => {
    const sorted = [...library].sort((a, b) => b.lastUsed.localeCompare(a.lastUsed));
    if (!needle) return sorted.slice(0, 30);
    return sorted.filter((l) => `${l.name} ${l.brand ?? ''}`.toLowerCase().includes(needle));
  }, [library, needle]);

  // Online-Suche mit kurzer Verzögerung
  useEffect(() => {
    if (needle.length < 3) {
      setOnline(null);
      setError(null);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const items = await searchProducts(needle, ctrl.signal);
        setOnline({ q: needle, items });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError('Online-Suche nicht erreichbar. Prüf deine Verbindung.');
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 450);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [needle]);

  const pick = (item: FoodItem) => open({ kind: 'product', item, date, meal });
  const localIds = new Set(local.map((l) => l.barcode ?? l.id));
  const onlineItems = (online?.items ?? []).filter((i) => !localIds.has(i.barcode ?? i.id));

  return (
    <Sheet title={`Essen, ${relativeDay(date).toLowerCase()}`} onClose={close} tall>
      <div className="stack">
        <Segmented value={meal} onChange={setMeal} options={MEAL_OPTIONS} ariaLabel="Mahlzeit" />

        <div className="input-wrap search">
          <Search size={18} />
          <input
            className="input"
            placeholder="Lebensmittel oder Marke suchen"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            enterKeyHint="search"
            type="search"
          />
          {q && (
            <button className="icon-btn" aria-label="Suche leeren" onClick={() => setQ('')}>
              <X size={16} />
            </button>
          )}
        </div>

        {!needle && (
          <div className="add-actions">
            <button className="add-action glass" onClick={() => replace({ kind: 'scanner', date, meal })}>
              <Icon name="scanner" size={22} />
              <span>Barcode scannen</span>
            </button>
            <button className="add-action glass" onClick={() => open({ kind: 'food-manual', date, meal })}>
              <Icon name="pen" size={22} />
              <span>Manuell eintragen</span>
            </button>
          </div>
        )}

        {local.length > 0 && (
          <div>
            <div className="group-row">
              <h3 className="group-label">{needle ? 'Meine Lebensmittel' : 'Zuletzt verwendet'}</h3>
              {!needle && (
                <button className="link-btn small" onClick={() => setEditing(!editing)}>
                  {editing ? 'Fertig' : 'Bearbeiten'}
                </button>
              )}
            </div>
            <div className="list glass">
              {local.map((item) =>
                editing ? (
                  <div key={item.id} className="row">
                    <FoodRowContent item={item} />
                    <button className="icon-btn" aria-label={`${item.name} entfernen`} onClick={() => removeLibraryItem(item.id)}>
                      <Icon name="trash-bin" size={17} />
                    </button>
                  </div>
                ) : (
                  <button key={item.id} className="row" onClick={() => pick(item)}>
                    <FoodRowContent item={item} />
                    <ChevronRight size={18} className="faint" />
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {needle.length >= 3 && (
          <div>
            <div className="group-row">
              <h3 className="group-label">Open Food Facts</h3>
              {loading && <LoaderCircle size={16} className="spin faint" />}
            </div>
            {error && <p className="hint-text">{error}</p>}
            {!loading && online && onlineItems.length === 0 && !error && (
              <div className="empty glass card">
                <p>Nichts gefunden für „{q.trim()}“.</p>
                <button className="btn btn-small btn-primary" onClick={() => open({ kind: 'food-manual', date, meal })}>
                  Manuell eintragen
                </button>
              </div>
            )}
            {onlineItems.length > 0 && (
              <div className="list glass">
                {onlineItems.map((item) => (
                  <button key={item.id} className="row" onClick={() => pick(item)}>
                    <FoodRowContent item={item} />
                    <ChevronRight size={18} className="faint" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {needle.length > 0 && needle.length < 3 && local.length === 0 && (
          <p className="hint-text">Tippe mindestens drei Buchstaben für die Online-Suche.</p>
        )}

        {!needle && library.length === 0 && (
          <div className="empty">
            <Icon name="box" size={28} />
            <p>Hier erscheinen deine zuletzt verwendeten Lebensmittel. Scanne ein Produkt oder suche danach.</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function FoodRowContent({ item }: { item: FoodItem }) {
  return (
    <>
      <Thumb src={item.imageUrl} className="row-thumb" />
      <span className="row-main">
        <span className="row-title">{item.name}</span>
        <span className="row-sub">
          {item.brand ? `${item.brand}, ` : ''}
          {fmtInt(item.per100.kcal)} kcal, {fmt1(item.per100.protein)} g Protein pro 100 {item.unit ?? 'g'}
        </span>
      </span>
    </>
  );
}
