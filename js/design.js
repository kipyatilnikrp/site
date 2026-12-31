/* Применяет к странице оформление из site.json. Можно вызывать сколько угодно раз:
   каждый вызов начинает с исходного вида страницы. */
import { el, pageName, storage } from "./common.js";
import { clamp, COLORS, isColor, isImage, placement, safeHref, textOn } from "./design-rules.js";

const BANNER_KEY = "kip-banner";
const root = document.documentElement;
const page = pageName();

/* --- Исходный вид страницы --- */
const zones = {}; // id -> узел
const items = {}; // id -> { node, label, text, href }
const defaults = {}; // зона -> id элементов по порядку

for (const node of document.querySelectorAll("[data-zone]")) {
  zones[node.dataset.zone] = node;
  defaults[node.dataset.zone] = [];
}
for (const node of document.querySelectorAll("[data-item]")) {
  const id = node.dataset.item;
  const label = node.matches(".b") ? node.querySelector("[data-label]") : null;
  items[id] = { node, label, text: label?.textContent, href: node.getAttribute("href") };
  defaults[node.parentElement.closest("[data-zone]").dataset.zone].push(id);
}
const syncDefaults = new Map(
  [...document.querySelectorAll("[data-sync]")].map((node) => [node, node.getAttribute("href") ?? node.textContent]),
);

/** Описание страницы для админ-панели. */
export function describePage() {
  const style = getComputedStyle(root);
  return {
    page,
    defaults,
    zones: Object.fromEntries(
      Object.entries(zones).map(([id, node]) => [
        id,
        { title: node.dataset.title, buttons: "buttons" in node.dataset, block: node.dataset.item ?? "" },
      ]),
    ),
    items: Object.fromEntries(
      Object.entries(items).map(([id, { node, label, text, href }]) => [
        id,
        { title: node.dataset.title ?? text, label: label ? text : null, href, button: node.matches(".b") },
      ]),
    ),
    colors: Object.fromEntries(Object.keys(COLORS).map((key) => [key, style.getPropertyValue(`--${key}`).trim()])),
  };
}

/* --- Цвета --- */
function applyColors(colors) {
  for (const key of Object.keys(COLORS)) {
    const value = [colors?.[page]?.[key], colors?.all?.[key]].find(isColor);
    if (value) root.style.setProperty(`--${key}`, value);
    else root.style.removeProperty(`--${key}`);
  }
}

/** Красит кнопку в свой цвет. Без цвета возвращает как было. */
function paint(node, color) {
  if (isColor(color)) {
    if (!node.classList.contains("fill")) {
      node.classList.add("fill");
      node.dataset.painted = "";
    }
    node.style.setProperty("--c", color);
    return;
  }
  node.style.removeProperty("--c");
  if ("painted" in node.dataset) {
    node.classList.remove("fill");
    delete node.dataset.painted;
  }
}

function fixTextColors() {
  for (const node of document.querySelectorAll(".fill")) {
    const rgb = getComputedStyle(node)
      .backgroundColor.match(/[\d.]+/g)
      ?.slice(0, 3)
      .map(Number);
    if (rgb) node.style.setProperty("--ct", textOn(rgb));
  }
}

/* --- Кнопки и картинки --- */
const isExternal = (href) => new URL(href, location.href).origin !== location.origin;

function setLink(node, href) {
  if (href) node.setAttribute("href", href);
  else node.removeAttribute("href");
  if (href && isExternal(href)) Object.assign(node, { target: "_blank", rel: "noopener" });
  else node.removeAttribute("target");
}

const imageSrc = (path, urls) => (isImage(path) ? (urls[path] ?? path) : "");

function createCustom(id, item, urls) {
  const href = safeHref(item.href);
  let node;
  if (item.custom === "image") {
    const image = el("img", { className: "extra", alt: String(item.label ?? ""), src: imageSrc(item.src, urls) });
    image.style.width = `${clamp(item.size, 20, 1200) ?? 200}px`;
    node = href ? el("a", {}, image) : image;
  } else {
    node = el("a", { className: "b" }, el("span", {}, String(item.label ?? "")));
    paint(node, item.color);
  }
  if (node.matches("a")) setLink(node, href);
  node.dataset.item = id;
  node.dataset.custom = "";
  return node;
}

