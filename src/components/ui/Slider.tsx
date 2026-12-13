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
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className={`block py-1.5 ${disabled ? 'opacity-40' : ''}`}>
      <span className="mb-1 flex items-center justify-between text-[12.5px]">
        <span className="text-fg">{label}</span>
        <span className="font-mono text-[11px] text-muted">{format ? format(value) : value}</span>
      </span>
      <input
        type="range"
        className="mc-slider w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ ['--pct' as string]: `${pct}%` }}
      />
    </label>
  );
}
