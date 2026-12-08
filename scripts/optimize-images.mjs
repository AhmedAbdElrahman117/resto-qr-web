import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT_DIR = path.resolve(process.cwd());
const ASSETS_DIR = path.join(ROOT_DIR, "assets");
const RASTER_EXTS = new Set([".jpg", ".jpeg", ".png"]);

async function collectImages(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectImages(fullPath)));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (RASTER_EXTS.has(ext)) {
        files.push(fullPath);
      }
    }
  }
  return files;
}

function getTargetMaxWidth(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.includes("hero") || lower.includes("banner")) {
    return 1400;
  }
  if (lower.includes("cart-") || lower.includes("logo")) {
    return 400;
  }
  return 960;
}

async function optimizeImage(filePath) {
  const ext = path.extname(filePath);
  const fileName = path.basename(filePath);
  const outPath = filePath.slice(0, -ext.length) + ".webp";
  const maxWidth = getTargetMaxWidth(fileName);

  const quality = ext.toLowerCase() === ".png" ? 82 : 76;
  const originalStat = await fs.stat(filePath);
  const pipeline = sharp(filePath)
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality, effort: 6 });

  await pipeline.toFile(outPath);
  const optimizedStat = await fs.stat(outPath);

  return {
    relSource: path.relative(ROOT_DIR, filePath),
    relOutput: path.relative(ROOT_DIR, outPath),
    beforeBytes: originalStat.size,
    afterBytes: optimizedStat.size
  };
}

async function main() {
  const images = await collectImages(ASSETS_DIR);
  if (images.length === 0) {
    console.log("No raster images found in assets/.");
    return;
  }

  let totalBefore = 0;
  let totalAfter = 0;
  const results = [];

  for (const imgPath of images) {
    const result = await optimizeImage(imgPath);
    totalBefore += result.beforeBytes;
    totalAfter += result.afterBytes;
    results.push(result);
  }

  for (const item of results) {
    const savedPct = item.beforeBytes > 0
      ? (((item.beforeBytes - item.afterBytes) / item.beforeBytes) * 100).toFixed(1)
      : "0.0";
    console.log(
      `${item.relSource} -> ${item.relOutput} | ${(item.beforeBytes / 1024).toFixed(1)} KB -> ${(item.afterBytes / 1024).toFixed(1)} KB (-${savedPct}%)`
    );
  }

  const totalSavedPct = totalBefore > 0
    ? (((totalBefore - totalAfter) / totalBefore) * 100).toFixed(1)
    : "0.0";
  console.log(
    `\nOptimized ${results.length} images with sharp: ${(totalBefore / 1024).toFixed(1)} KB -> ${(totalAfter / 1024).toFixed(1)} KB (-${totalSavedPct}%)`
  );
}

main().catch((error) => {
  console.error("Image optimization failed:", error);
  process.exit(1);
});
