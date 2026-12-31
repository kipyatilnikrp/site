/* Черновик настроек сайта (site.json): правки, отмена шагов, публикация */
import { isImage } from "../design-rules.js";
import { readJson, updateJson, writeFile } from "./github.js";
import { prepareImage, prepareVideo } from "./ui.js";

const FILE = "site.json";
const MERGE_TIME = 800; // правки одного поля чаще этого считаем одним шагом
const MAX_STEPS = 100;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const listeners = [];
const images = new Map(); // путь -> { base64, url }: выбраны, но ещё не опубликованы
let saved = {};
let draft = {};
let undoSteps = [];
let redoSteps = [];
let last = { key: null, time: 0 };

export const getDraft = () => draft;
export const isDirty = () => !same(saved, draft);
export const canUndo = () => undoSteps.length > 0;
export const canRedo = () => redoSteps.length > 0;
export const imageUrls = () => Object.fromEntries([...images].map(([path, { url }]) => [path, url]));

/** listener(redraw): redraw = true, если поля в админке надо нарисовать заново. */
export const onDraft = (listener) => listeners.push(listener);
const notify = (redraw) => listeners.forEach((listener) => listener(redraw));

export async function loadDraft() {
  const { data } = await readJson(FILE, {});
  saved = data;
  draft = structuredClone(data);
  undoSteps = [];
  redoSteps = [];
  notify(true);
}

/** Меняет черновик. key одинаковый у правок одного поля, чтобы отмена не шла по одной букве. */
export function change(edit, { key = null, redraw = false } = {}) {
  const before = structuredClone(draft);
  edit(draft);
  if (same(before, draft)) return;
  const now = Date.now();
  if (!key || key !== last.key || now - last.time > MERGE_TIME) undoSteps.push(before);
  if (undoSteps.length > MAX_STEPS) undoSteps.shift();
  redoSteps = [];
  last = { key, time: now };
  notify(redraw);
}

function step(from, to) {
  if (!from.length) return;
  to.push(draft);
  draft = from.pop();
  last.key = null;
  notify(true);
}
export const undo = () => step(undoSteps, redoSteps);
export const redo = () => step(redoSteps, undoSteps);

/** Заменяет черновик целиком: копия из файла, старая версия, сброс. */
export function replaceDraft(settings) {
  change(
    (data) => {
      Object.keys(data).forEach((key) => delete data[key]);
      Object.assign(data, structuredClone(settings));
    },
    { redraw: true },
  );
}
export const discard = () => replaceDraft(saved);

/** Запоминает картинку до публикации и возвращает её будущий путь. */
export async function addImage(file, name, { photo = false } = {}) {
  // фотографии в JPEG в несколько раз легче, а логотипам нужна прозрачность из PNG
  const path = `custom/${name}-${Date.now()}.${photo ? "jpg" : "png"}`;
  const base64 = await (photo ? prepareImage(file, "image/jpeg", "#12233f") : prepareImage(file, "image/png"));
  images.set(path, { base64, url: URL.createObjectURL(file) });
  return path;
}

export async function addVideo(file, name) {
  const { base64, extension } = await prepareVideo(file);
  const path = `custom/${name}-${Date.now()}.${extension}`;
  images.set(path, { base64, url: URL.createObjectURL(file) });
  return path;
}

function usedImages(value) {
  if (typeof value === "string") return isImage(value) ? [value] : [];
  return value && typeof value === "object" ? Object.values(value).flatMap(usedImages) : [];
}

/** Записывает только разделы, которые здесь меняли, чтобы не затереть чужие правки в остальных. */
export async function publish() {
  const target = structuredClone(draft);
  for (const path of new Set(usedImages(target))) {
    const image = images.get(path);
    if (!image || image.uploaded) continue;
    await writeFile(path, image.base64, "новая картинка");
    image.uploaded = true; // адрес оставляем: на сайте файл появится не сразу
  }
  const result = await updateJson(
    FILE,
    {},
    (fresh) => {
      for (const key of new Set([...Object.keys(saved), ...Object.keys(target)])) {
        if (same(saved[key], target[key])) continue;
        if (key in target) fresh[key] = target[key];
        else delete fresh[key];
      }
      return fresh;
    },
    "настройки сайта",
  );
  saved = structuredClone(result);
  draft = structuredClone(result);
  undoSteps = [];
  redoSteps = [];
  notify(true);
  return result;
}
