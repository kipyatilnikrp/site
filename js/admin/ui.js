/* Сообщения, блокировка кнопок и подготовка картинок */
import { $, el } from "../common.js";
import { fixHref, safeHref } from "../design-rules.js";
import { explain } from "./github.js";

let busy = false;

export const say = (text) => {
  $("msg").textContent = text;
};

function lock(on) {
  busy = on;
  // кнопки, которые были выключены и без нас, такими и оставляем
  document.querySelectorAll(on ? "button:enabled" : "button[data-locked]").forEach((button) => {
    button.disabled = on;
    button.toggleAttribute("data-locked", on);
  });
}

/** Выполняет действие, пока кнопки заблокированы, и сообщает результат. */
export async function run(startText, action, doneText) {
  if (busy) return;
  lock(true);
  say(startText);
  try {
    await action();
    say(doneText);
  } catch (e) {
    say(explain(e));
  } finally {
    lock(false);
    dispatchEvent(new Event("kipunlock")); // кнопки снова включены: панель публикации проверит свои
  }
}

/** Поле с адресом: дописывает забытый https:// и предупреждает, если ссылка не сработает. */
export function linkField(title, value, onValue) {
  const note = el("small", { className: "warn" });
  const input = el("input", { value, placeholder: "https://… или build.html" });
  const check = () => {
    note.textContent = input.value.trim() && !safeHref(fixHref(input.value)) ? "Такая ссылка работать не будет" : "";
  };
  input.oninput = () => {
    check();
    onValue(fixHref(input.value));
  };
  input.onchange = () => (input.value = fixHref(input.value));
  check();
  return el("div", {}, el("label", {}, el("small", {}, title), input), note);
}

/** Дата в виде, который понимает поле datetime-local (местное время). */
export const toLocalInput = (date) => new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const MAX_VIDEO = 25e6; // больше GitHub через админку принимает ненадёжно
const VIDEO_TYPES = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
const fail = (userMessage) => {
  throw Object.assign(new Error("video"), { userMessage });
};

/** Есть ли в файле картинка, которую покажет браузер: у некоторых видео с телефона слышен только звук. */
function canPlay(file) {
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  return new Promise((resolve) => {
    video.onloadedmetadata = () => resolve(video.videoWidth > 0);
    video.onerror = () => resolve(false);
    setTimeout(() => resolve(false), 15000);
    video.preload = "metadata";
    video.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

/** Проверяет видео и возвращает { base64, extension }. */
export async function prepareVideo(file) {
  const extension = VIDEO_TYPES[file.type];
  if (!extension) fail("Нужно видео в формате MP4, WebM или MOV.");
  if (file.size > MAX_VIDEO) {
    fail(`Видео весит ${Math.ceil(file.size / 1e6)} МБ, можно до 25. Сожмите его или вставьте ссылку в текст.`);
  }
  if (!(await canPlay(file)))
    fail("Браузер не показывает это видео. Сохраните его как MP4 (H.264) и попробуйте снова.");
  return { base64: await readBase64(file), extension };
}

/** Уменьшает картинку до 1600 px и возвращает base64. background закрашивает прозрачность. */
export async function prepareImage(file, type, background) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Object.assign(new Error("image"), { userMessage: "Эту картинку открыть не получилось." });
  });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL(type, 0.85).split(",")[1];
}
