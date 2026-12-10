import { unified } from "@astrojs/markdown-remark";
import { defineConfig } from "astro/config";
import { BASE_PATH, SITE_ORIGIN } from "./site.config.mjs";
import { remarkVideo } from "./src/lib/remark-video.mjs";

export default defineConfig({
  site: SITE_ORIGIN,
  base: BASE_PATH,
  output: "static",
  trailingSlash: "always",
  markdown: {
    processor: unified({ smartypants: false, remarkPlugins: [remarkVideo] }),
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
    },
  },
});
