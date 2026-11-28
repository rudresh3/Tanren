/**
 * Haptic feedback helper. iOS Safari does not expose the Taptic engine to web
 * apps, but the Vibration API works on Android and newer WebKit builds support
 * <input type="checkbox" switch> haptics. We call vibrate where available and
 * fail silently elsewhere so the UX stays consistent.
 */
export type HapticKind = "light" | "medium" | "heavy" | "success" | "warning" | "error" | "selection";

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 8,
  medium: 15,
  heavy: 25,
  success: [10, 30, 15],
  warning: [20, 40, 20],
  error: [30, 50, 30, 50, 30],
  selection: 5,
};

export function haptic(kind: HapticKind = "light") {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(PATTERNS[kind]);
    }
  } catch {
    /* no-op */
  }
}
