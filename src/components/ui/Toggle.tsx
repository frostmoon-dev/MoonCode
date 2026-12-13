import { motion } from 'motion/react';

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}

export function Toggle({ checked, onChange, label, description }: Props) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 py-1.5">
      <span className="min-w-0">
        <span className="block text-[12.5px] text-fg">{label}</span>
        {description && <span className="block text-[11px] leading-snug text-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-[18px] w-8 shrink-0 rounded-full border transition-colors ${
          checked ? 'border-accent bg-accent' : 'border-line bg-surface-2'
        }`}
      >
        <motion.span
          layout
          className={`absolute top-[2px] h-3 w-3 rounded-full ${checked ? 'bg-accent-fg' : 'bg-muted'}`}
          style={{ left: checked ? 16 : 2 }}
        />
      </button>
    </label>
  );
}
