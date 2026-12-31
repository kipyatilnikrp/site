import { $, el, externalLink, lastSeenNews, loadNews, markNewsSeen, textWithLinks } from "./common.js";
import { whenShown } from "./tab-page.js";

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function renderPost(post, isNew) {
  const article = el("article", { className: isNew ? "new" : "" });
  if (isNew) article.append(el("span", { className: "tag" }, "Новое"));
  for (const src of post.images ?? []) article.append(el("img", { loading: "lazy", alt: "", src }));
  // из админ-панели приходит файл, из Telegram только отметка, что видео есть
  const { video } = post;
  if (typeof video === "string") {
    article.append(el("video", { src: video, controls: true, playsInline: true, preload: "metadata" }));
  }
  // html приходит только из news.py, там всё лишнее уже вырезано
  if (post.html) article.append(el("div", { innerHTML: post.html }));
  if (post.text) article.append(textWithLinks(post.text));
  if (video === true) article.append(externalLink(post.url, "▶ Смотреть видео в Telegram"));
  article.append(el("time", { dateTime: post.date }, dateFormat.format(post.time)));
  return article;
}

const posts = await loadNews();
const seen = lastSeenNews();
if (posts.length) {
  $("list").replaceChildren(...posts.map((post) => renderPost(post, post.time > seen)));
  whenShown.then(() => markNewsSeen(posts[0].time));
} else {
  $("list").textContent = "Пока новостей нет.";
}
