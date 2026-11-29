import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-brand-blue hover:bg-brand-blueDark text-white shadow-button-blue hover:shadow-button-blue-hover border border-transparent',
  secondary:
    'bg-brand-blueTint hover:bg-blue-100/80 text-brand-blue border border-brand-blue/15',
  outline:
    'bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 shadow-2xs',
  ghost:
    'bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-transparent',
  danger:
    'bg-rose-600 hover:bg-rose-700 text-white shadow-xs border border-transparent',
  warning:
    'bg-amber-600 hover:bg-amber-700 text-white shadow-xs border border-transparent'
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-xs rounded-control gap-2',
  lg: 'h-12 px-6 text-sm rounded-full gap-2',
  icon: 'h-9 w-9 p-0 rounded-lg justify-center'
};

/**
 * Shared design-system button with consistent heights, active/focus feedback, and loading states.
 */
const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  ...props
}) => {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-bold transition-all duration-150 select-none cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
};

export default Button;
