# AFTERMATH: Bunker Trader website

Production-ready static build for Cloudflare Pages. The original Claude Design export remains in `Aftermath Bunker Trader.dc.html`; the deployable output is generated in `dist/`.

## Local setup

```powershell
npm ci
npm run build
npm run dev
```

Wrangler prints the local preview URL. The build is also validated with:

```powershell
npm run check
```

## Prerendering

The checked-in `prerender/home.html` is a complete static fallback for search engines, no-JavaScript visitors and runtime failures. Regenerate it after changing the page content:

```powershell
npm run prerender:install
npm run prerender
```

## Cloudflare Pages

The repository already contains `wrangler.jsonc` and uses these settings:

- Project name: `aftermath-bunker-trader`
- Build command: `npm run build`
- Build output directory: `dist`
- Production branch: `main`

For a direct CLI deployment:

```powershell
npm run deploy
```

The canonical production URL is `https://bunkertrader.dev`. To build for a temporary alternative host, override it with the `SITE_URL` environment variable.

Release notifications are routed through Steam. The non-functional email field from the Claude prototype was intentionally replaced so the production site never pretends to collect an address.
