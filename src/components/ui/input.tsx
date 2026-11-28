"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  suffix?: React.ReactNode;
  prefix?: React.ReactNode;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, suffix, prefix, error, type, ...props }, ref) => {
  return (
    <div className="w-full">
      <div
        className={cn(
          "flex h-12 items-center gap-2 rounded-[14px] bg-elevated px-4 transition-shadow focus-within:ring-2 focus-within:ring-accent/50",
          error && "ring-2 ring-danger/60",
          className
        )}
      >
        {prefix ? <span className="text-muted text-[15px]">{prefix}</span> : null}
        <input
          ref={ref}
          type={type}
          inputMode={type === "number" ? "decimal" : props.inputMode}
          className="h-full w-full min-w-0 flex-1 bg-transparent text-[16px] text-fg placeholder:text-muted-2 outline-none tabular"
          {...props}
        />
        {suffix ? <span className="shrink-0 text-[14px] text-muted">{suffix}</span> : null}
      </div>
      {error ? <p className="mt-1.5 px-1 text-[12px] text-danger">{error}</p> : null}
    </div>
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: string }>(
  ({ className, error, ...props }, ref) => (
    <div className="w-full">
      <textarea
        ref={ref}
        className={cn(
          "min-h-[96px] w-full rounded-[14px] bg-elevated px-4 py-3 text-[16px] text-fg placeholder:text-muted-2 outline-none focus:ring-2 focus:ring-accent/50",
          error && "ring-2 ring-danger/60",
          className
        )}
        {...props}
      />
      {error ? <p className="mt-1.5 px-1 text-[12px] text-danger">{error}</p> : null}
    </div>
  )
);
Textarea.displayName = "Textarea";

export function Label({ children, className, hint }: { children: React.ReactNode; className?: string; hint?: string }) {
  return (
    <div className={cn("mb-2 flex items-baseline justify-between px-1", className)}>
      <span className="text-[13px] font-medium uppercase tracking-wide text-muted">{children}</span>
      {hint ? <span className="text-[12px] text-muted-2">{hint}</span> : null}
    </div>
  );
}

export function Field({ label, hint, children, className }: { label?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      {label ? <Label hint={hint}>{label}</Label> : null}
      {children}
    </div>
  );
}

/** Native select — on iOS it opens the system picker, which feels the most native. */
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { error?: string }>(
  ({ className, children, error, ...props }, ref) => (
    <div className="w-full">
      <div className={cn("relative h-12 rounded-[14px] bg-elevated focus-within:ring-2 focus-within:ring-accent/50", error && "ring-2 ring-danger/60", className)}>
        <select ref={ref} className="h-full w-full appearance-none bg-transparent px-4 pr-10 text-[16px] text-fg outline-none" {...props}>
          {children}
        </select>
        <svg className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {error ? <p className="mt-1.5 px-1 text-[12px] text-danger">{error}</p> : null}
    </div>
  )
);
Select.displayName = "Select";
