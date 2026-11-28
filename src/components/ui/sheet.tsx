"use client";

import * as React from "react";
import { Drawer } from "vaul";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Bottom sheet built on vaul — swipe-to-dismiss, iOS-style grabber, safe-area aware.
 */
export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Use "full" for tall content like food pickers. */
  height?: "auto" | "full" | "tall";
  className?: string;
  dismissible?: boolean;
}

export function Sheet({ open, onOpenChange, title, description, children, footer, height = "auto", className, dismissible = true }: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} dismissible={dismissible} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]" />
        <Drawer.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-[26px] bg-card outline-none",
            height === "full" && "h-[94dvh]",
            height === "tall" && "h-[80dvh]",
            height === "auto" && "max-h-[92dvh]",
            className
          )}
        >
          <Drawer.Title className="sr-only">{typeof title === "string" ? title : "Sheet"}</Drawer.Title>
          <Drawer.Description className="sr-only">{typeof description === "string" ? description : ""}</Drawer.Description>
          <div className="mx-auto mt-2.5 h-[5px] w-10 shrink-0 rounded-full bg-[#3a3a40]" />
          {title ? (
            <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-3">
              <div className="min-w-0">
                <h2 className="text-[20px] font-bold tracking-tight">{title}</h2>
                {description ? <p className="mt-0.5 text-[13px] text-muted">{description}</p> : null}
              </div>
              <button onClick={() => onOpenChange(false)} className="grid size-8 shrink-0 place-items-center rounded-full bg-elevated text-muted active:scale-95" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 [-webkit-overflow-scrolling:touch]">{children}</div>
          {footer ? <div className="shrink-0 border-t border-line/60 px-5 pt-3 pb-[calc(var(--sab)+16px)]">{footer}</div> : <div className="h-[calc(var(--sab)+8px)] shrink-0" />}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
