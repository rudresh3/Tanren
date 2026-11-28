"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { haptic } from "@/lib/haptics";

/** Elapsed timer from a start ISO timestamp (survives reloads). */
export function useElapsed(startedAt?: string | null, running = true) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const tick = () => setSec(Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)));
    tick();
    if (!running) return;
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, [startedAt, running]);
  return sec;
}

/** Countdown rest timer with haptic on finish. */
export function useRestTimer() {
  const [remaining, setRemaining] = useState(0);
  const [total, setTotal] = useState(0);
  const endRef = useRef<number | null>(null);
  const raf = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (raf.current) clearInterval(raf.current);
    raf.current = null;
    endRef.current = null;
    setRemaining(0);
    setTotal(0);
  }, []);

  const start = useCallback(
    (seconds: number) => {
      if (raf.current) clearInterval(raf.current);
      const end = Date.now() + seconds * 1000;
      endRef.current = end;
      setTotal(seconds);
      setRemaining(seconds);
      raf.current = setInterval(() => {
        const left = Math.max(0, Math.round((end - Date.now()) / 1000));
        setRemaining(left);
        if (left <= 0) {
          haptic("success");
          if (raf.current) clearInterval(raf.current);
          raf.current = null;
          endRef.current = null;
          // Play a short beep when allowed
          try {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (Ctx) {
              const ctx = new Ctx();
              const o = ctx.createOscillator();
              const g = ctx.createGain();
              o.frequency.value = 880;
              g.gain.value = 0.05;
              o.connect(g).connect(ctx.destination);
              o.start();
              o.stop(ctx.currentTime + 0.18);
            }
          } catch {
            /* ignore */
          }
        }
      }, 250);
    },
    []
  );

  const adjust = useCallback((delta: number) => {
    if (!endRef.current) return;
    endRef.current += delta * 1000;
    setTotal((t) => Math.max(1, t + delta));
    setRemaining((r) => Math.max(0, r + delta));
  }, []);

  useEffect(() => () => {
    if (raf.current) clearInterval(raf.current);
  }, []);

  return { remaining, total, running: remaining > 0, start, stop, adjust };
}
