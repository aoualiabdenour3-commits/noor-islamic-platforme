import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import siteConfig from "./seo-site.json";

const siteUrl = siteConfig.siteUrl.replace(/\/$/, "");

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: "noor-seo-site-url",
    transformIndexHtml(html: string) {
      return html.replaceAll("__SITE_URL__", siteUrl);
    },
  }],
});
