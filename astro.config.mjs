import { unified } from "@astrojs/markdown-remark";
import { defineConfig } from "astro/config";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import wikiAliases from "./content/public/wiki-aliases.json" with { type: "json" };
import { BASE_PATH, SITE_ORIGIN } from "./site.config.mjs";
import { rehypeScrollTables } from "./src/lib/rehype-scroll-tables.mjs";
import { remarkLectureContent } from "./src/lib/remark-lecture-content.mjs";
import { remarkVideo } from "./src/lib/remark-video.mjs";

export default defineConfig({
  site: SITE_ORIGIN,
  base: BASE_PATH,
  output: "static",
  trailingSlash: "always",
  markdown: {
    processor: unified({
      smartypants: false,
      remarkPlugins: [remarkMath, [remarkLectureContent, { aliases: wikiAliases, base: BASE_PATH }], remarkVideo],
      rehypePlugins: [[rehypeKatex, { output: "mathml" }], rehypeScrollTables],
    }),
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
    },
  },
});
