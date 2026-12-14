import { motion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { parseNum } from '../lib/format';

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

interface NumberInputProps {
  value: number | undefined;
  onChange: (n: number | undefined) => void;
  unit?: string;
  placeholder?: string;
  decimal?: boolean;
  autoFocus?: boolean;
  big?: boolean;
  ariaLabel?: string;
}

const toText = (v: number | undefined) => (v === undefined || Number.isNaN(v) ? '' : String(v).replace('.', ','));

export function NumberInput({ value, onChange, unit, placeholder, decimal, autoFocus, big, ariaLabel }: NumberInputProps) {
  const [text, setText] = useState(toText(value));

  useEffect(() => {
    const parsed = parseNum(text);
    if (value !== (Number.isNaN(parsed) ? undefined : parsed)) setText(toText(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className={`input-wrap ${big ? 'big' : ''}`}>
      <input
        className="input num"
        inputMode={decimal ? 'decimal' : 'numeric'}
        enterKeyHint="done"
        value={text}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const t = e.target.value.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, '');
          setText(t);
          const n = parseNum(t);
          onChange(Number.isNaN(n) ? undefined : n);
        }}
      />
      {unit && <span className="input-unit">{unit}</span>}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="input-wrap">
      <input className="input" {...props} />
    </div>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  ariaLabel?: string;
}

export function Segmented<T extends string>({ value, options, onChange, ariaLabel }: SegmentedProps<T>) {
  const id = useId();
  return (
    <div className="seg" role="radiogroup" aria-label={ariaLabel}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            className="seg-item"
            onClick={() => onChange(o.value)}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="seg-thumb"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="seg-label">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface StepperProps {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (n: number) => ReactNode;
  label: string;
}

export function Stepper({ value, onChange, step = 1, min = -Infinity, max = Infinity, format, label }: StepperProps) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n * 100) / 100));
  return (
    <div className="stepper" aria-label={label}>
      <button className="icon-btn plain" aria-label={`${label} verringern`} onClick={() => onChange(clamp(value - step))}>
        <Minus size={20} />
      </button>
      <span className="stepper-value num">{format ? format(value) : value}</span>
      <button className="icon-btn plain" aria-label={`${label} erhöhen`} onClick={() => onChange(clamp(value + step))}>
        <Plus size={20} />
      </button>
    </div>
  );
}

export function OptionCard({
  selected,
  onClick,
  title,
  hint,
  icon
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <button className={`option ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      {icon && <span className="option-icon">{icon}</span>}
      <span className="option-text">
        <span className="option-title">{title}</span>
        {hint && <span className="option-hint">{hint}</span>}
      </span>
      <span className="option-check" aria-hidden="true" />
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} className="toggle" onClick={() => onChange(!checked)}>
      <motion.span className="toggle-knob" layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} />
    </button>
  );
}
