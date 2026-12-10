import { getCollection, type CollectionEntry } from "astro:content";
import { z } from "astro/zod";
import rawGroups from "../../content/public/groups.json";

export type Article = CollectionEntry<"articles">;

const groupSchema = z.array(z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  lang: z.string().min(1),
  chapters: z.array(z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    articles: z.array(z.string().min(1)).min(1),
  })).min(1),
}));

export interface Chapter {
  id: string;
  title: string;
  articles: Article[];
}

export interface Group {
  id: string;
  title: string;
  lang: string;
  chapters: Chapter[];
}

export async function getLibrary() {
  const articles = await getCollection("articles");
  const byId = new Map<string, Article>();
  const slugs = new Set(["assets", "ide"]);

  for (const article of articles) {
    const { id, slug } = article.data;
    if (byId.has(id)) throw new Error(`Duplicate article id: ${id}.`);
    if (slugs.has(slug)) throw new Error(`Duplicate or reserved article slug: ${slug}.`);
    byId.set(id, article);
    slugs.add(slug);
  }

  const groupIds = new Set<string>();
  const groupByArticle = new Map<string, Group>();
  const groups = groupSchema.parse(rawGroups).map(({ chapters, ...metadata }): Group => {
    if (groupIds.has(metadata.id)) throw new Error(`Duplicate group id: ${metadata.id}.`);
    groupIds.add(metadata.id);

    const group: Group = { ...metadata, chapters: [] };
    const chapterIds = new Set<string>();
    group.chapters = chapters.map((chapter) => {
      if (chapterIds.has(chapter.id)) {
        throw new Error(`Duplicate chapter id in ${group.id}: ${chapter.id}.`);
      }
      chapterIds.add(chapter.id);

      const entries = chapter.articles.map((id) => {
        const article = byId.get(id);
        if (!article) throw new Error(`Group ${group.id} references an unknown article: ${id}.`);
        if (groupByArticle.has(id)) throw new Error(`Article ${id} appears more than once in groups.`);
        groupByArticle.set(id, group);
        return article;
      });

      return { id: chapter.id, title: chapter.title, articles: entries };
    });
    return group;
  });

  const ungrouped = articles.filter((article) => !groupByArticle.has(article.data.id));
  ungrouped.sort((left, right) => left.data.title.localeCompare(right.data.title));
  return { articles, groups, groupByArticle, ungrouped };
}
