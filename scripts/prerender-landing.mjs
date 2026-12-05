import { createElement } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server.js";
import { readFile, writeFile } from "node:fs/promises";
import { PassThrough } from "node:stream";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const httpServer = createHttpServer();
const vite = await createServer({
  configFile: false,
  plugins: [react({ fastRefresh: false })],
  appType: "custom",
  optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: { server: httpServer }, hmr: { server: httpServer }, watch: { ignored: ["**/*"] } },
});

try {
  await vite.watcher.close();
  const { default: LandingPage } = await vite.ssrLoadModule("/src/pages/LandingPage.tsx");
  const { LanguageProvider } = await vite.ssrLoadModule("/src/i18n/LanguageContext.tsx");
  const tree = createElement(LanguageProvider, null,
    createElement(StaticRouter, { location: "/" }, createElement(LandingPage)),
  );
  const markup = await new Promise((resolve, reject) => {
    const output = new PassThrough();
    const chunks = [];
    output.on("data", (chunk) => chunks.push(chunk));
    output.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    output.on("error", reject);
    let stream;
    stream = renderToPipeableStream(tree, {
      onAllReady: () => stream.pipe(output),
      onShellError: reject,
      onError: (error) => console.error("Landing prerender error:", error),
    });
  });
  const htmlPath = new URL("../dist/index.html", import.meta.url);
  const html = await readFile(htmlPath, "utf8");
  if (html.includes('data-prerendered="landing"')) process.exit(0);
  const safeMarkup = markup.replaceAll("\0", " ");
  const prerendered = html.replace(
    '<div id="root"></div>',
    `<div id="root" data-prerendered="landing">${safeMarkup}</div>`,
  );
  if (prerendered === html) throw new Error("Could not find the Vite root element to prerender.");
  await writeFile(htmlPath, prerendered);
} finally {
  await vite.close();
}
