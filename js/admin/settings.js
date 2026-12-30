/* Вкладки «Оформление» и «Тексты»: обе хранят данные в site.json */
import { $, cleanText, el, loadJson } from "../common.js";
import { readJson, updateJson, writeFile } from "./github.js";
import { prepareImage, run } from "./ui.js";

const FILE = "site.json";
const IMAGES = ["hero", "logo", "logoWinter"];
const SAVED = "Сохранено. На сайте появится через 1–2 минуты.";

const save = (change) => run("Сохраняю…", () => change(), SAVED);
const updateSettings = (patch) => updateJson(FILE, {}, (settings) => (patch(settings), settings), "настройки сайта");

/* --- Оформление --- */
export async function loadLook() {
  const { data } = await readJson(FILE, {});
  $("winter").checked = data.winter !== false;
  $("glow").checked = data.glow !== false;
}

async function saveLook() {
  const paths = {};
  for (const key of IMAGES) {
    const [file] = $(`f-${key}`).files;
    if (!file) continue;
    paths[key] = `custom/${key}-${Date.now()}.png`;
    await writeFile(paths[key], await prepareImage(file, "image/png"), "новая картинка");
  }
  const look = { winter: $("winter").checked, glow: $("glow").checked, ...paths };
  await updateSettings((settings) => Object.assign(settings, look));
  for (const key of IMAGES) $(`f-${key}`).value = "";
}

const resetImages = () => updateSettings((settings) => IMAGES.forEach((key) => delete settings[key]));

/* --- Тексты --- */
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
  const doc = new DOMParser().parseFromString(await response.text(), "text/html");
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement.closest("script, style, svg")) texts.push(walker.currentNode.data);
  }
  return texts;
}

function textField(original, value) {
  const field = el("textarea", { value, rows: Math.min(4, 1 + Math.floor(original.length / 60)) });
  field.dataset.original = original;
  return field;
}

export async function loadTexts() {
  const page = $("page").value;
  const number = ++loadNumber;
  $("texts").textContent = "Загружаю…";
  $("savetext").disabled = true;
  try {
    const [fromHtml, fromData, { data }] = await Promise.all([
      textsFromHtml(page),
      textsFromData(page),
      readJson(FILE, {}),
    ]);
    if (number !== loadNumber) return;
    const changed = data.texts?.[page] ?? {};
    const texts = new Set([...fromHtml, ...fromData].map(cleanText).filter((t) => /[a-zа-яё]/i.test(t)));
    $("texts").replaceChildren(...[...texts].map((t) => textField(t, changed[t] ?? t)));
    $("savetext").disabled = false;
  } catch {
    if (number === loadNumber) $("texts").textContent = "Не получилось загрузить тексты.";
  }
}

async function saveTexts() {
  const changed = {};
  for (const field of $("texts").querySelectorAll("textarea")) {
    const value = field.value.trim();
    if (value && value !== field.dataset.original) changed[field.dataset.original] = value;
  }
  const page = $("page").value;
  await updateSettings((settings) => {
    settings.texts = { ...settings.texts, [page]: changed };
  });
}

export function initSettings() {
  $("savelook").onclick = () => save(saveLook);
  $("reset").onclick = () => save(resetImages);
  $("page").onchange = loadTexts;
  $("savetext").onclick = () => save(saveTexts);
}
