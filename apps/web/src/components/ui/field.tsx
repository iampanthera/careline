import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';
export function Field({
  label,
  error,
  id,
  icon,
  action,
  className,
  ...props
}: ComponentProps<'input'> & {
  id: string;
  label: string;
  error?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <div className="relative flex items-center">
        {icon && <span className="absolute left-3.5 text-neutral">{icon}</span>}
        <input
          {...props}
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : undefined}
          className={cn('control', icon && 'pl-11', action && 'pr-12', className)}
        />
        {action}
      </div>
      {error && (
        <p className="text-[13px] text-error" id={id + '-error'} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
