// Tiny shared bits of UI so the components stay consistent.
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const base =
  'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

export function Button({ variant = 'secondary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost' }) {
  const look =
    variant === 'primary'
      ? 'bg-ink text-paper hover:opacity-90'
      : variant === 'danger'
        ? 'bg-red-600 text-white hover:bg-red-700'
        : variant === 'ghost'
          ? 'text-ink-2 hover:text-ink hover:bg-paper-2'
          : 'border border-line bg-card text-ink hover:bg-paper-2';
  return <button type="button" className={`${base} ${look} ${className}`} {...rest} />;
}

export const fieldClass = 'mt-1 block w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink';

export function Panel({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label} className={`rounded-3xl border border-line bg-card p-5 shadow-[0_20px_50px_-30px_rgb(0_0_0/0.35)] sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function Kbd({ children, tone = 'plain', size = 'md' }: { children: ReactNode; tone?: 'plain' | 'target' | 'mod'; size?: 'sm' | 'md' | 'lg' }) {
  const cls = ['cap', tone === 'target' ? 'cap-target' : tone === 'mod' ? 'cap-mod' : '', size === 'lg' ? 'cap-lg' : size === 'sm' ? 'cap-sm' : ''].join(' ');
  return <kbd className={cls}>{children}</kbd>;
}

/** Segmented control: a row of radio buttons that look like pills. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange(v: T): void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-paper-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${value === o.value ? 'bg-ink text-paper shadow' : 'text-ink-2 hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const OS_LABELS = { macos: 'macOS', windows: 'Windows', linux: 'Linux' } as const;
