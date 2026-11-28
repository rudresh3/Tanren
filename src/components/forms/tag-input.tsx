"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Chip } from "@/components/ui/segmented";
import { haptic } from "@/lib/haptics";

export function TagInput({
  value: rawValue,
  onChange,
  suggestions = [],
  placeholder = "Add…",
}: {
  /** May be undefined before a form has been populated (e.g. react-hook-form without defaultValues). */
  value: string[] | undefined;
  onChange: (v: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
}) {
  const value = Array.isArray(rawValue) ? rawValue : [];
  const [text, setText] = useState("");
  const add = (t: string) => {
    const v = t.trim();
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    haptic("selection");
    onChange([...value, v]);
    setText("");
  };
  const remove = (t: string) => {
    haptic("selection");
    onChange(value.filter((x) => x !== t));
  };
  const remaining = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()));
  return (
    <div>
      <div className="flex h-12 items-center gap-2 rounded-[14px] bg-elevated px-4 focus-within:ring-2 focus-within:ring-accent/50">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            }
          }}
          placeholder={placeholder}
          className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-2"
        />
        <button type="button" onClick={() => add(text)} className="grid size-8 place-items-center rounded-full bg-accent text-black" aria-label="Add">
          <Plus className="size-4" />
        </button>
      </div>
      {value.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {value.map((t) => (
            <span key={t} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-soft pl-3.5 pr-2 text-[14px] font-medium text-accent">
              {t}
              <button type="button" onClick={() => remove(t)} className="grid size-6 place-items-center rounded-full bg-accent/20" aria-label={`Remove ${t}`}>
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      {remaining.length ? (
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {remaining.map((s) => (
            <Chip key={s} onClick={() => add(s)}>
              + {s}
            </Chip>
          ))}
        </div>
      ) : null}
    </div>
  );
}
