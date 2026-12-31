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

/** Затемнение с белой кнопкой пуска; кладётся поверх кадра внутри .clip. */
export function playOverlay(tag) {
  const overlay = el(tag, { className: "clip-play", title: "Смотреть видео" });
  overlay.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM9.500 7.200v9.600l8-4.800z"/></svg>';
  return overlay;
}

/** Видео, которое до пуска выглядит как картинка с кнопкой. */
export function videoPlayer(src) {
  // #t=0.1: иначе телефоны не показывают кадр, пока видео не запустили
  const frame = src.startsWith("blob:") ? src : `${src}#t=0.1`;
  const video = el("video", { src: frame, playsInline: true, preload: "metadata" });
  const overlay = playOverlay("button");
  overlay.type = "button";
  overlay.onclick = () => {
    overlay.hidden = true;
    video.controls = true;
    video.currentTime = 0;
    video.play().catch(() => {}); // не вышло само: управление уже на экране
    video.focus();
  };
  video.onended = () => {
    if (document.fullscreenElement) return;
    video.controls = false;
    overlay.hidden = false;
  };
  return el("div", { className: "clip" }, video, overlay);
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
