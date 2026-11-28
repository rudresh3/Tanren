// Downloads every exercise demo GIF referenced in src/lib/data/exercise-media.ts into
// public/exercises/<exercise-id>.gif so the app serves them itself (no CDN at runtime).
//
// Run: npm run gifs            (re-run safely; existing files are skipped)
//
// Source: https://github.com/JahelCuadrado/ExerciseGymGifsDB (release v1.1.0).
// The GIFs belong to their original authors — keep this for personal use and don't publish them.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE = "https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0";
const root = process.cwd();
const outDir = path.join(root, "public", "exercises");
const mediaFile = await readFile(path.join(root, "src/lib/data/exercise-media.ts"), "utf8");

// Parse lines like:  ex_bench_press: { path: "pectorals/barbell-bench-press" },
const entries = [...mediaFile.matchAll(/(ex_[a-z0-9_]+):\s*\{\s*path:\s*"([^"]+)"/g)].map((m) => ({ id: m[1], src: m[2] }));
if (!entries.length) {
  console.error("No exercise GIF mappings found in exercise-media.ts");
  process.exit(1);
}

await mkdir(outDir, { recursive: true });
let downloaded = 0;
let skipped = 0;
let failed = 0;
let bytes = 0;

for (const { id, src } of entries) {
  const dest = path.join(outDir, `${id}.gif`);
  try {
    const s = await stat(dest);
    if (s.size > 1000) {
      skipped++;
      bytes += s.size;
      continue;
    }
  } catch {
    /* not downloaded yet */
  }
  try {
    const res = await fetch(`${SOURCE}/${src}.gif`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(0, 3).toString() !== "GIF") throw new Error("not a GIF");
    await writeFile(dest, buf);
    downloaded++;
    bytes += buf.length;
    console.log(`✓ ${id}.gif  (${Math.round(buf.length / 1024)} KB)`);
  } catch (e) {
    failed++;
    console.error(`✗ ${id}: ${e.message}`);
  }
}

console.log(`\n${downloaded} downloaded, ${skipped} already present, ${failed} failed · ${(bytes / 1024 / 1024).toFixed(1)} MB in public/exercises`);
if (failed) process.exit(1);
