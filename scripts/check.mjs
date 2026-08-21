import { readdir, readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "./build.mjs";

const maxCloudflareAssetSize = 25 * 1024 * 1024;
const { outputDir, siteUrl, prerendered } = await build();

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? filesIn(path) : [path];
  }));
  return nested.flat();
}

const files = await filesIn(outputDir);
const oversized = [];
for (const file of files) {
  const info = await stat(file);
  if (info.size > maxCloudflareAssetSize) oversized.push({ file, size: info.size });
}

const html = await readFile(resolve(outputDir, "index.html"), "utf8");
const required = [
  "<title>",
  'name="description"',
  'rel="canonical"',
  'property="og:image"',
  'type="application/ld+json"',
  '<script defer src="/vendor/react.production.min.js"></script>',
  '<script defer src="/vendor/lenis.min.js"></script>',
  '<script defer src="/support.js"></script>'
];
const missing = required.filter((needle) => !html.includes(needle));
if (prerendered && !html.includes('id="dc-prerender"')) missing.push("prerendered fallback");

if (oversized.length || missing.length) {
  if (oversized.length) console.error("Assets above Cloudflare Pages' 25 MiB limit:", oversized);
  if (missing.length) console.error("Missing production markers:", missing);
  process.exitCode = 1;
} else {
  const totalBytes = (await Promise.all(files.map(async (file) => (await stat(file)).size))).reduce((sum, size) => sum + size, 0);
  console.log(`OK: ${files.length} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB, ${prerendered ? "prerendered" : "runtime-only"}, ${siteUrl}`);
}
