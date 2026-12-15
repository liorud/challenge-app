import { useState } from 'react';
import { Field, NumberInput, Segmented, TextInput, Toggle } from '../../components/Form';
import { Sheet } from '../../components/Sheet';
import { relativeDay } from '../../lib/date';
import { fmtInt } from '../../lib/format';
import { EXTRA, trackedNutrients } from '../../lib/nutrients';
import { scaleNutrients } from '../../lib/openfoodfacts';
import type { DayKey, ExtraNutrient, FoodEntry, MealType } from '../../lib/types';
import { useStore } from '../../store/useStore';
import { useUI } from '../../store/useUI';
import { EatenAt } from './EatenAt';
import { isFuture, MEAL_OPTIONS, MEAL_TO, suggestTime } from './meals';

type Mode = 'total' | 'per100';

/** barcode: Produkt war beim Scannen unbekannt. Es wird mit Barcode gespeichert, damit der nächste Scan klappt. */
export function ManualFoodSheet({
  date,
  meal: initialMeal,
  entry,
  barcode,
  name: initialName
}: {
  date: DayKey;
  meal: MealType;
  entry?: FoodEntry;
  barcode?: string;
  name?: string;
}) {
  const { addFood, updateFood, removeFood, saveLibraryItem, settings } = useStore();
  const tracked = trackedNutrients(settings);
  const { close, closeAll, toast } = useUI();
  const [mode, setMode] = useState<Mode>(barcode ? 'per100' : 'total');
  const [meal, setMeal] = useState<MealType>(entry?.meal ?? initialMeal);
  const [time, setTime] = useState(entry?.time ?? suggestTime(date, initialMeal));
  const [timeTouched, setTimeTouched] = useState(!!entry);
  const changeMeal = (m: MealType) => {
    setMeal(m);
    if (!timeTouched) setTime(suggestTime(date, m));
  };
  const future = isFuture(date, time);
  const [name, setName] = useState(entry?.name ?? initialName ?? '');
  const [kcal, setKcal] = useState<number | undefined>(entry?.kcal);
  const [protein, setProtein] = useState<number | undefined>(entry?.protein);
  const [carbs, setCarbs] = useState<number | undefined>(entry?.carbs);
  const [fat, setFat] = useState<number | undefined>(entry?.fat);
  const [grams, setGrams] = useState<number | undefined>(entry?.grams ?? 100);
  const [remember, setRemember] = useState(false);
  const [extra, setExtra] = useState<Partial<Record<ExtraNutrient, number>>>(() => ({
    fiber: entry?.fiber,
    sugar: entry?.sugar,
    satFat: entry?.satFat,
    salt: entry?.salt,
    potassium: entry?.potassium
  }));

  const per100 = { kcal: kcal ?? 0, protein: protein ?? 0, carbs: carbs ?? 0, fat: fat ?? 0, ...extra };
  const totals = mode === 'per100' ? scaleNutrients(per100, grams ?? 0) : { ...per100, kcal: Math.round(per100.kcal) };
  const valid = (kcal ?? 0) > 0 && (mode === 'total' || (grams ?? 0) > 0);

  const save = () => {
    if (!valid) return;
    const label = name.trim() || (mode === 'total' && !protein && !carbs && !fat ? 'Schnelleintrag' : 'Eigenes Lebensmittel');
    let itemId: string | undefined;
    if (mode === 'per100' || remember) {
      const item = saveLibraryItem({
        name: label,
        per100: mode === 'per100' ? per100 : scaleNutrients(per100, 100),
        servingG: mode === 'per100' ? grams : undefined,
        barcode,
        source: 'custom'
      });
      itemId = mode === 'per100' ? item.id : undefined;
    }
    const data = { date, meal, time, name: label, grams: mode === 'per100' ? grams : undefined, itemId, barcode, planned: future || undefined, ...totals };
    if (entry) updateFood(entry.id, data);
    else addFood(data);
    toast(
      future
        ? { title: `Vorgemerkt für ${time} Uhr`, body: `${label}, ${fmtInt(totals.kcal)} kcal. Zählt ab dann.` }
        : entry
          ? { title: 'Eintrag aktualisiert' }
          : { title: `${MEAL_TO[meal]} hinzugefügt`, body: `${label}, ${fmtInt(totals.kcal)} kcal` }
    );
    closeAll();
  };

  return (
    <Sheet
      title={entry ? 'Eintrag bearbeiten' : barcode ? 'Neues Produkt' : `Manuell, ${relativeDay(date).toLowerCase()}`}
      onClose={close}
      tall
      footer={
        <button className="btn btn-primary btn-block" onClick={save} disabled={!valid}>
          {future ? `Für ${time} Uhr vormerken` : entry ? 'Änderungen speichern' : `${MEAL_TO[meal]} hinzufügen`}
        </button>
      }
    >
      <div className="stack">
        {barcode && (
          <p className="hint-text">
            Übertrag die Werte pro 100 g von der Packung. Das Produkt wird mit dem Barcode {barcode} gespeichert, beim nächsten Scan kennt die App es.
          </p>
        )}
        {!entry && !barcode && (
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'total', label: 'Gesamtwerte' },
              { value: 'per100', label: 'Pro 100 g' }
            ]}
          />
        )}
        <Field label="Name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Omas Lasagne" />
        </Field>
        <div className="grid-2">
          <Field label={mode === 'per100' ? 'Kalorien / 100 g' : 'Kalorien'}>
            <NumberInput value={kcal} onChange={setKcal} unit="kcal" big />
          </Field>
          {mode === 'per100' ? (
            <Field label="Menge">
              <NumberInput value={grams} onChange={setGrams} unit="g" decimal big />
            </Field>
          ) : (
            <Field label="Protein">
              <NumberInput value={protein} onChange={setProtein} unit="g" decimal big />
            </Field>
          )}
        </div>
        <div className={mode === 'per100' ? 'grid-3' : 'grid-2'}>
          {mode === 'per100' && (
            <Field label="Protein">
              <NumberInput value={protein} onChange={setProtein} unit="g" decimal />
            </Field>
          )}
          <Field label="Kohlenhydrate">
            <NumberInput value={carbs} onChange={setCarbs} unit="g" decimal />
          </Field>
          <Field label="Fett">
            <NumberInput value={fat} onChange={setFat} unit="g" decimal />
          </Field>
        </div>
        {tracked.length > 0 && (
          <div className="grid-2">
            {tracked.map((n) => (
              <Field key={n} label={EXTRA[n].short}>
                <NumberInput value={extra[n]} onChange={(v) => setExtra((x) => ({ ...x, [n]: v }))} unit={EXTRA[n].unit} decimal={EXTRA[n].unit === 'g'} />
              </Field>
            ))}
          </div>
        )}
        {tracked.length > 0 && <p className="hint-text">{tracked.map((n) => EXTRA[n].label).join(', ')}: optional, falls auf der Packung angegeben.</p>}

        {mode === 'per100' && valid && (
          <p className="hint-text">
            Für {fmtInt(grams ?? 0)} g: <span className="num">{fmtInt(totals.kcal)} kcal</span>. Wird unter „Meine Lebensmittel“ gespeichert.
          </p>
        )}

        {mode === 'total' && !entry && (
          <div className="list glass">
            <div className="row">
              <span className="row-main">
                <span className="row-title">Für später merken</span>
                <span className="row-sub">Unter „Meine Lebensmittel“ speichern</span>
              </span>
              <Toggle checked={remember} onChange={setRemember} label="Für später merken" />
            </div>
          </div>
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
