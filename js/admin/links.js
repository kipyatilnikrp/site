/* Вкладка «Ссылки»: куда ведут кнопки всех страниц, одним списком */
import { $, el } from "../common.js";
import { change, getDraft, onDraft } from "./draft.js";
import { linkField } from "./ui.js";

const PAGES = {
  index: "Главная",
  guide: "Как играть",
  news: "Новости",
  build: "Сборка",
  respack: "Ресурспак",
  event: "Ивент",
};
const originals = {}; // страница -> [{ id, title, href }]
let loading = null;

/** Кнопки со ссылками из HTML страницы. «На главную», ивент и повторы кнопок главной не показываем. */
async function readButtons(page) {
  const response = await fetch(`${page}.html`, { cache: "no-store" });
  if (!response.ok) throw new Error(`${page}.html: ${response.status}`);
  const doc = new DOMParser().parseFromString(await response.text(), "text/html");
  originals[page] = [
    ...doc.querySelectorAll("a.b[data-item][href]:not([data-item=home], [data-item=event], [data-sync])"),
  ].map((node) => ({
    id: node.dataset.item,
    title: node.querySelector("[data-label]").textContent,
    href: node.getAttribute("href"),
  }));
}

function setLink(page, id, value) {
  change(
    (draft) => {
      const items = (((draft.layout ??= {})[page] ??= {}).items ??= {});
      const item = (items[id] ??= {});
      if (value) item.href = value;
      else delete item.href;
      if (!Object.keys(item).length) delete items[id];
    },
    { key: `link-${page}-${id}` },
  );
}

function pageButtons(page) {
  const saved = getDraft().layout?.[page]?.items ?? {};
  const own = originals[page].map(({ id, title, href }) => ({ id, title: saved[id]?.label || title, href }));
  const custom = Object.keys(saved)
    .filter((id) => saved[id].custom)
    .map((id) => ({ id, title: saved[id].label || (saved[id].custom === "image" ? "Картинка" : "Кнопка"), href: "" }));
  return [...own, ...custom].map(({ id, title, href }) =>
    // исходный адрес не сохраняем: поле с ним или пустое возвращает кнопку как было
    linkField(title, saved[id]?.href ?? href, (value) => setLink(page, id, value === href ? "" : value)),
  );
}

function render() {
  if (!Object.keys(PAGES).every((page) => originals[page])) return;
  const cards = Object.entries(PAGES).map(([page, title]) => [title, pageButtons(page)]);
  $("links").replaceChildren(
    ...cards
      .filter(([, fields]) => fields.length)
      .map(([title, fields]) => el("div", { className: "card" }, el("b", {}, title), ...fields)),
  );
}

export async function loadLinks() {
  $("links").textContent = "Загружаю…";
  try {
    await (loading ??= Promise.all(Object.keys(PAGES).map(readButtons)));
    render();
  } catch {
    loading = null;
    $("links").textContent = "Не получилось загрузить список кнопок.";
  }
}

export function initLinks() {
  onDraft((redraw) => redraw && render());
}
