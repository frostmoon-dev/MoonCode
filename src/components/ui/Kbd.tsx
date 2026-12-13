import { formatKeys } from '../../lib/platform';

export function Kbd({ keys, className = '' }: { keys: string; className?: string }) {
  return <kbd className={className}>{formatKeys(keys)}</kbd>;
}
