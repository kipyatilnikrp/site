import { $, el, lastSeenNews, loadNews, markNewsSeen } from "./common.js";
import { whenShown } from "./tab-page.js";

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const externalLink = (href, text) => el("a", { href, target: "_blank", rel: "noopener" }, text);

/** Обычный текст, в котором адреса становятся ссылками. */
function textWithLinks(text) {
  const parts = text.split(/(https?:\/\/\S+)/); // нечётные части: адреса
  return el("div", { className: "text" }, ...parts.map((part, i) => (i % 2 ? externalLink(part, part) : part)));
}

function renderPost(post, isNew) {
  const article = el("article", { className: isNew ? "new" : "" });
  if (isNew) article.append(el("span", { className: "tag" }, "Новое"));
  for (const src of post.images ?? []) article.append(el("img", { loading: "lazy", alt: "", src }));
  // html приходит только из news.py, там всё лишнее уже вырезано
  if (post.html) article.append(el("div", { innerHTML: post.html }));
  if (post.text) article.append(textWithLinks(post.text));
  if (post.video) article.append(externalLink(post.url, "▶ Смотреть видео в Telegram"));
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
