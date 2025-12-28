import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-11 w-full rounded-lg border border-cyber-light/50 bg-cyber-dark/80 px-4 py-2 text-sm font-mono text-gray-200 placeholder:text-gray-500 transition-all duration-200',
          'focus:outline-none focus:border-neon-teal/50 focus:shadow-[0_0_15px_rgba(0,245,212,0.1)] focus:ring-1 focus:ring-neon-teal/30',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[120px] w-full rounded-lg border border-cyber-light/50 bg-cyber-dark/80 px-4 py-3 text-sm font-mono text-gray-200 placeholder:text-gray-500 transition-all duration-200 resize-none',
          'focus:outline-none focus:border-neon-teal/50 focus:shadow-[0_0_15px_rgba(0,245,212,0.1)] focus:ring-1 focus:ring-neon-teal/30',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

export { Input, Textarea };
