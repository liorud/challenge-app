import { useState } from 'react';
import { Thumb } from '../../components/Thumb';
import { Field, NumberInput, Segmented } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { nowTime, relativeDay, todayKey } from '../../lib/date';
import { fmt1, fmtInt } from '../../lib/format';
import { EXTRA, extraText, trackedNutrients } from '../../lib/nutrients';
import { scaleNutrients } from '../../lib/openfoodfacts';
import type { DayKey, FoodEntry, FoodItem, MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { MEAL_OPTIONS, MEAL_TO, MEALS } from './meals';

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
  const [grams, setGrams] = useState<number | undefined>(entry?.grams ?? item.servingG ?? (drink ? 250 : 100));
  const [meal, setMeal] = useState<MealType>(entry?.meal ?? initialMeal);

  const g = grams ?? 0;
  const t = scaleNutrients(item.per100, g);
  const valid = g > 0;

  // Bekannte Portionen zuerst („1 Stück, 55 g“, „2 Stück, 110 g“), dann runde Mengen
  const first = item.portions?.[0];
  const presets = [
    ...(item.portions?.length
      ? [
          ...item.portions.map((pt) => ({ label: `${pt.label}, ${fmt1(pt.g)} ${unit}`, g: pt.g })),
          ...(first && first.label.startsWith('1 ')
            ? [2, 3].map((n) => ({ label: `${n} ${first.label.slice(2)}, ${fmt1(first.g * n)} ${unit}`, g: first.g * n }))
            : [])
        ]
      : item.servingG
        ? [{ label: `1 Portion (${fmt1(item.servingG)} ${unit})`, g: item.servingG }]
        : []),
    ...(drink ? [200, 250, 330, 500] : [50, 100, 150, 250]).map((g) => ({ label: `${g} ${unit}`, g }))
  ].filter((p, i, arr) => arr.findIndex((x) => x.g === p.g) === i);

  const save = () => {
    if (!valid) return;
    const saved = saveLibraryItem(item);
    const data = {
      date,
      meal,
      name: item.name,
      brand: item.brand,
      grams: g,
      unit,
      itemId: saved.id,
      barcode: item.barcode,
      scanned: entry?.scanned ?? scanned,
      ...t
    };
    if (entry) {
      updateFood(entry.id, data);
      toast({ title: 'Eintrag aktualisiert' });
    } else {
      const time = date === todayKey() ? nowTime() : MEALS.find((m) => m.id === meal)!.defaultTime;
      addFood({ ...data, time });
      toast({ title: `${MEAL_TO[meal]} hinzugefügt`, body: `${item.name}, ${fmtInt(t.kcal)} kcal` });
    }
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
          {entry ? 'Änderungen speichern' : `${MEAL_TO[meal]} hinzufügen`}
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

        <Field label="Menge">
          <NumberInput value={grams} onChange={setGrams} unit={unit} decimal big />
        </Field>
        <div className="chips">
          {presets.map((pr) => (
            <button key={pr.label} className="chip" aria-pressed={g === pr.g} onClick={() => setGrams(pr.g)}>
              {pr.label}
            </button>
          ))}
        </div>

        <Field label="Mahlzeit">
          <Segmented value={meal} onChange={setMeal} options={MEAL_OPTIONS} />
        </Field>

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
