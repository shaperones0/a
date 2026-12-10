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
  minimap: "Article minimap",
  close: "Close",
  darkMode: "Dark mode",
  copyCode: "Copy code",
  codeCopied: "Code copied.",
  copyError: "Couldn't copy. Select the code to copy it manually.",
  previous: "Previous article",
  next: "Next article",
  neighbors: "More in this group",
  video: "Lecture video",
  loadVideo: "Load video",
  videoError: "YouTube couldn't play this video in the embed.",
  videoSyncError: "Timestamp sync is unavailable. The timestamp links still open on YouTube.",
  reloadVideo: "Reload player",
  watchOnYouTube: "Watch on YouTube",
  hideVideo: "Hide video",
  showVideo: "Show video",
};

const russian: typeof english = {
  skip: "Перейти к содержанию",
  articles: "Статьи",
  navigation: "В разделе",
  contents: "На этой странице",
  minimap: "Мини-карта статьи",
  close: "Закрыть",
  darkMode: "Тёмная тема",
  copyCode: "Скопировать код",
  codeCopied: "Код скопирован.",
  copyError: "Не удалось скопировать код. Его можно выделить и скопировать вручную.",
  previous: "Предыдущая статья",
  next: "Следующая статья",
  neighbors: "Другие статьи раздела",
  video: "Видео лекции",
  loadVideo: "Загрузить видео",
  videoError: "YouTube не смог воспроизвести это видео на странице.",
  videoSyncError: "Синхронизация недоступна. Ссылки с отметками времени по-прежнему открываются на YouTube.",
  reloadVideo: "Перезагрузить плеер",
  watchOnYouTube: "Смотреть на YouTube",
  hideVideo: "Свернуть видео",
  showVideo: "Показать видео",
};

export function labelsFor(language: string) {
  return new Intl.Locale(language).language === "ru" ? russian : english;
}
