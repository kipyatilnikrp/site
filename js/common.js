/* Общие помощники: хранилище, загрузка JSON, новости, создание элементов */

export const $ = (id) => document.getElementById(id);

/** localStorage, который не падает, если браузер его запретил. */
export const storage = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {}
  },
};

/** Загружает JSON; если файла нет или он сломан, возвращает fallback. */
export async function loadJson(file, fallback) {
  try {
    const response = await fetch(file, { cache: "no-store" });
    return response.ok ? await response.json() : fallback;
  } catch {
    return fallback;
  }
}

/** Текст без переносов и отступов HTML: по нему ищем замены из админ-панели. */
export const cleanText = (text) => text.replace(/\s+/g, " ").trim();

/** Имя страницы без .html: index, build, news… */
export const pageName = () => (location.pathname.split("/").pop() || "index").replace(".html", "");

/** el("a", {href, className}, ...дети): короткая запись createElement. */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export const externalLink = (href, text) => el("a", { href, target: "_blank", rel: "noopener" }, text);

/** Обычный текст, в котором адреса становятся ссылками. */
export function textWithLinks(text) {
  const parts = text.split(/(https?:\/\/\S+)/); // нечётные части: адреса
  return el("div", { className: "text" }, ...parts.map((part, i) => (i % 2 ? externalLink(part, part) : part)));
}

/* Новости: news.json из Telegram и posts.json из админ-панели */
const SEEN_KEY = "kip-news-time";

export async function loadNews() {
  const lists = await Promise.all([loadJson("news.json", []), loadJson("posts.json", [])]);
  return lists
    .flat()
    .map((post) => ({ ...post, time: Date.parse(post.date) }))
    .filter((post) => post.time <= Date.now()) // отложенные ещё не показываем
    .sort((a, b) => b.time - a.time);
}

export const lastSeenNews = () => Number(storage.get(SEEN_KEY)) || 0;
export const markNewsSeen = (time) => storage.set(SEEN_KEY, time);
