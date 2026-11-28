"use client";

import { useEffect, useState } from "react";
import { Check, CloudDownload, Info, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Chip } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { ExerciseGif } from "@/components/workout/exercise-anim";
import { allGifUrls, GIF_STYLES, type GifStyle } from "@/lib/data/exercise-media";
import { MUSCLE_COLORS } from "@/lib/data/muscle-colors";
import { cacheAllGifs, cachedGifCount, useGifStyle } from "@/lib/hooks/use-media";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

/** Choose how exercise GIFs are presented on the dark UI, and confirm the offline cache. */

const SAMPLES = [
  { id: "ex_bench_press", name: "Barbell bench press", group: "Chest", color: MUSCLE_COLORS.chest },
  { id: "ex_squats", name: "Barbell back squat", group: "Quads", color: MUSCLE_COLORS.quads },
  { id: "ex_lateral_raises", name: "Lateral raises", group: "Shoulders", color: MUSCLE_COLORS.shoulders },
  { id: "ex_bicep_curls", name: "Dumbbell bicep curls", group: "Biceps", color: MUSCLE_COLORS.biceps },
  { id: "ex_deadlift", name: "Deadlift", group: "Hamstrings", color: MUSCLE_COLORS.hamstrings },
];

export function WorkoutDemos() {
  const [saved, setSaved] = useGifStyle();
  const [sample, setSample] = useState(SAMPLES[0]);
  const [style, setStyle] = useState<GifStyle>(saved);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [cached, setCached] = useState(0);
  const total = allGifUrls().length;

  useEffect(() => setStyle(saved), [saved]);
  useEffect(() => {
    cachedGifCount().then(setCached);
  }, [progress]);

  return (
    <Page
      title="Exercise demos"
      subtitle={`${total} animations stored in the app`}
      back="/workout"
      right={
        style !== saved ? (
          <Button
            size="sm"
            onClick={async () => {
              await setSaved(style);
              haptic("success");
              toast.success(`${GIF_STYLES.find((s) => s.key === style)?.name} style applied everywhere`);
            }}
          >
            Use this
          </Button>
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent">
            <Check className="size-3.5" strokeWidth={3} /> In use
          </span>
        )
      }
    >
      <div className="grid gap-5">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {SAMPLES.map((s) => (
            <Chip key={s.id} active={s.id === sample.id} onClick={() => setSample(s)}>
              {s.name}
            </Chip>
          ))}
        </div>

        <section className="grid gap-3">
          {GIF_STYLES.map((s) => {
            const active = style === s.key;
            return (
              <button key={s.key} onClick={() => setStyle(s.key)} className={cn("card flex items-center gap-4 p-3 text-left transition-all active:scale-[0.99]", active && "ring-2 ring-accent")}>
                <ExerciseGif exerciseId={sample.id} style={s.key} color={sample.color} className="size-28 shrink-0 rounded-[16px]" priority />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[16px] font-bold">{s.name}</p>
                    {saved === s.key ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">In use</span> : null}
                  </div>
                  <p className="mt-1 text-[12.5px] leading-snug text-muted">{s.desc}</p>
                </div>
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", active ? "border-accent bg-accent text-on-accent" : "border-muted-2")}>{active ? <Check className="size-3.5" strokeWidth={3} /> : null}</span>
              </button>
            );
          })}
        </section>

        <section>
          <h2 className="mb-3 px-1 text-[17px] font-bold">How it looks mid-workout</h2>
          <div className="card overflow-hidden p-0" style={{ boxShadow: "0 0 0 1px rgba(198,255,69,0.25), 0 12px 40px rgba(198,255,69,0.08)" }}>
            <div className="relative">
              <ExerciseGif exerciseId={sample.id} style={style} color={sample.color} className="aspect-[16/11] w-full" rounded={false} priority />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#171719] to-transparent" />
              <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent backdrop-blur">
                <span className="size-1.5 animate-pulse rounded-full bg-accent" /> Now
              </span>
              <span className="absolute right-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">Tap for form</span>
            </div>
            <div className="flex items-center gap-3 px-4 pb-3 pt-1">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-bold">{sample.name}</p>
                <p className="flex items-center gap-1.5 text-[12px] text-muted">
                  <span className="size-1.5 rounded-full" style={{ background: sample.color }} /> {sample.group}
                </p>
              </div>
              <MoreHorizontal className="size-5 text-muted" />
            </div>
            <div className="flex gap-1 px-4 pb-4">
              {[1, 1, 0].map((d, i) => (
                <div key={i} className="h-1.5 flex-1 rounded-full" style={{ background: d ? "var(--color-accent)" : `${sample.color}66` }} />
              ))}
            </div>
          </div>
        </section>

        <section className="card p-4">
          <div className="flex items-center gap-3">
            <CloudDownload className="size-6 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">Offline cache</p>
              <p className="text-[12.5px] text-muted tabular">{progress ? `Saving ${progress.done}/${progress.total}…` : `${Math.min(cached, total)}/${total} demos cached for use without signal`}</p>
            </div>
          </div>
          {progress ? (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-elevated">
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
          ) : null}
          <Button
            block
            className="mt-3"
            variant={cached >= total ? "secondary" : "primary"}
            loading={!!progress}
            onClick={async () => {
              setProgress({ done: 0, total });
              const res = await cacheAllGifs((done, t) => setProgress({ done, total: t }));
              setProgress(null);
              haptic("success");
              if (res.failed) toast.error(`${res.ok} cached, ${res.failed} failed — try again on Wi-Fi.`);
              else toast.success("All demos are available offline.");
            }}
          >
            {cached >= total ? "Re-check offline cache" : "Cache all demos now"}
          </Button>
        </section>

        <div className="flex gap-2 px-1 text-[11.5px] leading-snug text-muted-2">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <p>
            Demos are served by the app itself, not an API. They come from{" "}
            <a className="text-accent" href="https://github.com/JahelCuadrado/ExerciseGymGifsDB" target="_blank" rel="noreferrer">
              ExerciseGymGifsDB
            </a>
            , whose authors retain rights — keep this deployment private. Custom exercises can carry your own GIF or photo from Exercise database → edit.
          </p>
        </div>
      </div>
    </Page>
  );
}
