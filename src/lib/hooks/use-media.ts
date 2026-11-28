"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getSetting, setSetting } from "@/lib/db/repo";
import { allGifUrls, MEDIA_CACHE, type GifStyle } from "@/lib/data/exercise-media";

export function useGifStyle(): [GifStyle, (s: GifStyle) => Promise<void>] {
  const style = useLiveQuery(() => getSetting<GifStyle>("gifStyle", "spotlight"), []) ?? "spotlight";
  return [style, (s) => setSetting("gifStyle", s)];
}

/**
 * Copies every bundled exercise GIF (same-origin, /exercises/*.gif) into the offline cache so the
 * installed PWA plays them with no connection. Runs automatically once after startup.
 */
export async function cacheAllGifs(onProgress?: (done: number, total: number) => void): Promise<{ ok: number; failed: number }> {
  if (typeof caches === "undefined") return { ok: 0, failed: 0 };
  const cache = await caches.open(MEDIA_CACHE);
  const urls = allGifUrls();
  let ok = 0;
  let failed = 0;
  let done = 0;
  const queue = [...urls];
  const worker = async () => {
    while (queue.length) {
      const url = queue.shift()!;
      try {
        if (!(await cache.match(url))) {
          const res = await fetch(url);
          if (!res.ok) throw new Error(String(res.status));
          await cache.put(url, res);
        }
        ok++;
      } catch {
        failed++;
      }
      done++;
      onProgress?.(done, urls.length);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (!failed) await setSetting("gifsCachedAt", new Date().toISOString());
  return { ok, failed };
}

export async function cachedGifCount(): Promise<number> {
  if (typeof caches === "undefined") return 0;
  const cache = await caches.open(MEDIA_CACHE);
  return (await cache.keys()).length;
}
