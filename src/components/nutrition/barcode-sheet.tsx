"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Keyboard, Leaf, ScanBarcode, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Stepper } from "@/components/ui/stepper";
import { SourceBadge } from "@/components/ui/card";
import { findFoodByBarcode, lookupBarcode, saveScannedFood, type ScannedProduct } from "@/lib/nutrition/barcode";
import { macrosFromFood } from "@/lib/calc/nutrition";
import { useOnline } from "@/lib/hooks/use-data";
import type { Food } from "@/lib/types";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

type Phase = "scan" | "lookup" | "review";

/**
 * Camera barcode scanner → Open Food Facts lookup → save as a "label" food.
 * Uses @zxing/browser (pure JS, works in iOS Safari). Falls back to typing the number.
 */
export function BarcodeSheet({ open, onOpenChange, onFood }: { open: boolean; onOpenChange: (o: boolean) => void; onFood: (food: Food) => void }) {
  const online = useOnline();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const [phase, setPhase] = useState<Phase>("scan");
  const [camError, setCamError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [product, setProduct] = useState<ScannedProduct | null>(null);
  const [serving, setServing] = useState(100);
  const [cost, setCost] = useState(0);
  const [busy, setBusy] = useState(false);
  const lastCode = useRef<string>("");

  const stopCamera = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    const v = videoRef.current;
    const stream = v?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (v) v.srcObject = null;
  };

  const handleCode = async (code: string) => {
    if (!code || code === lastCode.current) return;
    lastCode.current = code;
    haptic("medium");
    stopCamera();
    setPhase("lookup");
    try {
      const existing = await findFoodByBarcode(code);
      if (existing) {
        toast.success(`Already in your database: ${existing.name}`);
        onFood(existing);
        onOpenChange(false);
        return;
      }
      const p = await lookupBarcode(code);
      if (!p) {
        toast.error(`Barcode ${code} isn't in Open Food Facts yet. Add it as a custom food instead.`);
        lastCode.current = "";
        setPhase("scan");
        return;
      }
      setProduct(p);
      setServing(p.servingGrams);
      setPhase("review");
    } catch (e) {
      toast.error(online ? `Lookup failed: ${(e as Error).message}` : "You're offline — barcode lookup needs a connection.");
      lastCode.current = "";
      setPhase("scan");
    }
  };

  // Start/stop the camera with the sheet
  useEffect(() => {
    if (!open) {
      stopCamera();
      setPhase("scan");
      setProduct(null);
      setManual("");
      setCamError(null);
      lastCode.current = "";
      return;
    }
    if (phase !== "scan") return;
    let cancelled = false;
    (async () => {
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
        if (cancelled || !videoRef.current) return;
        const controls = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } }, videoRef.current, (result) => {
          if (result) void handleCode(result.getText());
        });
        if (cancelled) controls.stop();
        else controlsRef.current = controls;
      } catch (e) {
        const msg = (e as Error).name === "NotAllowedError" ? "Camera permission was denied. Allow it in Settings → Safari → Camera, or type the barcode below." : `Camera unavailable: ${(e as Error).message}`;
        setCamError(msg);
      }
    })();
    return () => {
      cancelled = true;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, phase]);

  const previewFood: Food | null = product
    ? ({ id: "preview", name: product.name, category: "snack", mealTypes: [], isRaw: false, servingLabel: "1 serving", servingGrams: serving, per100: product.per100, costPerServing: cost, source: "label", isCustom: true, createdAt: "", updatedAt: "" } as Food)
    : null;
  const m = previewFood ? macrosFromFood(previewFood, serving) : null;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      height="full"
      title={phase === "review" ? "Check the label" : "Scan a barcode"}
      description={phase === "review" ? "Values from Open Food Facts — compare with the pack and edit if needed." : "Point the camera at the barcode on the pack."}
      footer={
        phase === "review" && product ? (
          <Button
            block
            size="lg"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const food = await saveScannedFood(product, serving, cost);
                haptic("success");
                toast.success("Added to your food database");
                onFood(food);
                onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            Save & use this food
          </Button>
        ) : undefined
      }
    >
      {phase !== "review" ? (
        <div className="grid gap-3 py-2">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px] bg-black">
            <video ref={videoRef} className="size-full object-cover" muted playsInline autoPlay />
            {/* viewfinder */}
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className={cn("h-[34%] w-[78%] rounded-[16px] border-2", phase === "lookup" ? "border-accent" : "border-white/70")} style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)" }} />
              {phase === "scan" && !camError ? <div className="absolute h-[2px] w-[74%] animate-pulse bg-accent/90" /> : null}
            </div>
            {phase === "lookup" ? (
              <div className="absolute inset-x-0 bottom-0 bg-black/70 px-4 py-2 text-center text-[13px] font-semibold text-accent">Looking up {lastCode.current}…</div>
            ) : null}
            {camError ? (
              <div className="absolute inset-0 grid place-items-center bg-black/80 px-6 text-center">
                <div>
                  <CameraOff className="mx-auto size-8 text-muted" />
                  <p className="mt-2 text-[13px] leading-snug text-muted">{camError}</p>
                </div>
              </div>
            ) : null}
          </div>

          {!online ? (
            <p className="flex items-center gap-2 rounded-[12px] bg-warn/10 px-3 py-2 text-[12.5px] text-warn">
              <WifiOff className="size-4" /> Offline — scanning works, but the product lookup needs a connection.
            </p>
          ) : null}

          <Field label="Or type the number" hint="EAN-13 / UPC">
            <div className="flex gap-2">
              <Input inputMode="numeric" placeholder="8901234567890" value={manual} onChange={(e) => setManual(e.target.value)} prefix={<Keyboard className="size-4" />} />
              <Button variant="secondary" disabled={manual.replace(/\D/g, "").length < 8} onClick={() => handleCode(manual.replace(/\D/g, ""))}>
                Look up
              </Button>
            </div>
          </Field>

          <p className="flex gap-2 px-1 text-[11.5px] leading-snug text-muted-2">
            <ScanBarcode className="mt-0.5 size-3.5 shrink-0" />
            Data from Open Food Facts, a free community database. Indian packaged foods are well covered for big brands; smaller ones may be missing — add those as custom foods.
          </p>
        </div>
      ) : product && m ? (
        <div className="grid gap-3 py-2">
          <div className="card flex items-center gap-3 p-4">
            {product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt="" className="size-16 shrink-0 rounded-[12px] bg-white object-contain" />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center rounded-[12px] bg-elevated text-muted">
                <Camera className="size-6" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-bold">{product.name}</p>
              <p className="truncate text-[12.5px] text-muted">
                {product.brand ?? "Unknown brand"}
                {product.quantity ? ` · ${product.quantity}` : ""}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <SourceBadge source="label" />
                {product.isVegetarian === true ? (
                  <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent">
                    <Leaf className="size-3" /> Vegetarian
                  </span>
                ) : product.isVegetarian === false ? (
                  <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[10.5px] font-semibold text-danger">Not vegetarian</span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="card p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Serving you'll log</p>
            <Stepper value={serving} onChange={setServing} step={5} min={1} max={2000} unit="g" size="lg" />
            <div className="mt-4 grid grid-cols-5 gap-1 rounded-[14px] bg-elevated p-3 text-center">
              {[
                ["kcal", m.kcal, "text-fg"],
                ["Protein", `${m.protein}g`, "text-protein"],
                ["Carbs", `${m.carbs}g`, "text-carbs"],
                ["Fat", `${m.fat}g`, "text-fat"],
                ["Fibre", `${m.fibre}g`, "text-fibre"],
              ].map(([l, v, c]) => (
                <div key={l as string}>
                  <p className={cn("text-[16px] font-bold tabular", c as string)}>{v}</p>
                  <p className="text-[10px] uppercase tracking-wide text-muted">{l}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-[11.5px] text-muted tabular">
              per 100 g: {product.per100.kcal} kcal · {product.per100.protein} P · {product.per100.carbs} C · {product.per100.fat} F · {product.per100.fibre} fibre
            </p>
          </div>

          <Field label="Cost per serving" hint="optional, for budget tracking">
            <Input type="number" prefix="₹" value={cost || ""} onChange={(e) => setCost(Number(e.target.value) || 0)} placeholder="0" />
          </Field>

          <Button
            variant="ghost"
            onClick={() => {
              setProduct(null);
              lastCode.current = "";
              setPhase("scan");
            }}
          >
            Scan a different product
          </Button>
        </div>
      ) : null}
    </Sheet>
  );
}
