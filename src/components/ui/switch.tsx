"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export const Switch = React.forwardRef<React.ElementRef<typeof SwitchPrimitive.Root>, React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>>(
  ({ className, onCheckedChange, ...props }, ref) => (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        "peer inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors data-[state=checked]:bg-accent data-[state=unchecked]:bg-[#39393d] disabled:opacity-50",
        className
      )}
      onCheckedChange={(v) => {
        haptic("selection");
        onCheckedChange?.(v);
      }}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-[27px] rounded-full shadow-md transition-[transform,background-color] data-[state=checked]:translate-x-5 data-[state=checked]:bg-on-accent data-[state=unchecked]:translate-x-0 data-[state=unchecked]:bg-white" />
    </SwitchPrimitive.Root>
  )
);
Switch.displayName = "Switch";
