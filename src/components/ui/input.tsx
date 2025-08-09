
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: 'default' | 'outline' | 'filled';
  inputSize?: 'sm' | 'md' | 'lg';
  error?: boolean;
  success?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = 'default', inputSize = 'md', error, success, ...props }, ref) => {
    const baseStyles = 'flex w-full font-primary transition-all duration-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 placeholder:text-neutral-400';
    
    const variantStyles = {
      default: 'bg-neutral-white border border-neutral-200 text-neutral-900 file:border-0 file:bg-transparent file:text-sm file:font-medium hover:border-neutral-300',
      outline: 'bg-transparent border border-neutral-300 text-neutral-900 file:border-0 file:bg-transparent file:text-sm file:font-medium hover:border-primary-500',
      filled: 'bg-neutral-50 border border-transparent text-neutral-900 file:border-0 file:bg-transparent file:text-sm file:font-medium hover:bg-neutral-100 focus:bg-neutral-white focus:border-primary-500',
    };

    const sizeStyles = {
      sm: 'h-8 px-3 py-1 text-sm rounded-design-sm',
      md: 'h-10 px-3 py-2 text-base rounded-design-md',
      lg: 'h-12 px-4 py-3 text-lg rounded-design-lg',
    };

    const stateStyles = error 
      ? 'border-secondary-500 focus-visible:ring-secondary-500' 
      : success 
      ? 'border-accent-green-500 focus-visible:ring-accent-green-500'
      : '';

    return (
      <input
        type={type}
        className={cn(
          baseStyles,
          variantStyles[variant],
          sizeStyles[inputSize],
          stateStyles,
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
