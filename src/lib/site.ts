import { BASE_PATH } from "../../site.config.mjs";

export function sitePath(path = "") {
  return `${BASE_PATH}/${path}`;
}

export function articlePath(slug: string) {
  return sitePath(`${encodeURIComponent(slug)}/`);
}

const english = {
  skip: "Skip to content",
  articles: "Articles",
  navigation: "In this group",
  contents: "On this page",
  close: "Close",
  theme: "Color theme",
  system: "System",
  light: "Light",
  dark: "Dark",
  previous: "Previous article",
  next: "Next article",
  neighbors: "More in this group",
};

const russian: typeof english = {
  skip: "Перейти к содержанию",
  articles: "Статьи",
  navigation: "В разделе",
  contents: "На этой странице",
  close: "Закрыть",
  theme: "Цветовая тема",
  system: "Системная",
  light: "Светлая",
  dark: "Тёмная",
  previous: "Предыдущая статья",
  next: "Следующая статья",
  neighbors: "Другие статьи раздела",
};

export function labelsFor(language: string) {
  return new Intl.Locale(language).language === "ru" ? russian : english;
}
