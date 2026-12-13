import { formatKeys } from '../../lib/platform';

export function Kbd({ keys, className = '' }: { keys: string; className?: string }) {
  return (
    <kbd className={`rounded border border-line bg-surface-2 px-1.5 py-px font-mono text-[10px] text-muted ${className}`}>
      {formatKeys(keys)}
    </kbd>
  );
}
