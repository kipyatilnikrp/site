/* Вход и переключение вкладок */
import { $, storage } from "../common.js";
import { checkAccess, explain, setToken } from "./github.js";
import { initPack } from "./pack.js";
import { initPosts, loadPosts } from "./posts.js";
import { initSettings, loadLook, loadTexts } from "./settings.js";
import { say } from "./ui.js";

const TOKEN_KEY = "kip-token";
const tabs = document.querySelectorAll(".tab");
const tabButtons = document.querySelectorAll("nav button");

function openTab(id) {
  tabs.forEach((tab) => (tab.hidden = tab.id !== id));
  tabButtons.forEach((button) => button.classList.toggle("on", button.dataset.tab === id));
  if (id === "t-text") loadTexts();
}

async function enter(token) {
  setToken(token);
  say("Проверяю ключ…");
  try {
    await checkAccess();
    await Promise.all([loadPosts(), loadLook()]);
  } catch (e) {
    return say(explain(e));
  }
  storage.set(TOKEN_KEY, token);
  $("login").hidden = true;
  $("panel").hidden = false;
  openTab("t-news");
  say("");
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
initPosts();
initSettings();
initPack();

const saved = storage.get(TOKEN_KEY);
if (saved) enter(saved);
