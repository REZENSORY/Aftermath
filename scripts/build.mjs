import { access, copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDir = resolve(root, "dist");
const sourceFile = resolve(root, "Aftermath Bunker Trader.dc.html");
const defaultSiteUrl = "https://bunkertrader.dev";

function normalizeSiteUrl(value) {
  const url = new URL(value || defaultSiteUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("SITE_URL must use http:// or https://");
  }
  return url.href.replace(/\/$/, "");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function metadata(siteUrl, fontCss) {
  const title = "AFTERMATH: Bunker Trader — Post-apocalyptic Trading Simulation";
  const description = "Out now on Steam: build a safe trading hub after the apocalypse. Trade, craft, scavenge the surface and recruit survivors in AFTERMATH: Bunker Trader.";
  const steamUrl = "https://store.steampowered.com/app/5056230/AFTERMATH_Bunker_Trader/";
  const image = `${siteUrl}/assets/og.jpg`;
  const gameImage = `${siteUrl}/assets/keyart-hero.jpg`;
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: "AFTERMATH: Bunker Trader",
    description,
    url: siteUrl,
    image: gameImage,
    applicationCategory: "Game",
    gamePlatform: "Windows",
    operatingSystem: "Windows 10",
    genre: ["Simulation", "Indie", "Post-apocalyptic"],
    playMode: "SinglePlayer",
    datePublished: "2026-12-09",
    author: { "@type": "Organization", name: "Daxin" },
    publisher: { "@type": "Organization", name: "Daxin" },
    offers: {
      "@type": "Offer",
      url: steamUrl,
      price: "9.99",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock"
    },
    sameAs: [steamUrl, "https://discord.gg/6zRaCfeuKz"]
  }).replaceAll("<", "\\u003c");

  return `
<title>${title}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="theme-color" content="#0d1015">
<meta name="color-scheme" content="dark">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${siteUrl}/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="image_src" href="${image}">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/keyart-hero.jpg" as="image" type="image/jpeg" fetchpriority="high">
<link rel="preload" href="/fonts/staatliches-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/karla-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/space-mono-400.woff2" as="font" type="font/woff2" crossorigin>
<style>${fontCss}</style>
<meta property="og:type" content="website">
<meta property="og:site_name" content="AFTERMATH: Bunker Trader">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${siteUrl}/">
<meta property="og:image" content="${image}">
<meta property="og:image:secure_url" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="AFTERMATH: Bunker Trader — Post-apocalyptic Trading Simulation">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="AFTERMATH: Bunker Trader — Post-apocalyptic Trading Simulation">
<script type="application/ld+json">${structuredData}</script>
<style>
  x-dc { display: none !important; }
  html.dc-ready #dc-prerender { display: none !important; }
  #dc-prerender, #dc-prerender > .sc-host { min-height: 100%; }
</style>
<script defer src="/vendor/react.production.min.js"></script>
<script defer src="/vendor/react-dom.production.min.js"></script>
<link rel="stylesheet" href="/vendor/lenis.css">
<script defer src="/vendor/lenis.min.js"></script>
<script defer src="/runtime-bridge.v3.js"></script>`;
}

function create404(siteUrl) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#0d1015">
  <title>404 — Bunker entrance not found</title>
  <style>
    *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d1015;color:#e4e7ea;font:16px/1.6 system-ui,sans-serif;padding:24px}main{max-width:680px;border:1px solid #2b333d;background:#12161c;padding:clamp(28px,6vw,64px)}p:first-child{color:#f2c010;font:700 12px/1.3 ui-monospace,monospace;letter-spacing:.18em}h1{font-size:clamp(38px,8vw,72px);line-height:.95;margin:.35em 0}a{display:inline-block;margin-top:16px;background:#f2c010;color:#12151a;padding:13px 18px;text-decoration:none;font-weight:700}
  </style>
