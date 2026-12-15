import { ChevronRight, LoaderCircle, Search, X } from 'lucide-react';
import { Icon } from '../../components/Icon';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Segmented } from '../../components/Form';
import { Thumb } from '../../components/Thumb';
import { Sheet } from '../../components/Sheet';
import { searchBasics } from '../../lib/basics';
import { relativeDay } from '../../lib/date';
import { fmt1, fmtInt } from '../../lib/format';
import { scaleNutrients, searchProducts } from '../../lib/openfoodfacts';
import { parseQuick, type QuickLine } from '../../lib/quickAdd';
import type { DayKey, FoodItem, MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { EatenAt } from './EatenAt';
import { isFuture, MEAL_OPTIONS, MEAL_TO, suggestTime } from './meals';

export function AddFoodSheet({ date, meal: initialMeal }: { date: DayKey; meal: MealType }) {
  const { library, removeLibraryItem, addFood, saveLibraryItem } = useStore();
  const { close, closeAll, open, replace, toast } = useUI();
  const [meal, setMeal] = useState<MealType>(initialMeal);
  const [time, setTime] = useState(() => suggestTime(date, initialMeal));
  const [timeTouched, setTimeTouched] = useState(false);
  const changeMeal = (m: MealType) => {
    setMeal(m);
    if (!timeTouched) setTime(suggestTime(date, m));
  };
  const [q, setQ] = useState('');
  const [online, setOnline] = useState<{ q: string; items: FoodItem[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  // Schnelleingabe: „2 Brötchen mit Butter, Kaffee“. Bei mehreren Teilen keine Online-Suche,
  // bei einem Teil mit Menge wird nur nach dem Lebensmittel gesucht.
  const quick = useMemo(() => parseQuick(q, library), [q, library]);
  const showQuick = quick.length > 1 || (quick.length === 1 && quick[0].explicit);
  const needle = (quick.length > 1 ? '' : quick.length === 1 ? quick[0].food : q).trim().toLowerCase();
  const local = useMemo(() => {
    const sorted = [...library].sort((a, b) => b.lastUsed.localeCompare(a.lastUsed));
    if (!needle) return q.trim() ? [] : sorted.slice(0, 30);
    return sorted.filter((l) => `${l.name} ${l.brand ?? ''}`.toLowerCase().includes(needle));
  }, [library, needle, q]);
  const basics = useMemo(() => {
    const own = new Set(local.map((l) => l.id));
    return searchBasics(needle).filter((b) => !own.has(b.id));
  }, [needle, local]);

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

  const addQuick = (lines: QuickLine[]) => {
    const future = isFuture(date, time);
    for (const l of lines) {
      const saved = saveLibraryItem(l.item!);
      addFood({
        date,
        meal,
        time,
        name: l.item!.name,
        brand: l.item!.brand,
        grams: l.grams,
        unit: l.item!.unit ?? 'g',
        itemId: saved.id,
        pieces: l.pieces,
        planned: future || undefined,
        naturalSugar: l.item!.naturalSugar || undefined,
        ...scaleNutrients(l.item!.per100, l.grams)
      });
    }
    const kcal = lines.reduce((s, l) => s + scaleNutrients(l.item!.per100, l.grams).kcal, 0);
    const body = `${lines.map((l) => l.item!.name).join(', ')}, ${fmtInt(kcal)} kcal`;
    toast(future ? { title: `Vorgemerkt für ${time} Uhr`, body: `${body}. Zählt ab dann.` } : { title: `${MEAL_TO[meal]} hinzugefügt`, body });
    closeAll();
  };
  const localIds = new Set(local.map((l) => l.barcode ?? l.id));
  const onlineItems = (online?.items ?? []).filter((i) => !localIds.has(i.barcode ?? i.id));

  return (
    <Sheet title={`Essen, ${relativeDay(date).toLowerCase()}`} onClose={close} tall>
      <div className="stack">
        <Segmented value={meal} onChange={changeMeal} options={MEAL_OPTIONS} ariaLabel="Mahlzeit" />

        <div className="input-wrap search">
          <Search size={18} />
          <input
            className="input"
            placeholder="Suchen oder „2 Brötchen mit Butter“"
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

        {showQuick && (
          <QuickCard
            lines={quick}
            onAdd={addQuick}
            mealLabel={MEAL_TO[meal]}
            future={isFuture(date, time)}
            time={time}
            timeField={
              <EatenAt
                date={date}
                time={time}
                onChange={(v) => {
                  setTime(v);
                  setTimeTouched(true);
                }}
              />
            }
          />
        )}

        {!q.trim() && (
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
        {!q.trim() && (
          <p className="hint-text">
            Kein Barcode? Schreib einfach, was du gegessen hast, auch mehreres auf einmal: „2 Brötchen mit Butter, Kaffee mit Milch“. Mit dem
            Mikrofon der Tastatur kannst du es auch diktieren.
          </p>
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

        {basics.length > 0 && (
          <div>
            <div className="group-row">
              <h3 className="group-label">Ohne Barcode</h3>
            </div>
            <div className="list glass">
              {basics.map((item) => (
                <button key={item.id} className="row" onClick={() => pick(item)}>
                  <FoodRowContent item={item} />
                  <ChevronRight size={18} className="faint" />
                </button>
              ))}
            </div>
          </div>
        )}

        {needle.length >= 3 && (
          <div>
            <div className="group-row">
              <h3 className="group-label">Produkte mit Marke</h3>
              {loading && <LoaderCircle size={16} className="spin faint" />}
            </div>
            {error && <p className="hint-text">{error}</p>}
            {!loading && online && onlineItems.length === 0 && !error && basics.length === 0 && (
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

        {needle.length > 0 && needle.length < 3 && local.length === 0 && basics.length === 0 && (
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
  // Mit Portion („1 Stück, 149 kcal“) ist es greifbarer als pro 100 g
  const portion = item.portions?.[0];
  return (
    <>
      <Thumb src={item.imageUrl} className="row-thumb" />
      <span className="row-main">
        <span className="row-title">{item.name}</span>
        <span className="row-sub">
          {item.brand ? `${item.brand}, ` : ''}
          {portion
            ? `${portion.label}, ${fmtInt((item.per100.kcal * portion.g) / 100)} kcal, ${fmt1((item.per100.protein * portion.g) / 100)} g Protein`
            : `${fmtInt(item.per100.kcal)} kcal, ${fmt1(item.per100.protein)} g Protein pro 100 ${item.unit ?? 'g'}`}
        </span>
      </span>
    </>
  );
}

/** Vorschau der Schnelleingabe mit einem Knopf für alles */
function QuickCard({
  lines,
  onAdd,
  mealLabel,
  future,
  time,
  timeField
}: {
  lines: QuickLine[];
  onAdd: (l: QuickLine[]) => void;
  mealLabel: string;
  future: boolean;
  time: string;
  timeField: ReactNode;
}) {
  const found = lines.filter((l) => l.item);
  const kcal = found.reduce((s, l) => s + scaleNutrients(l.item!.per100, l.grams).kcal, 0);
  return (
    <div className="quick-add glass card">
      <ul className="quick-lines">
        {lines.map((l, i) =>
          l.item ? (
            <li key={i}>
              <span className="quick-name">{l.item.name}</span>
              <span className="quick-amount">{l.amount}</span>
              <span className="num quick-kcal">{fmtInt(scaleNutrients(l.item.per100, l.grams).kcal)} kcal</span>
            </li>
          ) : (
            <li key={i} className="quick-miss">
              „{l.food}“ kenne ich nicht. Such es einzeln oder trag es manuell ein.
            </li>
          )
        )}
      </ul>
      {timeField}
      <button className="btn btn-primary btn-block" onClick={() => onAdd(found)} disabled={!found.length}>
        {future
          ? `Für ${time} Uhr vormerken, ${fmtInt(kcal)} kcal`
          : `${found.length === 1 ? mealLabel : `${found.length} Sachen`} hinzufügen, ${fmtInt(kcal)} kcal`}
      </button>
    </div>
  );
}
