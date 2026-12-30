/* Вкладка «Тексты»: замены вида {исходный текст: новый} для каждой страницы */
import { $, cleanText, el, loadJson } from "../common.js";
import { change, getDraft, onDraft } from "./draft.js";
import { currentPage } from "./preview.js";

let loadNumber = 0; // чтобы медленный ответ для прошлой страницы не затёр новую

/** Тексты, которых нет в HTML: их страница подставляет из данных. */
async function textsFromData(page) {
  if (page === "build") {
    const mods = Object.values(await loadJson("mods.json", {}));
    return [...mods.map((m) => m.section), ...mods.flatMap((m) => [m.name, m.description])];
  }
  if (page === "respack") {
    const sections = await loadJson("items.json", []);
    return sections.flatMap((s) => [s.title, ...s.groups.map((g) => g.title)]);
  }
  return [];
}

async function textsFromHtml(page) {
  const response = await fetch(`${page}.html`, { cache: "no-store" });
  if (!response.ok) throw new Error(`${page}.html: ${response.status}`);
  const doc = new DOMParser().parseFromString(await response.text(), "text/html");
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) {
    const { data, parentElement } = walker.currentNode;
    // надписи кнопок и IP меняются на вкладке «Расположение»
    if (!parentElement.closest("script, style, svg, [data-label], [data-sync=ip]")) texts.push(data);
  }
  return texts;
}

function setText(page, original, value) {
  change(
    (draft) => {
      const texts = ((draft.texts ??= {})[page] ??= {});
      if (value && value !== original) texts[original] = value;
      else delete texts[original];
    },
    { key: `text-${page}-${original}` },
  );
}

function textField(page, original) {
  const value = getDraft().texts?.[page]?.[original] ?? original;
  const area = el("textarea", { value, rows: Math.min(4, 1 + Math.floor(original.length / 45)) });
  area.dataset.original = original;
  area.oninput = () => setText(page, original, area.value.trim());
  return area;
}

function filter() {
  const query = $("textsearch").value.trim().toLowerCase();
  for (const area of $("texts").querySelectorAll("textarea")) {
    area.hidden = !`${area.dataset.original}\n${area.value}`.toLowerCase().includes(query);
  }
}

export async function loadTexts() {
  const page = currentPage();
  const number = ++loadNumber;
  $("texts").textContent = "Загружаю…";
  try {
    const all = (await Promise.all([textsFromHtml(page), textsFromData(page)])).flat();
    if (number !== loadNumber) return;
    const texts = new Set(all.map((text) => cleanText(text ?? "")).filter((text) => /[a-zа-яё]/i.test(text)));
    $("texts").replaceChildren(...[...texts].map((text) => textField(page, text)));
    filter();
  } catch {
    if (number === loadNumber) $("texts").textContent = "Не получилось загрузить тексты.";
  }
}

/** Обновляет поля после отмены шага или загрузки другой версии. */
function refresh() {
  const map = getDraft().texts?.[currentPage()] ?? {};
  for (const area of $("texts").querySelectorAll("textarea")) {
    area.value = map[area.dataset.original] ?? area.dataset.original;
  }
}

export function initTexts() {
  $("textsearch").oninput = filter;
  onDraft((redraw) => redraw && refresh());
}
