import { useId } from 'react';

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}

/** A labelled on/off switch. */
export function Toggle({ checked, onChange, label, description }: Props) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <span className="min-w-0">
        <span id={id} className="block text-[length:var(--t-ui)] text-ink">
          {label}
        </span>
        {description && <span className="hint block leading-snug">{description}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} className="switch mt-0.5" onClick={() => onChange(!checked)} />
    </div>
  );
}
