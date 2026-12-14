import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const source = path.resolve("public/icon-source.svg");
const outDir = path.resolve("public/icons");
await fs.mkdir(outDir, { recursive: true });
const jobs = [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512],
  ["apple-touch-icon.png", 180],
];
for (const [name, size] of jobs) {
  await sharp(source).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(outDir, name));
  console.log("wrote", name, size);
}
