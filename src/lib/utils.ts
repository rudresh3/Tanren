import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // Fallback for older WebKit builds
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const nowIso = () => new Date().toISOString();

export function round(n: number, dp = 0): number {
  const f = Math.pow(10, dp);
  return Math.round((n + Number.EPSILON) * f) / f;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function formatNumber(n: number, dp = 0): string {
  if (!Number.isFinite(n)) return "–";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: dp, minimumFractionDigits: 0 }).format(n);
}

export function formatCurrency(n: number, currency = "INR"): string {
  if (!Number.isFinite(n)) return "–";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: n % 1 === 0 ? 0 : 2,
  }).format(n);
}

export function formatKg(n: number | undefined | null, dp = 1): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return "–";
  return `${n.toFixed(dp)} kg`;
}

export function formatGrams(n: number): string {
  if (n >= 1000) return `${round(n / 1000, n % 1000 === 0 ? 0 : 2)} kg`;
  return `${round(n)} g`;
}

export function formatMl(n: number): string {
  if (n >= 1000) return `${round(n / 1000, 2)} L`;
  return `${round(n)} ml`;
}

export function pct(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return clamp((part / total) * 100, 0, 100);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function average(nums: number[]): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0);
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);
}
