/* Фон страницы. Зимой снег поверх всего, иначе пузыри кипящей воды позади.
   На страницах с <body data-calm> пузырей меньше и они бледнее: там много текста. */
import { $, storage } from "./common.js";

const MODE_KEY = "kip-mode"; // "snow" или "std"
const FRAME = 1000 / 60; // скорости ниже заданы на кадр при 60 Гц
const SWITCH_TIME = 900; // как у ::view-transition в css/base.css
const FLAKE_SCALE = 3;
const PUSH_RADIUS = 110; // на каком расстоянии курсор расталкивает пузыри

const canvas = $("fx");
const ctx = canvas.getContext("2d");
const modeButton = $("mode");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const calm = document.body.hasAttribute("data-calm");
const mouse = { x: -999, y: -999 };
let winter = storage.get(MODE_KEY) !== "std";
let snowPart = Number(winter); // 1: только снег, 0: только пузыри, между ними плавная смена

/* --- Где снег не рисуем: карточки, кнопки и текст, чтобы их можно было читать --- */
const BOXES = ".b, .mod, .item, details, .logobox, article, .step, .banner, .extra";
let masks = [];
let masksDirty = true;

function measureMasks() {
  masksDirty = false;
  masks = [];
  const add = (rect, pad) => {
    if (!rect.width || !rect.height) return;
    masks.push({
      x: rect.left + scrollX - pad,
      y: rect.top + scrollY - pad,
      w: rect.width + 2 * pad,
      h: rect.height + 2 * pad,
    });
  };
  // карточки предметов увеличиваются при наведении, им нужен запас
  document.querySelectorAll(BOXES).forEach((box) => add(box.getBoundingClientRect(), box.matches(".item") ? 8 : 0));

  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode()) {
    const node = texts.currentNode;
    if (!node.data.trim() || node.parentElement.closest(`script, style, #pop, ${BOXES}`)) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) add(rect, 4);
  }
}

function layoutChanged() {
  masksDirty = true;
  requestDraw();
}

/* --- Снег --- */
function flakeSprite(rows) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = rows.length;
  const g = sprite.getContext("2d");
  g.fillStyle = "#fff";
  rows.forEach((row, y) => [...row].forEach((cell, x) => cell === "#" && g.fillRect(x, y, 1, 1)));
  return sprite;
}
const SPRITES = [flakeSprite(["#.#", ".#.", "#.#"]), flakeSprite([".#.", "#.#", ".#."]), flakeSprite(["#"])];
const MAX_FLAKES = 250;
let flakeCount = 90;
const flakes = Array.from({ length: MAX_FLAKES }, (_, i) => ({
  x: Math.random(),
  y: Math.random(),
  speed: 0.3 + Math.random() * 0.7,
  phase: Math.random() * 6,
  sprite: SPRITES[i % SPRITES.length],
}));

function drawSnow(time, frames) {
  if (masksDirty) measureMasks();
  const height = canvas.height + 12;
  ctx.globalAlpha = 0.85 * snowPart;
  for (const f of flakes.slice(0, flakeCount)) {
    f.y = (f.y + (f.speed * frames) / height) % 1;
    const x = f.x * canvas.width + Math.sin(time / 1200 + f.phase) * 14;
    // снежинки привязаны к странице, а не к экрану: прокручиваются вместе с ней
    const y = (((f.y * height - scrollY) % height) + height) % height;
    ctx.drawImage(f.sprite, x, y - 12, f.sprite.width * FLAKE_SCALE, f.sprite.height * FLAKE_SCALE);
  }
  for (const m of masks) {
    const y = m.y - scrollY;
    if (y < canvas.height && y + m.h > 0) ctx.clearRect(m.x - scrollX, y, m.w, m.h);
  }
}

/* --- Пузыри --- */
const BUBBLE_ALPHA = calm ? 0.55 : 1;
let bubblesOn = true;
const bubbles = Array.from({ length: calm ? 28 : 46 }, () => ({
  x: Math.random(),
  y: Math.random(),
  speed: 0.5 + Math.random() * 1.4,
  size: 4 + 4 * Math.floor(Math.random() * 4),
  phase: Math.random() * 6,
  push: 0,
}));

