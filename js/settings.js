/* Настройки из админ-панели (site.json): оформление, снег, картинки, тексты */
import { $, cleanText, loadJson, pageName, storage } from "./common.js";
import { applyDesign } from "./design.js";
import { clamp, isImage } from "./design-rules.js";
import { setBubbles, setSnowAmount, setWinter } from "./effects.js";
import { applyEvents } from "./event.js";

const CACHE_KEY = "kip-site";
const DEFAULT_SNOW = 90;

/* --- Картинки --- */
const originalImages = new Map();

function setImage(selector, path, urls) {
  const image = document.querySelector(selector);
  if (!image) return;
  if (!originalImages.has(image)) originalImages.set(image, image.getAttribute("src"));
  const src = isImage(path) ? (urls[path] ?? path) : originalImages.get(image);
  if (image.getAttribute("src") !== src) image.src = src;
}

/* --- Зима --- */
let winterOff = false;

function applyWinter(allowed) {
  if (allowed === !winterOff) return;
  winterOff = !allowed;
  setWinter(allowed, { remember: false });
  if ($("mode")) $("mode").hidden = winterOff;
}

/* --- Тексты: словарь {исходный: новый}, действует и на то, что появится позже --- */
let texts = {};
let watching = false;
const written = new WeakMap(); // узел -> { original, data }: что было и что мы записали

function replaceIn(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = root.nodeType === Node.TEXT_NODE ? root : walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest("script, style, .item")) continue;
    const before = written.get(node);
    const original = before?.data === node.data ? before.original : node.data;
    const key = cleanText(original);
    const updated = Object.hasOwn(texts, key)
      ? original.replace(/\S[^]*\S|\S/, () => texts[key]) // пробелы по краям оставляем
      : original;
    if (updated === node.data) continue;
    written.set(node, { original, data: updated });
    node.data = updated;
  }
}

function applyTexts(map) {
  texts = map ?? {};
  if (!watching && !Object.keys(texts).length) return;
  replaceIn(document.body);
  if (watching) return;
  watching = true;
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "characterData") replaceIn(change.target);
      else change.addedNodes.forEach(replaceIn);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

function applySettings(settings, { urls = {}, previewing = false } = {}) {
  applyWinter(settings.winter !== false);
  setSnowAmount(clamp(settings.snow, 0, 250) ?? DEFAULT_SNOW);
  setBubbles(settings.bubbles !== false);
  document.documentElement.classList.toggle("noglow", settings.glow === false);
  document.documentElement.classList.toggle("noaurora", settings.aurora === false);
  setImage("img.logo", settings.logo, urls);
  setImage("img.frost", settings.logoWinter || settings.logo, urls);
  setImage("img.island.cold", settings.hero, urls);
  setImage("img.island.warm", settings.heroStd, urls);
  applyDesign(settings, { urls, previewing });
  applyEvents(settings.events, urls);
  applyTexts(settings.texts?.[pageName()]);
}

function cachedSettings() {
  try {
    return JSON.parse(storage.get(CACHE_KEY));
  } catch {
    return null;
  }
}

export async function startSettings() {
  if (parent !== window && location.search === "?preview") {
    const { startPreview } = await import("./preview.js");
    return startPreview(applySettings);
  }
  // сначала настройки с прошлого раза, чтобы страница не мигала исходными цветами
  const cached = cachedSettings();
  if (cached) applySettings(cached);
  const fresh = await loadJson("site.json", null);
  if (!fresh || JSON.stringify(fresh) === JSON.stringify(cached)) return;
  storage.set(CACHE_KEY, JSON.stringify(fresh));
  applySettings(fresh);
}
