/* Вход, вкладки и панель публикации */
import { $, loadJson, storage } from "../common.js";
import { initBackup, loadHistory } from "./backup.js";
import { initColors } from "./colors.js";
import { canRedo, canUndo, discard, isDirty, loadDraft, onDraft, publish, redo, undo } from "./draft.js";
import { initEvent } from "./event.js";
import { checkAccess, explain, setToken } from "./github.js";
import { initLayout } from "./layout.js";
import { initLinks, loadLinks } from "./links.js";
import { initLook } from "./look.js";
import { initPack } from "./pack.js";
import { initPosts, loadPosts } from "./posts.js";
import { initPreview, openPage } from "./preview.js";
import { initTexts, loadTexts } from "./texts.js";
import { run, say } from "./ui.js";

const TOKEN_KEY = "kip-token";
const CHECK_EVERY = 10_000;
const CHECK_TIMES = 36; // шесть минут
const DESIGN_TABS = ["t-color", "t-layout", "t-links", "t-look", "t-text", "t-event", "t-banner", "t-backup"];
const PAGE_TABS = ["t-color", "t-layout", "t-text", "t-event"];
const tabs = document.querySelectorAll(".tab");
const tabButtons = document.querySelectorAll("nav button");
let currentTab = "t-news";

function openTab(id) {
  currentTab = id;
  tabs.forEach((tab) => (tab.hidden = tab.id !== id));
  tabButtons.forEach((button) => button.classList.toggle("on", button.dataset.tab === id));
  document.body.classList.toggle("design", DESIGN_TABS.includes(id));
  $("pagebox").hidden = !PAGE_TABS.includes(id);
  if (id === "t-text") loadTexts();
  if (id === "t-links") loadLinks();
  if (id === "t-backup") loadHistory();
}

async function enter(token) {
  setToken(token);
  say("Проверяю ключ…");
  try {
    await checkAccess();
    await Promise.all([loadPosts(), loadDraft()]);
  } catch (e) {
    return say(explain(e));
  }
  storage.set(TOKEN_KEY, token);
  $("login").hidden = true;
  $("panel").hidden = false;
  openTab("t-news");
  openPage();
  say("");
}

/* --- Панель публикации --- */
function updateBar() {
  const dirty = isDirty();
  $("status").textContent = dirty ? "Есть неопубликованные изменения" : "Всё опубликовано";
  $("bar").classList.toggle("dirty", dirty);
  $("undo").disabled = !canUndo();
  $("redo").disabled = !canRedo();
  $("discard").disabled = $("publish").disabled = !dirty;
}

let waitNumber = 0;
/** Ждёт, пока GitHub пересоберёт сайт, и сообщает об этом. */
async function waitForSite(settings) {
  const number = ++waitNumber;
  const wanted = JSON.stringify(settings);
  for (let i = 0; i < CHECK_TIMES; i++) {
    await new Promise((resolve) => setTimeout(resolve, CHECK_EVERY));
    if (number !== waitNumber) return;
    if (JSON.stringify(await loadJson("site.json", null)) === wanted)
      return say("✓ Сайт обновился, изменения видят все.");
  }
  say("Сайт ещё не обновился. Проверьте позже или посмотрите раздел Actions на GitHub.");
}

async function save() {
  let result = null;
  await run(
    "Публикую…",
    async () => (result = await publish()),
    "Сохранено. Жду, пока сайт обновится, обычно 1–2 минуты…",
  );
  if (result) waitForSite(result);
}

function initBar() {
  $("undo").onclick = undo;
  $("redo").onclick = redo;
  $("discard").onclick = discard;
  $("publish").onclick = save;
  onDraft(updateBar);
  addEventListener("kipunlock", updateBar);
  addEventListener("beforeunload", (e) => isDirty() && e.preventDefault());
  addEventListener("keydown", (e) => {
    // в полях ввода Ctrl+Z отменяет набранный текст, туда не вмешиваемся
    if (!(e.ctrlKey || e.metaKey) || e.target.matches("textarea, input:not([type=color], [type=range])")) return;
    if (e.code === "KeyZ") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    }
  });
}

tabButtons.forEach((button) => (button.onclick = () => openTab(button.dataset.tab)));
$("login").onsubmit = (e) => {
  e.preventDefault();
  enter($("token").value.trim());
};
$("out").onclick = () => {
  storage.remove(TOKEN_KEY);
  location.reload();
};
$("page").addEventListener("change", () => currentTab === "t-text" && loadTexts());

initPosts();
initPack();
initPreview();
initColors();
initLayout();
initLinks();
initLook();
initTexts();
initEvent();
initBackup();
initBar();

const saved = storage.get(TOKEN_KEY);
if (saved) enter(saved);
