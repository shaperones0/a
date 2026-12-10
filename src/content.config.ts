import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { youtubeIdPattern } from "./lib/video.mjs";

const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugPattern = /^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd}]*(?:-[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd}]*)*$/u;

const articles = defineCollection({
  loader: glob({ base: "./content/public/articles", pattern: "**/*.md" }),
  schema: z.object({
    id: z.string().regex(identifier),
    slug: z.string().regex(slugPattern).refine(
      (slug) => slug === slug.normalize("NFC").toLowerCase(),
      "Use a lowercase, NFC-normalized slug.",
    ),
    title: z.string().trim().min(1),
    lang: z.string().refine((value) => {
      try {
        return Intl.getCanonicalLocales(value).length === 1;
      } catch {
        return false;
      }
    }, "Use a valid BCP 47 language tag."),
    summary: z.string().trim().min(1).optional(),
    socialImage: z.string().trim().min(1).optional(),
    layout: z.enum(["article", "video"]).default("article"),
    video: z.object({ youtubeId: z.string().regex(youtubeIdPattern) }).optional(),
    visibility: z.literal("public").default("public"),
    unlisted: z.boolean().default(false),
    minimap: z.enum(["auto", "always", "never"]).default("auto"),
  }).refine(
    ({ layout, video }) => (layout === "video") === (video !== undefined),
    { path: ["video"], message: "Use video.youtubeId together with layout: video." },
  ),
});

export const collections = { articles };
