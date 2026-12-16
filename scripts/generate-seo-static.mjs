import { readFile, writeFile } from "node:fs/promises";

const { siteUrl: rawSiteUrl } = JSON.parse(await readFile(new URL("../seo-site.json", import.meta.url), "utf8"));
const siteUrl = rawSiteUrl.replace(/\/$/, "");
// Keep this list aligned with PageMeta's indexable routes. Dynamic Quran reader
// URLs and app surfaces are intentionally excluded because they are marked noindex.
const sitemapPaths = ["/", "/quran", "/learn", "/support"];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  sitemapPaths.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`).join("\n") +
  `\n</urlset>\n`;
const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /auth\nDisallow: /dashboard\nDisallow: /onboarding\nDisallow: /profile\nSitemap: ${siteUrl}/sitemap.xml\n`;

await Promise.all([
  writeFile(new URL("../public/robots.txt", import.meta.url), robots),
  writeFile(new URL("../public/sitemap.xml", import.meta.url), sitemap),
]);