</head>
<body><main><p>ERROR 404</p><h1>This tunnel is sealed.</h1><p>The requested bunker entrance does not exist.</p><a href="${siteUrl}/">Return to the main bunker</a></main></body>
</html>`;
}

export async function build({ includePrerender = true } = {}) {
  const siteUrl = normalizeSiteUrl(process.env.SITE_URL);
  const expectedRoot = resolve(root, "dist");
  if (outputDir !== expectedRoot || dirname(outputDir) !== root) {
    throw new Error(`Refusing to clean unexpected output path: ${outputDir}`);
  }

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(resolve(outputDir, "vendor"), { recursive: true });

  let html = await readFile(sourceFile, "utf8");
  const fontCss = await readFile(resolve(root, "fonts.css"), "utf8");
  const referencedMedia = [...new Set(
    [...html.matchAll(/((?:assets|uploads)\/[^"'{} ,]+\.(?:avif|gif|jpe?g|mp4|png|svg|webm|webp))/gi)]
      .map((match) => match[1])
  )];
  const helmet = html.match(/<helmet>([\s\S]*?)<\/helmet>/i)?.[1] || "";
  html = html.replace(/<html(?:\s[^>]*)?>/i, '<html lang="en">');
  html = html.replace('<script src="./support.js"></script>', "");
  html = html.replace("</head>", `${metadata(siteUrl, fontCss)}\n${helmet}\n<script defer src="/support.js"></script>\n</head>`);

  const prerenderFile = resolve(root, "prerender", "home.html");
  if (includePrerender && await exists(prerenderFile)) {
    const prerender = await readFile(prerenderFile, "utf8");
    html = html.replace("<body>", `<body>\n${prerender}`);
  }

  await writeFile(resolve(outputDir, "index.html"), html);
  await writeFile(resolve(outputDir, "404.html"), create404(siteUrl));
  await writeFile(resolve(outputDir, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  await writeFile(resolve(outputDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${siteUrl}/</loc></url></urlset>\n`);
  await writeFile(resolve(outputDir, "site.webmanifest"), `${JSON.stringify({
    name: "AFTERMATH: Bunker Trader",
    short_name: "AFTERMATH",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1015",
    theme_color: "#0d1015",
    icons: [{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml" }]
  }, null, 2)}\n`);

  await copyFile(resolve(root, "support.js"), resolve(outputDir, "support.js"));
  await copyFile(resolve(root, "runtime-bridge.js"), resolve(outputDir, "runtime-bridge.v3.js"));
  await copyFile(resolve(root, "favicon.svg"), resolve(outputDir, "favicon.svg"));
  await copyFile(resolve(root, "_headers"), resolve(outputDir, "_headers"));
  await mkdir(resolve(outputDir, "assets"), { recursive: true });
  await copyFile(resolve(root, "assets", "keyart-hero.jpg"), resolve(outputDir, "assets", "keyart-hero.jpg"));
  await copyFile(resolve(root, "assets", "og.jpg"), resolve(outputDir, "assets", "og.jpg"));
  await copyFile(resolve(root, "assets", "og.png"), resolve(outputDir, "assets", "og.png"));
  await copyFile(resolve(root, "node_modules", "react", "umd", "react.production.min.js"), resolve(outputDir, "vendor", "react.production.min.js"));
  await copyFile(resolve(root, "node_modules", "react-dom", "umd", "react-dom.production.min.js"), resolve(outputDir, "vendor", "react-dom.production.min.js"));
  await copyFile(resolve(root, "node_modules", "lenis", "dist", "lenis.min.js"), resolve(outputDir, "vendor", "lenis.min.js"));
  await copyFile(resolve(root, "node_modules", "lenis", "dist", "lenis.css"), resolve(outputDir, "vendor", "lenis.css"));
  const fonts = [
    ["@fontsource/staatliches/files/staatliches-latin-400-normal.woff2", "staatliches-400.woff2"],
    ["@fontsource/karla/files/karla-latin-400-normal.woff2", "karla-400.woff2"],
    ["@fontsource/karla/files/karla-latin-400-italic.woff2", "karla-400-italic.woff2"],
    ["@fontsource/karla/files/karla-latin-500-normal.woff2", "karla-500.woff2"],
    ["@fontsource/karla/files/karla-latin-700-normal.woff2", "karla-700.woff2"],
    ["@fontsource/space-mono/files/space-mono-latin-400-normal.woff2", "space-mono-400.woff2"],
    ["@fontsource/space-mono/files/space-mono-latin-700-normal.woff2", "space-mono-700.woff2"]
  ];
  await mkdir(resolve(outputDir, "fonts"), { recursive: true });
  for (const [source, destination] of fonts) {
    await copyFile(resolve(root, "node_modules", source), resolve(outputDir, "fonts", destination));
  }
  for (const relativeFile of referencedMedia) {
    const source = resolve(root, relativeFile);
    const destination = resolve(outputDir, relativeFile);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(source, destination);
  }

  return { outputDir, siteUrl, prerendered: includePrerender && await exists(prerenderFile) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await build();
  console.log(`Built ${result.outputDir}${result.prerendered ? " with prerendered fallback" : ""}`);
}
