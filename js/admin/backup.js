/* Вкладка «Копии»: прошлые версии настроек, сохранение в файл и сброс */
import { $, el } from "../common.js";
import { getDraft, replaceDraft } from "./draft.js";
import { fileHistory, readJson } from "./github.js";
import { run, say } from "./ui.js";

const FILE = "site.json";
const LOADED = "Версия загружена в черновик. Проверьте её и нажмите «Опубликовать».";

function historyRow({ sha, date, author }) {
  const restore = async () => replaceDraft((await readJson(FILE, {}, sha)).data);
  return el(
    "div",
    { className: "version" },
    el("span", {}, new Date(date).toLocaleString("ru-RU"), el("small", {}, author)),
    el("button", { type: "button", onclick: () => run("Загружаю версию…", restore, LOADED) }, "Вернуть"),
  );
}

export async function loadHistory() {
  $("history").textContent = "Загружаю…";
  try {
    const versions = await fileHistory(FILE);
    $("history").replaceChildren(...versions.map(historyRow));
    if (!versions.length) $("history").textContent = "Пока ни одной версии.";
  } catch {
    $("history").textContent = "Не получилось загрузить список версий.";
  }
}

function download() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(getDraft(), null, 1)], { type: "application/json" }));
  el("a", { href: url, download: `kipyatilnik-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function upload(file) {
  let settings;
  try {
    settings = JSON.parse(await file.text());
  } catch {}
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return say("Это не файл настроек сайта.");
  replaceDraft(settings);
  say(LOADED);
}

export function initBackup() {
  $("download").onclick = download;
  $("upload").onchange = async () => {
    const [file] = $("upload").files;
    if (file) await upload(file);
    $("upload").value = "";
  };
  $("resetall").onclick = () => {
    replaceDraft({});
    say("В черновике исходный вид сайта. Передумали — нажмите ↶.");
  };
}
