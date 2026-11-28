"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera, Columns2, Lock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Segmented } from "@/components/ui/segmented";
import { Field, Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import { useLatestWeight } from "@/lib/hooks/use-data";
import type { ProgressPhoto } from "@/lib/types";
import { prettyDate, todayKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

type Pose = ProgressPhoto["pose"];

/** Downscale to ≤1280px JPEG to keep IndexedDB small and loads fast. */
async function compress(file: File, max = 1280, quality = 0.82): Promise<{ blob: Blob; thumb: Blob }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const draw = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    return new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/jpeg", quality));
  };
  const blob = await draw(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  const ts = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height));
  const thumb = await draw(Math.round(bitmap.width * ts), Math.round(bitmap.height * ts));
  return { blob, thumb };
}

function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function Photos() {
  const photos = useLiveQuery(() => db.progress_photos.orderBy("date").reverse().toArray(), []) ?? [];
  const latestWeight = useLatestWeight();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [pose, setPose] = useState<Pose>("front");
  const [date, setDate] = useState(todayKey());
  const [view, setView] = useState<ProgressPhoto | null>(null);
  const [compare, setCompare] = useState<ProgressPhoto[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const { blob, thumb } = await compress(pending);
      await put<ProgressPhoto>("progress_photos", { date, pose, blob, thumbnail: thumb, isPrivate: true, weightKg: latestWeight?.weightKg ?? null });
      haptic("success");
      toast.success("Photo saved on this device");
      setPending(null);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't process that image.");
    } finally {
      setBusy(false);
    }
  };

  const toggleCompare = (p: ProgressPhoto) => {
    haptic("selection");
    setCompare((c) => (c.some((x) => x.id === p.id) ? c.filter((x) => x.id !== p.id) : c.length >= 2 ? [c[1], p] : [...c, p]));
  };

  const byPose = useMemo(() => photos, [photos]);

  return (
    <Page
      title="Progress photos"
      back="/progress"
      right={
        <>
          <Button size="icon" variant={compareMode ? "subtle" : "secondary"} onClick={() => { setCompareMode((v) => !v); setCompare([]); }} aria-label="Compare">
            <Columns2 />
          </Button>
          <Button size="icon" onClick={() => inputRef.current?.click()} aria-label="Add photo">
            <Camera />
          </Button>
        </>
      }
    >
      <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPending(f); setDate(todayKey()); } e.target.value = ""; }} />
      <div className="grid gap-3">
        <div className="flex items-center gap-2 rounded-[14px] bg-card px-4 py-3 text-[12.5px] text-muted">
          <Lock className="size-4 shrink-0 text-accent" />
          Photos are stored only in this device&apos;s private database and are never uploaded or synced.
        </div>

        {compareMode ? (
          <Card className="p-4">
            <p className="text-[13px] font-semibold">Select two photos to compare</p>
            <p className="text-[12px] text-muted">Same pose, lighting and time of day make the fairest comparison.</p>
            {compare.length === 2 ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {compare.map((p) => (
                  <CompareTile key={p.id} photo={p} />
                ))}
              </div>
            ) : null}
          </Card>
        ) : null}

        {byPose.length ? (
          <div className="grid grid-cols-3 gap-2">
            {byPose.map((p) => (
              <Thumb key={p.id} photo={p} selected={compare.some((x) => x.id === p.id)} onClick={() => (compareMode ? toggleCompare(p) : setView(p))} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Camera />} title="No photos yet" description="Take a front, side and back photo every 2 weeks. Same spot, same light, relaxed posture." action={<Button onClick={() => inputRef.current?.click()}>Add first photo</Button>} />
        )}
      </div>

      {/* New photo sheet */}
      <Sheet
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title="Save photo"
        footer={
          <Button block size="lg" onClick={save} loading={busy}>
            Save privately
          </Button>
        }
      >
        {pending ? (
          <div className="grid gap-4 py-2">
            <PendingPreview file={pending} />
            <Field label="Pose">
              <Segmented value={pose} onChange={setPose} options={[{ value: "front", label: "Front" }, { value: "side", label: "Side" }, { value: "back", label: "Back" }, { value: "other", label: "Other" }]} />
            </Field>
            <Field label="Date">
              <Input type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
        ) : null}
      </Sheet>

      {/* Viewer */}
      <Sheet open={!!view} onOpenChange={(o) => !o && setView(null)} height="full" title={view ? prettyDate(view.date, true) : ""} description={view ? `${view.pose} · ${view.weightKg ? `${view.weightKg} kg` : ""}` : ""}>
        {view ? (
          <div className="grid gap-3">
            <FullImage photo={view} />
            <Button variant="danger" onClick={() => setConfirmDel(true)}>
              <Trash2 /> Delete photo
            </Button>
          </div>
        ) : null}
      </Sheet>
      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete this photo?"
        description="This cannot be undone."
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (view) await remove("progress_photos", view.id);
          setView(null);
        }}
      />
    </Page>
  );
}

function Thumb({ photo, onClick, selected }: { photo: ProgressPhoto; onClick: () => void; selected?: boolean }) {
  const url = useObjectUrl(photo.thumbnail ?? photo.blob);
  return (
    <button onClick={onClick} className={cn("relative aspect-[3/4] overflow-hidden rounded-[14px] bg-elevated active:scale-[0.98]", selected && "ring-2 ring-accent")}>
      {url ? <img src={url} alt={`${photo.pose} ${photo.date}`} className="size-full object-cover" /> : null}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-left">
        <p className="text-[11px] font-semibold">{prettyDate(photo.date)}</p>
        <p className="text-[10px] capitalize text-white/70">{photo.pose}{photo.weightKg ? ` · ${photo.weightKg} kg` : ""}</p>
      </div>
    </button>
  );
}

function CompareTile({ photo }: { photo: ProgressPhoto }) {
  const url = useObjectUrl(photo.blob);
  return (
    <div>
      <div className="aspect-[3/4] overflow-hidden rounded-[14px] bg-elevated">{url ? <img src={url} alt="" className="size-full object-cover" /> : null}</div>
      <p className="mt-1 text-center text-[12px] font-medium">{prettyDate(photo.date, true)}</p>
      <p className="text-center text-[11px] text-muted">{photo.weightKg ? `${photo.weightKg} kg` : ""}</p>
    </div>
  );
}

function FullImage({ photo }: { photo: ProgressPhoto }) {
  const url = useObjectUrl(photo.blob);
  return <div className="overflow-hidden rounded-[18px] bg-elevated">{url ? <img src={url} alt="" className="w-full object-contain" /> : null}</div>;
}

function PendingPreview({ file }: { file: File }) {
  const url = useObjectUrl(file);
  return <div className="mx-auto aspect-[3/4] w-48 overflow-hidden rounded-[16px] bg-elevated">{url ? <img src={url} alt="" className="size-full object-cover" /> : null}</div>;
}
