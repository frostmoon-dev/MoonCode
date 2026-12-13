import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  children: ReactNode;
  size?: 'sm' | 'md';
}

export function IconButton({ label, active, children, size = 'sm', className = '', ...rest }: Props) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-fg focus-visible:outline-1 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40 ${
        size === 'sm' ? 'h-6 w-6' : 'h-8 w-8'
      } ${active ? 'bg-hover text-fg' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
