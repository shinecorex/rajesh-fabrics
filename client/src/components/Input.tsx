import { forwardRef } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, icon, className = '', id, ...rest }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal-700">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-charcoal-700/60">{icon}</span>}
          <input
            ref={ref}
            id={inputId}
            className={`w-full rounded-sm border bg-white px-4 py-3 text-sm text-charcoal-900 outline-none transition-colors placeholder:text-charcoal-700/40 focus:border-gold-500 ${
              icon ? 'pl-10' : ''
            } ${error ? 'border-red-500' : 'border-ivory-200'} ${className}`}
            {...rest}
          />
        </div>
        {error ? (
          <p className="mt-1 text-xs text-red-600">{error}</p>
        ) : hint ? (
          <p className="mt-1 text-xs text-charcoal-700/60">{hint}</p>
        ) : null}
      </div>
    );
  },
);
Input.displayName = 'Input';
