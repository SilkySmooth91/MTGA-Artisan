import { forwardRef } from 'react';

const BUTTON_VARIANTS = {
  primary: 'bg-primary text-white hover:brightness-110',
  secondary: 'border border-white/20 bg-transparent text-text hover:bg-white/10',
  danger: 'bg-primary text-white hover:brightness-110',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', className = '', type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
});

export function TextField({ label, error, hint, id, className = '', ...props }) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-text">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
        className={`w-full rounded-md border bg-white/5 px-3 py-2 text-sm text-text placeholder:text-muted/60 focus:outline-2 focus:outline-primary ${
          error ? 'border-red-500' : 'border-white/15'
        }`}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-10 text-sm text-muted">
      <span className="size-5 animate-spin rounded-full border-2 border-white/20 border-t-primary" />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-md border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="rounded-md border border-dashed border-white/15 px-6 py-10 text-center">
      <p className="font-semibold text-text">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Panel({ className = '', ...props }) {
  return <div className={`rounded-lg border border-white/10 bg-white/5 p-5 ${className}`} {...props} />;
}

export function PageHeader({ title, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-heading text-3xl tracking-wide text-text md:text-4xl">{title}</h1>
      {actions}
    </div>
  );
}
