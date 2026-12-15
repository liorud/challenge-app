import { useState } from 'react';
import { Thumb } from '../../components/Thumb';
import { Field, NumberInput, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { relativeDay } from '../../lib/date';
import { fmt1, fmtInt } from '../../lib/format';
import { EXTRA, extraText, trackedNutrients } from '../../lib/nutrients';
import { scaleNutrients } from '../../lib/openfoodfacts';
import { pieceOf, plural, withPiece, type Piece } from '../../lib/portions';
import type { DayKey, FoodEntry, FoodItem, FoodUnit, MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { EatenAt } from './EatenAt';
import { isFuture, MEAL_OPTIONS, MEAL_TO, suggestTime } from './meals';

/** Schnellauswahl beim Zählen */
const COUNTS = [0.5, 1, 2, 3, 4, 5, 6];

export function ProductSheet({
  item,
  date,
  meal: initialMeal,
  entry,
  scanned
}: {
  item: FoodItem;
  date: DayKey;
  meal: MealType;
  entry?: FoodEntry;
  scanned?: boolean;
}) {
  const { addFood, updateFood, removeFood, saveLibraryItem, settings } = useStore();
  const extras = trackedNutrients(settings);
  const { closeAll, close, toast } = useUI();
  const unit = item.unit ?? 'g';
  const drink = unit === 'ml';

  // Zählen statt wiegen, wenn das Lebensmittel ein Stückgewicht kennt
  const [piece, setPiece] = useState<Piece | undefined>(() => pieceOf(item));
  const [pieceChanged, setPieceChanged] = useState(false);
  const [packageG, setPackageG] = useState(item.packageG);
  const [mode, setMode] = useState<'pieces' | 'grams'>(() => {
    const pc = pieceOf(item);
    if (!pc) return 'grams';
    if (entry) return entry.pieces?.label === pc.label ? 'pieces' : 'grams';
    return item.inGrams ? 'grams' : 'pieces';
  });
  const [count, setCount] = useState<number | undefined>(entry?.pieces?.n ?? 1);
  const [grams, setGrams] = useState<number | undefined>(entry?.grams ?? item.servingG ?? pieceOf(item)?.g ?? (drink ? 250 : 100));
  const [setup, setSetup] = useState(false);

  const [meal, setMeal] = useState<MealType>(entry?.meal ?? initialMeal);
  const [time, setTime] = useState(entry?.time ?? suggestTime(date, initialMeal));
  const [timeTouched, setTimeTouched] = useState(!!entry);
  const changeMeal = (m: MealType) => {
    setMeal(m);
    if (!timeTouched) setTime(suggestTime(date, m));
  };

  const counting = mode === 'pieces' && !!piece;
  const g = Math.round((counting ? (count ?? 0) * piece!.g : (grams ?? 0)) * 10) / 10;
  const t = scaleNutrients(item.per100, g);
  const valid = g > 0;
  const future = isFuture(date, time);

  const switchMode = (m: 'pieces' | 'grams') => {
    if (m === mode || !piece) return;
    if (m === 'grams') setGrams(g || piece.g);
    else setCount(Math.max(0.5, Math.round(((grams ?? piece.g) / piece.g) * 2) / 2));
    setMode(m);
  };

  // Bekannte Portionen zuerst („1 Stück, 55 g“, „2 Stück, 110 g“), dann runde Mengen
  const first = item.portions?.[0];
  const presets = [
    ...(item.portions?.length
      ? [
          ...item.portions.map((pt) => ({ label: `${pt.label}, ${fmt1(pt.g)} ${unit}`, g: pt.g })),
          ...(first && first.label.startsWith('1 ')
            ? [2, 3].map((n) => ({ label: `${n} ${plural(first.label.slice(2), n)}, ${fmt1(first.g * n)} ${unit}`, g: first.g * n }))
            : [])
        ]
      : item.servingG
        ? [{ label: `1 Portion (${fmt1(item.servingG)} ${unit})`, g: item.servingG }]
        : []),
    ...(drink ? [200, 250, 330, 500] : [50, 100, 150, 250]).map((g) => ({ label: `${g} ${unit}`, g }))
  ].filter((p, i, arr) => arr.findIndex((x) => x.g === p.g) === i);

  const save = () => {
    if (!valid) return;
    const saved = saveLibraryItem({
      ...item,
      portions: piece && pieceChanged ? withPiece(item.portions, piece) : item.portions,
      packageG,
      inGrams: piece ? !counting : item.inGrams
    });
    const data = {
      date,
      meal,
      time,
      name: item.name,
      brand: item.brand,
      grams: g,
      unit,
      itemId: saved.id,
      barcode: item.barcode,
      scanned: entry?.scanned ?? scanned,
      pieces: counting ? { n: count!, label: piece!.label } : undefined,
      planned: future || undefined,
      naturalSugar: item.naturalSugar || undefined,
      ...t
    };
    if (entry) updateFood(entry.id, data);
    else addFood(data);
    toast(
      future
        ? { title: `Vorgemerkt für ${time} Uhr`, body: `${item.name}, ${fmtInt(t.kcal)} kcal. Zählt ab dann.` }
        : entry
          ? { title: 'Eintrag aktualisiert' }
          : { title: `${MEAL_TO[meal]} hinzugefügt`, body: `${item.name}, ${fmtInt(t.kcal)} kcal` }
    );
    closeAll();
  };

  const p = item.per100;
  const rows: [string, number | undefined, string, boolean?][] = [
    ['Energie', p.kcal, 'kcal'],
    ['Fett', p.fat, 'g'],
    ['davon gesättigt', p.satFat, 'g', true],
    ['Kohlenhydrate', p.carbs, 'g'],
    ['davon Zucker', p.sugar, 'g', true],
    ['Ballaststoffe', p.fiber, 'g'],
    ['Protein', p.protein, 'g'],
    ['Salz', p.salt, 'g'],
    ['Kalium', p.potassium, 'mg']
  ];

  return (
    <Sheet
      title={entry ? 'Eintrag bearbeiten' : relativeDay(date)}
      onClose={close}
      tall
      footer={
        <button className="btn btn-primary btn-block" onClick={save} disabled={!valid}>
          {future ? `Für ${time} Uhr vormerken` : entry ? 'Änderungen speichern' : `${MEAL_TO[meal]} hinzufügen`}
        </button>
      }
    >
      <div className="stack">
        <div className="product-head">
          <Thumb src={item.imageUrl} className="product-img" size={26} />
          <div>
            <h2 className="product-name">{item.name}</h2>
            <p className="muted">{[item.brand, item.barcode].filter(Boolean).join(', ')}</p>
          </div>
        </div>

        <div className="product-total glass card">
          <div className="product-kcal">
            <span className="num">{fmtInt(t.kcal)}</span>
            <span className="muted">kcal</span>
          </div>
          <div className="product-macros">
            <span>
              <i className="dot" style={{ color: 'var(--protein)' }} />
              <span className="num">{fmt1(t.protein)} g</span> Protein
            </span>
            <span>
              <i className="dot" style={{ color: 'var(--carbs)' }} />
              <span className="num">{fmt1(t.carbs)} g</span> Kohlenhydrate
            </span>
            <span>
              <i className="dot" style={{ color: 'var(--fat)' }} />
              <span className="num">{fmt1(t.fat)} g</span> Fett
            </span>
            {extras
              .filter((n) => t[n] !== undefined)
              .map((n) => (
                <span key={n}>
                  <i className="dot" style={{ color: EXTRA[n].color }} />
                  <span className="num">{extraText(n, t[n]!)}</span> {EXTRA[n].short}
                </span>
              ))}
          </div>
        </div>

        <div className="field">
          <div className="amount-head">
            <span className="field-label">Menge</span>
            {piece && (
              <div className="unit-switch">
                <Segmented
                  value={mode}
                  onChange={switchMode}
                  ariaLabel="Menge angeben in"
                  options={[
                    { value: 'pieces', label: plural(piece.label, 2) },
                    { value: 'grams', label: unit }
                  ]}
                />
              </div>
            )}
          </div>
          {counting ? (
            <NumberInput value={count} onChange={setCount} unit={plural(piece!.label, count === 1 || count === 0.5 ? 1 : 2)} decimal big ariaLabel="Anzahl" />
          ) : (
            <NumberInput value={grams} onChange={setGrams} unit={unit} decimal big ariaLabel="Menge" />
          )}
        </div>
        {counting ? (
          <>
            <div className="chips">
              {COUNTS.map((n) => (
                <button key={n} className="chip count-chip" aria-pressed={count === n} onClick={() => setCount(n)}>
                  {n === 0.5 ? '½' : n}
                </button>
              ))}
            </div>
            <p className="hint-text">
              1 {piece!.label} wiegt etwa {fmt1(piece!.g)} {unit}
              {count && count !== 1 ? `, zusammen ${fmt1(g)} ${unit}` : ''}.{' '}
              {!setup && (
                <button className="link-btn inline" onClick={() => setSetup(true)}>
                  Gewicht ändern
                </button>
              )}
            </p>
          </>
        ) : (
          <>
            <div className="chips">
              {presets.map((pr) => (
                <button key={pr.label} className="chip" aria-pressed={g === pr.g} onClick={() => setGrams(pr.g)}>
                  {pr.label}
                </button>
              ))}
            </div>
            {!piece && !setup && (
              <button className="link-btn count-offer" onClick={() => setSetup(true)}>
                Lieber in Stück zählen
              </button>
            )}
          </>
        )}

        {setup && (
          <PieceSetup
            unit={unit}
            packageG={packageG}
            current={piece}
            onCancel={() => setSetup(false)}
            onDone={(each, pkg) => {
              setPiece({ label: piece?.label ?? 'Stück', g: each });
              setPieceChanged(true);
              if (pkg) setPackageG(pkg);
              if (!counting) setCount(1);
              setMode('pieces');
              setSetup(false);
            }}
          />
        )}

        <Field label="Mahlzeit">
          <Segmented value={meal} onChange={changeMeal} options={MEAL_OPTIONS} />
        </Field>
        <EatenAt
          date={date}
          time={time}
          onChange={(v) => {
            setTime(v);
            setTimeTouched(true);
          }}
        />

        <div className="glass card">
          <h3 className="card-title">Nährwerte pro 100 {unit}</h3>
          <table className="nutri-table">
            <tbody>
              {rows
                .filter(([, v]) => v !== undefined)
                .map(([label, v, unit, sub]) => (
                  <tr key={label} className={sub ? 'sub' : ''}>
                    <th scope="row">{label}</th>
                    <td className="num">
                      {unit === 'g' ? fmt1(v!) : fmtInt(v!)} {unit}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {item.source === 'off' && <p className="source-note">Daten von Open Food Facts. Prüf sie im Zweifel mit der Packung.</p>}
          {item.source === 'basic' && <p className="source-note">Durchschnittswerte. Je nach Rezept und Größe weicht es etwas ab.</p>}
          {item.naturalSugar && !!p.sugar && (
            <p className="source-note">Der Zucker hier steckt von Natur aus drin und zählt nicht zu deinem Zuckerlimit.</p>
          )}
        </div>

        {entry && (
          <button
            className="btn btn-danger btn-block"
            onClick={() => {
              removeFood(entry.id);
              toast({ title: 'Eintrag gelöscht' });
              closeAll();
            }}
          >
            Eintrag löschen
          </button>
        )}
      </div>
    </Sheet>
  );
}

/**
 * Stückgewicht aus der Packung ausrechnen: 100 g mit 15 Waffeln sind 6,7 g pro Waffel.
 * Die App merkt es sich für das nächste Mal.
 */
function PieceSetup({
  unit,
  packageG,
  current,
  onCancel,
  onDone
}: {
  unit: FoodUnit;
  packageG?: number;
  current?: Piece;
  onCancel: () => void;
  onDone: (each: number, packageG?: number) => void;
}) {
  const [pkg, setPkg] = useState<number | undefined>(packageG);
  const [n, setN] = useState<number | undefined>();
  const [each, setEach] = useState<number | undefined>(current?.g);
  const calc = pkg && n ? Math.round((pkg / n) * 10) / 10 : undefined;
  const value = calc ?? each;
  const name = current?.label ?? 'Stück';

  return (
    <div className="glass card piece-setup">
      <h3 className="card-title">Wie schwer ist 1 {name}?</h3>
      <p className="hint-text">
        Auf der Packung steht oft, wie viel drin ist, z. B. „100 g, 15 Stück“. Die App rechnet es aus und merkt es sich.
      </p>
      <div className="grid-2">
        <Field label="Ganze Packung">
          <NumberInput value={pkg} onChange={setPkg} unit={unit} decimal />
        </Field>
        <Field label="Stück darin">
          <NumberInput value={n} onChange={setN} unit="Stück" />
        </Field>
      </div>
      <Field label={`1 ${name} wiegt`}>
        <NumberInput
          value={value}
          onChange={(v) => {
            setN(undefined);
            setEach(v);
          }}
          unit={unit}
          decimal
        />
      </Field>
      <div className="grid-2">
        <button className="btn btn-small btn-glass glass" onClick={onCancel}>
          Abbrechen
        </button>
        <button className="btn btn-small btn-primary" disabled={!value} onClick={() => onDone(value!, pkg)}>
          Übernehmen
        </button>
      </div>
    </div>
  );
}
