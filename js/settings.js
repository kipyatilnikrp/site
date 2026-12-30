/* Настройки из админ-панели (site.json): зима, картинки, свои тексты */
import { $, cleanText, loadJson } from "./common.js";
import { setWinter } from "./effects.js";

const pageName = () => (location.pathname.split("/").pop() || "index").replace(".html", "");

function setImage(selector, src) {
  const image = document.querySelector(selector);
  if (image && src) image.src = src;
}

/** Меняет тексты по словарю {исходный: новый}, в том числе в том, что появится позже. */
function replaceTexts(texts) {
  const replaced = new WeakMap(); // узел -> что мы в него записали, чтобы не менять повторно
  const replaceIn = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = root.nodeType === Node.TEXT_NODE ? root : walker.nextNode(); node; node = walker.nextNode()) {
      const original = cleanText(node.data);
      if (!Object.hasOwn(texts, original) || replaced.get(node) === node.data) continue;
      if (node.parentElement?.closest("script, style, .item")) continue;
      const updated = node.data.replace(/\S[^]*\S|\S/, () => texts[original]); // пробелы по краям оставляем
      replaced.set(node, updated);
      node.data = updated;
    }
  };
  replaceIn(document.body);
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "characterData") replaceIn(change.target);
      else change.addedNodes.forEach(replaceIn);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

export async function applySettings() {
  const settings = await loadJson("site.json", {});
  if (settings.winter === false) {
    setWinter(false, { remember: false });
    if ($("mode")) $("mode").style.display = "none";
  }
  document.documentElement.classList.toggle("noglow", settings.glow === false);
  setImage("img.logo", settings.logo);
  setImage("img.frost", settings.logoWinter || settings.logo);
  setImage("img.island", settings.hero);
  const texts = settings.texts?.[pageName()];
  if (texts) replaceTexts(texts);
}
