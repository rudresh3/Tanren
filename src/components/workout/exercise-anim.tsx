"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Dumbbell } from "lucide-react";
import { db } from "@/lib/db";
import { gifUrl, type GifStyle } from "@/lib/data/exercise-media";
import { useGifStyle } from "@/lib/hooks/use-media";
import { cn } from "@/lib/utils";

/** Object URL for a custom exercise's uploaded media (local IndexedDB), revoked on unmount. */
function useCustomMediaUrl(exerciseId: string): string | null | undefined {
  const media = useLiveQuery(() => db.exercise_media.get(exerciseId), [exerciseId]);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!media?.blob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(media.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [media]);
  if (media === undefined) return undefined; // loading
  return url;
}

/**
 * Animated exercise demo. Bundled GIFs have white backgrounds, so each style adapts them to the
 * dark UI. Custom exercises can carry their own uploaded GIF/image; otherwise a coloured icon tile.
 */
export function ExerciseGif({
  exerciseId,
  className,
  style: styleOverride,
  color = "#C6FF45",
  rounded = true,
  priority = false,
}: {
  exerciseId: string;
  className?: string;
  style?: GifStyle;
  color?: string;
  rounded?: boolean;
  priority?: boolean;
}) {
  const [saved] = useGifStyle();
  const style = styleOverride ?? saved;
  const custom = useCustomMediaUrl(exerciseId);
  const url = custom ?? gifUrl(exerciseId);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (custom === undefined && !gifUrl(exerciseId)) return <div className={cn("animate-pulse bg-elevated", className)} />;
  if (!url || failed) return <IconTile className={cn(rounded && "rounded-[inherit]", className)} color={color} />;

  const isCustom = !!custom;
  const panel = isCustom
    ? { background: "#111113" }
    : style === "studio"
      ? { background: "#FFFFFF" }
      : style === "dark"
        ? { background: "#000000" }
        : { background: "radial-gradient(120% 90% at 50% 40%, #F4F4F6 0%, #E4E4E8 55%, #BDBDC4 100%)" };

  return (
    <div className={cn("relative overflow-hidden", className)} style={panel}>
      {!loaded ? <div className="absolute inset-0 animate-pulse" style={{ background: isCustom || style === "dark" ? "#111113" : "#E8E8EC" }} /> : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt=""
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn("absolute inset-0 size-full transition-opacity duration-300", isCustom ? "object-cover" : "object-contain", loaded ? "opacity-100" : "opacity-0")}
        style={isCustom ? undefined : style === "dark" ? { filter: "invert(1) hue-rotate(180deg) brightness(0.92) contrast(1.08)" } : style === "spotlight" ? { mixBlendMode: "multiply" } : undefined}
      />
      {!isCustom && style === "spotlight" ? <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.18)]" /> : null}
    </div>
  );
}

export function IconTile({ className, color = "#C6FF45" }: { className?: string; color?: string }) {
  return (
    <div className={cn("grid place-items-center", className)} style={{ background: `${color}1a`, color }}>
      <Dumbbell className="size-1/3 max-h-10 max-w-10" />
    </div>
  );
}
