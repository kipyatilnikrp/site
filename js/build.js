/* Список модов из mods.json (его собирает mods.py) и карточка мода с данными Modrinth */
import { $, el, loadJson } from "./common.js";

const MODRINTH = "https://api.modrinth.com/v2/";
const GAP = 10; // отступ карточки от мода и краёв окна
const pop = $("pop");
const projects = {}; // id мода -> проект на Modrinth
let mods = {};
let current = null; // кнопка мода, чья карточка открыта

/* --- Кнопки скачивания: включаем, только если файл уже выложен --- */
async function enableDownload(link) {
  const { file } = link.dataset;
  const label = link.querySelector(".label");
  const text = label.textContent;
  link.setAttribute("aria-disabled", "true");
  label.textContent = `${text} · скоро`;
  const response = await fetch(file, { method: "HEAD", cache: "no-store" }).catch(() => null);
  if (!response?.ok) return;
  link.href = file;
  link.download = "";
  link.removeAttribute("aria-disabled");
  label.textContent = text;
}

/* --- Карточка мода --- */
function headBackground(project) {
  const [cover] = [...(project?.gallery ?? [])].sort(
    (a, b) => b.featured - a.featured || (a.ordering ?? 0) - (b.ordering ?? 0),
  );
  if (cover) return `url(${JSON.stringify(cover.url)}) center/cover`;
  const color = project?.color != null ? `#${project.color.toString(16).padStart(6, "0")}` : "#2b5c96";
  return `linear-gradient(135deg, ${color}, #12233f)`;
}

/** Справа от мода, если не влезает, то слева, а на телефоне снизу или сверху. */
function placeCard(button) {
  const rect = button.getBoundingClientRect();
  const width = pop.offsetWidth;
  const height = pop.offsetHeight;
  let x = rect.right + GAP;
  let y = Math.min(Math.max(GAP, rect.top - 60), innerHeight - height - GAP);
  if (x + width > innerWidth - GAP) x = rect.left - width - GAP;
  if (x < GAP) {
    x = (innerWidth - width) / 2;
    y = rect.bottom + 8;
    if (y + height > innerHeight - GAP) y = Math.max(GAP, rect.top - height - 8);
  }
  pop.style.left = `${x}px`;
  pop.style.top = `${y}px`;
}

function showCard(button) {
  if (current !== button) current?.classList.remove("on");
  current = button;
  button.classList.add("on");
  const { id } = button.dataset;
  const project = projects[id];
  $("head").style.background = headBackground(project);
  $("icon").src = project?.icon_url || mods[id].icon;
  $("name").textContent = mods[id].name;
  $("ver").textContent = mods[id].version;
  $("desc").textContent = mods[id].description;
  pop.hidden = false;
  placeCard(button);
}

function hideCard() {
  pop.hidden = true;
  current?.classList.remove("on");
  current = null;
}

function openModrinth(id) {
  const { slug } = projects[id] ?? {};
  const url = slug ? `mod/${slug}` : `mods?q=${encodeURIComponent(mods[id].name)}`;
  window.open(`https://modrinth.com/${url}`, "_blank", "noopener");
}

/* --- Список --- */
function renderMod([id, mod]) {
  const button = el("button", { type: "button", className: "mod" }, el("img", { src: mod.icon, alt: "" }), mod.name);
  button.dataset.id = id;
  button.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && showCard(button));
  button.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && hideCard());

  // на телефоне первое нажатие показывает описание, второе открывает Modrinth
  let firstTouch = false;
  button.addEventListener("pointerdown", (e) => {
    firstTouch = e.pointerType === "touch" && current !== button;
  });
  button.addEventListener("click", () => {
    if (firstTouch) showCard(button);
    else openModrinth(id);
    firstTouch = false;
  });
  return el("li", {}, button);
}

function renderSection([title, list]) {
  return el(
    "section",
    {},
    el("h2", {}, `${title} `, el("small", {}, String(list.length))),
    el("ul", {}, ...list.map(renderMod)),
  );
}

function renderMods() {
  const sections = new Map(); // порядок разделов и модов задаёт mods.py
  for (const entry of Object.entries(mods)) {
    const { section } = entry[1];
    if (!sections.has(section)) sections.set(section, []);
    sections.get(section).push(entry);
  }
  $("mods").replaceChildren(...[...sections].map(renderSection));
  $("count").textContent = Object.keys(mods).length;
}

/* --- Картинки и ссылки с Modrinth: ищем каждый мод по хешу файла --- */
async function modrinth(path, options) {
  const response = await fetch(MODRINTH + path, options);
  if (!response.ok) throw new Error(`Modrinth ответил ${response.status}`);
  return response.json();
}

async function loadProjects() {
  const versions = await modrinth("version_files", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hashes: Object.values(mods).map((mod) => mod.sha1), algorithm: "sha1" }),
  });
  const ids = Object.values(versions).map((version) => version.project_id);
  const list = await modrinth(`projects?ids=${encodeURIComponent(JSON.stringify(ids))}`);
  const byId = Object.fromEntries(list.map((project) => [project.id, project]));
  for (const [id, mod] of Object.entries(mods)) projects[id] = byId[versions[mod.sha1]?.project_id];
  if (current) showCard(current);
}

document.querySelectorAll(".get").forEach(enableDownload);
addEventListener("click", (e) => e.target.closest(".mod") || hideCard());
addEventListener("keydown", (e) => e.key === "Escape" && hideCard());
addEventListener("scroll", hideCard, { passive: true });

mods = await loadJson("mods.json", {});
if (Object.keys(mods).length) {
  renderMods();
  loadProjects().catch((e) => console.warn("Modrinth недоступен", e));
} else {
  $("mods").textContent = "Не получилось загрузить список модов. Обновите страницу.";
}