function applyItems(layout, urls) {
  const saved = layout?.items ?? {};
  document.querySelectorAll("[data-custom]").forEach((node) => node.remove());
  const nodes = {};
  for (const [id, { node, label, text, href }] of Object.entries(items)) {
    const item = saved[id] ?? {};
    nodes[id] = node;
    node.hidden = item.hidden === true;
    const wanted = item.label || text;
    if (label && label.textContent !== wanted) label.textContent = wanted;
    if (href !== null) setLink(node, safeHref(item.href) || href);
    if (node.matches(".b")) paint(node, item.color);
  }
  const customIds = Object.keys(saved).filter((id) => saved[id]?.custom && !items[id]);
  for (const id of customIds) {
    nodes[id] = createCustom(id, saved[id], urls);
    nodes[id].hidden = saved[id].hidden === true;
  }
  for (const [zone, ids] of Object.entries(placement(defaults, customIds, layout?.zones))) {
    const parent = zones[zone];
    const wanted = ids.map((id) => nodes[id]).filter((node) => !node.contains(parent));
    // двигаем, только если порядок другой: лишние перестановки сбивают фокус и прокрутку
    const current = [...parent.children].filter((node) => node.matches("[data-item]"));
    if (wanted.some((node, i) => node !== current[i])) parent.append(...wanted);
  }
}

function setVariable(name, value, unit) {
  if (value === null) root.style.removeProperty(name);
  else root.style.setProperty(name, value + unit);
}

function applyPicture(layout) {
  const main = document.querySelector(".stage")?.parentElement;
  if (!main) return;
  if (["left", "top", "bottom"].includes(layout?.pic)) main.dataset.pic = layout.pic;
  else delete main.dataset.pic;
  document.querySelector(".isle").hidden = layout?.pic === "none";
  setVariable("--pic-size", clamp(layout?.picSize, 20, 100), "%");
  setVariable("--logo-size", clamp(layout?.logoSize, 150, 900), "px");
}

/** IP и ссылки «Играть», Discord, Telegram задаются на главной, остальные страницы их повторяют. */
function applySync(home, own) {
  for (const [node, original] of syncDefaults) {
    const { label, href } = home?.items?.[node.dataset.sync] ?? {};
    if (node.dataset.sync === "ip") node.textContent = label || original;
    else setLink(node, safeHref(own?.items?.[node.dataset.item]?.href) || safeHref(href) || original);
  }
}

/* --- Объявление --- */
function applyBanner(banner, previewing) {
  document.querySelector(".banner")?.remove();
  const text = String(banner?.text ?? "").trim();
  if (!banner?.on || !text) return;
  if (banner.until && Date.parse(banner.until) < Date.now()) return;
  if (!previewing && storage.get(BANNER_KEY) === text) return;
  const href = safeHref(banner.href);
  const message = el(href ? "a" : "span", {}, text);
  if (href) setLink(message, href);
  const close = el("button", { type: "button", title: "Закрыть" }, "✕");
  const box = el("div", { className: "banner fill" }, message, close);
  close.onclick = () => {
    storage.set(BANNER_KEY, text);
    box.remove();
  };
  if (isColor(banner.color)) box.style.setProperty("--c", banner.color);
  document.body.prepend(box);
}

/** urls: ещё не опубликованные картинки, путь -> временный адрес (только в предпросмотре). */
export function applyDesign(settings, { urls = {}, previewing = false } = {}) {
  const layout = settings.layout?.[page];
  applyColors(settings.colors);
  setVariable("--radius", clamp(settings.radius, 0, 30), "px");
  applyItems(layout, urls);
  applyPicture(layout);
  applySync(settings.layout?.index, layout);
  applyBanner(settings.banner, previewing);
  fixTextColors();
}
