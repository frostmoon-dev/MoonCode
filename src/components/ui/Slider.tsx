interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  disabled?: boolean;
}

export function Slider({ label, value, min, max, step = 1, onChange, format, disabled }: Props) {
  return (
    <label className={`block py-1.5 font-normal ${disabled ? 'opacity-40' : ''}`}>
      <span className="flex items-center justify-between text-[length:var(--t-ui)]">
        <span className="text-ink">{label}</span>
        <span className="num text-[length:var(--t-sm)] text-muted">{format ? format(value) : value}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
