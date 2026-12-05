import { readFile, writeFile } from "node:fs/promises";

const { siteUrl: rawSiteUrl } = JSON.parse(await readFile(new URL("../seo-site.json", import.meta.url), "utf8"));
const siteUrl = rawSiteUrl.replace(/\/$/, "");
const sitemapPaths = ["/", "/quran", "/learn", "/prayer", "/recitations"];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  sitemapPaths.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`).join("\n") +
  `\n</urlset>\n`;
const robots = `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`;

await Promise.all([
  writeFile(new URL("../public/robots.txt", import.meta.url), robots),
  writeFile(new URL("../public/sitemap.xml", import.meta.url), sitemap),
]);
