import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import { chromium } from "playwright";
import { build } from "./build.mjs";

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml; charset=utf-8"
};

const { outputDir } = await build({ includePrerender: false });
const server = createServer((request, response) => {
  const pathname = new URL(request.url, "http://127.0.0.1").pathname;
  const relative = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  const file = resolve(outputDir, relative);
  if (!file.startsWith(`${outputDir}\\`) && file !== outputDir) {
    response.writeHead(403).end();
    return;
  }
  const stream = createReadStream(file);
  stream.on("error", () => response.writeHead(404).end("Not found"));
  response.setHeader("Content-Type", mimeTypes[extname(file)] || "application/octet-stream");
  stream.pipe(response);
});

await new Promise((resolveReady) => server.listen(0, "127.0.0.1", resolveReady));
const address = server.address();
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#dc-root > .sc-host", { timeout: 30_000 });
  await page.evaluate(async () => {
    const step = Math.max(500, window.innerHeight * 0.8);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolveStep) => setTimeout(resolveStep, 35));
    }
    window.scrollTo(0, 0);
    await new Promise((resolveStep) => setTimeout(resolveStep, 250));
  });

  const snapshot = await page.locator("#dc-root").evaluate((root) => {
    const clone = root.cloneNode(true);
    clone.id = "dc-prerender";
    // Time-limited content (e.g. the launch discount sticker) is rendered at runtime only,
    // so the static fallback never advertises an expired offer.
    clone.querySelectorAll("[data-prerender-omit]").forEach((element) => element.remove());
    clone.querySelectorAll("[data-reveal]").forEach((element) => {
      element.dataset.shown = "1";
      element.style.opacity = "1";
      element.style.transform = element.dataset.baseTf || "none";
      element.style.transitionDelay = "0ms";
    });
    clone.querySelectorAll("form").forEach((form) => {
      form.setAttribute("aria-disabled", "true");
      form.querySelectorAll("input,button").forEach((control) => control.setAttribute("disabled", ""));
    });
    clone.querySelectorAll("video").forEach((video) => {
      video.preload = "none";
      video.removeAttribute("autoplay");
      delete video.dataset.viewportVideo;
      if (video.hasAttribute("src")) {
        video.dataset.src = video.getAttribute("src");
        video.removeAttribute("src");
      }
    });
    clone.querySelectorAll('img[loading="lazy"]').forEach((image) => {
      if (image.hasAttribute("src")) {
        image.dataset.src = image.getAttribute("src");
        image.removeAttribute("src");
      }
    });
    return clone.outerHTML;
  });

  const prerenderDir = resolve(outputDir, "..", "prerender");
  await mkdir(prerenderDir, { recursive: true });
  const normalizedSnapshot = snapshot.replace(/[\t ]+$/gm, "");
  await writeFile(resolve(prerenderDir, "home.html"), `${normalizedSnapshot}\n`);
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}

const result = await build({ includePrerender: true });
console.log(`Prerendered ${result.outputDir}/index.html`);
