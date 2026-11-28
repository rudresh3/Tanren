"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[14px] font-semibold transition-all duration-150 select-none disabled:pointer-events-none disabled:opacity-40 active:scale-[0.97] outline-none focus-visible:ring-2 focus-visible:ring-accent/60 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-black hover:bg-accent-dim",
        secondary: "bg-elevated text-fg hover:bg-[#2a2a2e]",
        ghost: "bg-transparent text-fg hover:bg-elevated/60",
        subtle: "bg-accent-soft text-accent",
        danger: "bg-danger/15 text-danger",
        outline: "border border-line bg-transparent text-fg",
      },
      size: {
        sm: "h-9 px-3.5 text-[13px] [&_svg]:size-4",
        md: "h-11 px-4 text-[15px] [&_svg]:size-[18px]",
        lg: "h-[52px] px-5 text-[16px] [&_svg]:size-5 rounded-[16px]",
        icon: "size-10 [&_svg]:size-5",
        "icon-sm": "size-8 rounded-[10px] [&_svg]:size-4",
        "icon-lg": "size-12 rounded-[16px] [&_svg]:size-6",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  hapticKind?: Parameters<typeof haptic>[0] | null;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, block, asChild = false, loading, children, onClick, hapticKind = "light", disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, block }), className)}
        disabled={disabled || loading}
        onClick={(e) => {
          if (hapticKind) haptic(hapticKind);
          onClick?.(e);
        }}
        {...props}
      >
        {loading ? <Loader2 className="animate-spin" /> : null}
        {children}
      </Comp>
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
