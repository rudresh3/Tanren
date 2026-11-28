// Generates PNG app icons + iOS splash images from public/icons/icon.svg.
// Run: npm run icons   (uses sharp, installed as a devDependency)
import sharp from "sharp";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const svgPath = path.join(root, "public/icons/icon.svg");
const outDir = path.join(root, "public/icons");
await mkdir(outDir, { recursive: true });
const svg = await readFile(svgPath);

const sizes = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
  ["favicon-32.png", 32],
];
for (const [name, size] of sizes) {
  await sharp(svg).resize(size, size).png().toFile(path.join(outDir, name));
  console.log("✓", name);
}

// Maskable icon: same artwork padded on a solid background (safe zone 80%).
const inner = Math.round(512 * 0.8);
const art = await sharp(svg).resize(inner, inner).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#0B0B0D" } })
  .composite([{ input: art, gravity: "centre" }])
  .png()
  .toFile(path.join(outDir, "icon-maskable-512.png"));
console.log("✓ icon-maskable-512.png");

// iOS splash screens (portrait) for common iPhone sizes.
const splashes = [
  ["splash-1170x2532.png", 1170, 2532], // iPhone 12/13/14 Pro
  ["splash-1179x2556.png", 1179, 2556], // iPhone 14 Pro / 15 / 16
  ["splash-1290x2796.png", 1290, 2796], // iPhone 14 Pro Max / 15 Plus
  ["splash-1206x2622.png", 1206, 2622], // iPhone 16 Pro
  ["splash-1320x2868.png", 1320, 2868], // iPhone 16 Pro Max
  ["splash-1125x2436.png", 1125, 2436], // iPhone X/XS/11 Pro
  ["splash-828x1792.png", 828, 1792], // iPhone XR / 11
  ["splash-750x1334.png", 750, 1334], // iPhone SE
];
for (const [name, w, h] of splashes) {
  const logo = await sharp(svg).resize(Math.round(w * 0.3)).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background: "#0B0B0D" } })
    .composite([{ input: logo, gravity: "centre" }])
    .png()
    .toFile(path.join(outDir, name));
  console.log("✓", name);
}