function drawBubbles(time, frames) {
  ctx.strokeStyle = "#8fd8ff";
  ctx.fillStyle = "#d9f4ff";
  ctx.lineWidth = 2;
  const height = canvas.height + 40;
  for (const b of bubbles) {
    b.y = (b.y - (b.speed * frames) / height + 1) % 1;
    const x = b.x * canvas.width + Math.sin(time / 500 + b.phase) * 6 + b.push;
    // как и снежинки, прокручиваются вместе со страницей
    const y = ((((b.y * height - scrollY) % height) + height) % height) - 20;
    const distance = Math.hypot(x - mouse.x, y - mouse.y);
    if (distance < PUSH_RADIUS) b.push += (x < mouse.x ? -1 : 1) * (PUSH_RADIUS - distance) * 0.03 * frames;
    b.push *= 0.95 ** frames;

    const shine = Math.max(2, b.size / 4);
    const rise = Math.max(0, Math.min(1, (y / canvas.height) * 1.3)); // к верху тают
    ctx.globalAlpha = BUBBLE_ALPHA * (1 - snowPart) * (0.12 + 0.5 * rise);
    ctx.strokeRect(x, y, b.size, b.size);
    ctx.fillRect(x + 3, y + 3, shine, shine);
  }
}

/* --- Цикл: крутится, только пока есть что двигать --- */
let pending = 0;
let lastTime = 0;
let paused = false;

function requestDraw() {
  if (!paused) pending ||= requestAnimationFrame(draw);
}

function draw(now) {
  pending = 0;
  const frames = still ? 0 : Math.min((now - lastTime) / FRAME, 3);
  const time = still ? 0 : now;
  lastTime = now;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const step = still ? 1 : (frames * FRAME) / SWITCH_TIME;
  snowPart = winter ? Math.min(1, snowPart + step) : Math.max(0, snowPart - step);
  if (bubblesOn && snowPart < 1) drawBubbles(time, frames);
  if (snowPart > 0) drawSnow(time, frames); // последним: он очищает места под карточками и текстом
  ctx.globalAlpha = 1;
  if (!still && (snowPart > 0 || winter || bubblesOn)) requestDraw();
}

/* --- Управление --- */
export function setWinter(on, { remember = true } = {}) {
  winter = on;
  document.documentElement.classList.toggle("winter", on);
  if (modeButton) modeButton.textContent = on ? "❄ Убрать снег" : "❄ Вернуть снег";
  if (remember) storage.set(MODE_KEY, on ? "snow" : "std");
  dispatchEvent(new CustomEvent("kipmode", { detail: on })); // слушает cat.js
  layoutChanged();
}

/** Меняет вид страницы плавно, если браузер это умеет. */
function smoothly(change) {
  if (still || !document.startViewTransition) return change();
  const { ready, finished } = document.startViewTransition(change);
  for (const promise of [ready, finished]) promise.catch(() => {}); // кнопку нажали ещё раз
}

export function setSnowAmount(count) {
  flakeCount = Math.min(count, MAX_FLAKES);
  requestDraw();
}

export function setBubbles(on) {
  bubblesOn = on;
  requestDraw();
}

/** Пока страницу полностью закрывает вкладка, рисовать незачем. */
export function pauseEffects(on) {
  paused = on;
  requestDraw();
}

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  layoutChanged();
}

export function startEffects() {
  // всплывающая карточка мода на снег не влияет, её изменения не считаем
  new MutationObserver((changes) => {
    if (changes.some(({ target }) => !(target.closest ? target : target.parentElement)?.closest("#pop")))
      layoutChanged();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  new ResizeObserver(layoutChanged).observe(document.body);
  addEventListener("toggle", layoutChanged, true);
  addEventListener("load", layoutChanged);
  addEventListener("resize", resize);
  addEventListener("scroll", requestDraw, { passive: true });
  addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  // снег переключили во вкладке или в другом окне
  addEventListener("storage", (e) => {
    if (e.key !== MODE_KEY || modeButton?.hidden) return;
    const change = () => setWinter(e.newValue !== "std", { remember: false });
    if (paused)
      change(); // страница под вкладкой не видна
    else smoothly(change);
  });
  if (modeButton) {
    modeButton.onclick = () => smoothly(() => setWinter(!winter));
  }
  resize();
  setWinter(winter);
}
