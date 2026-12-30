/* Вкладки на главной: рамка кнопки растягивается на весь экран, внутри страница сайта.
   Гайд открывается окошком. Адрес не меняется, кнопка «Назад» закрывает вкладку.
   Со стороны самой страницы этим занимается tab-page.js. */
import { el } from "./common.js";
import { pauseEffects } from "./effects.js";

const TABS = ["news", "respack", "build"];
const WINDOWS = ["guide"];
const DURATION = 480;
const READY_TIMEOUT = 4000; // если страница не ответила, всё равно показываем, что есть
const still = matchMedia("(prefers-reduced-motion: reduce)");
const layers = []; // открытые слои, верхний последний

const isPage = (name) => TABS.includes(name) || WINDOWS.includes(name);

/** Имя страницы, если ссылка ведёт на вкладку сайта. */
function tabName(link) {
  const url = new URL(link.href, location.href);
  const folder = new URL(".", location.href).href;
  const name = url.href.startsWith(folder) ? url.pathname.split("/").pop().replace(".html", "") : "";
  return isPage(name) ? name : null;
}

const findButton = (name) =>
  [...document.querySelectorAll("a[href]")].find((link) => !link.closest(".layer") && tabName(link) === name);

/** Откуда растёт рамка: кнопка на главной, место в другой вкладке или середина экрана. */
function originRect({ button, rect }) {
  const found = button?.isConnected ? button.getBoundingClientRect() : rect;
  if (found?.width) return found;
  return new DOMRect(innerWidth / 2 - 80, innerHeight / 2 - 24, 160, 48);
}

/* --- Анимация: одни и те же кадры вперёд при открытии и назад при закрытии --- */
function tabFrames(layer) {
  const { box, page, rim, label } = layer;
  const rect = originRect(layer);
  const style = getComputedStyle(layer.button ?? document.querySelector("nav .b"));
  const [top, right, bottom, left] = [
    rect.top,
    box.clientWidth - rect.right,
    box.clientHeight - rect.bottom,
    rect.left,
  ].map((side) => `${side}px`);
  const radius = style.borderTopLeftRadius;
  label?.style.setProperty("inset", `${top} ${right} ${bottom} ${left}`);
  return [
    [
      box,
      [
        {
          clipPath: `inset(${top} ${right} ${bottom} ${left} round ${radius})`,
          backgroundColor: style.backgroundColor,
        },
        { clipPath: "inset(0px 0px 0px 0px round 0px)" },
      ],
    ],
    [
      rim,
      [
        { top, right, bottom, left, borderRadius: radius, opacity: 1 },
        { opacity: 1, offset: 0.75 },
        { inset: "0px", borderRadius: "0px", opacity: 0 },
      ],
    ],
    [page, [{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }]],
    ...(label ? [[label, [{ opacity: 1 }, { opacity: 0, offset: 0.35 }, { opacity: 0 }]]] : []),
  ];
}

const windowFrames = ({ box }) => [
  [
    box,
    [
      { opacity: 0, transform: "translateY(24px) scale(0.96)" },
      { opacity: 1, transform: "none" },
    ],
  ],
];

/** true, если анимация дошла до конца, false, если её перебила другая. */
async function animate(layer, opening) {
  // если перебили на полпути, продолжаем с того же места в обратную сторону
  const running = layer.animations?.[0];
  const start = running ? 1 - Math.min(1, running.currentTime / layer.duration) : 0;
  layer.animations?.forEach((animation) => animation.cancel());
  layer.duration = still.matches ? 1 : layer.isWindow ? DURATION / 2 : DURATION;
  const frames = layer.isWindow ? windowFrames(layer) : tabFrames(layer);
  const animations = frames.map(([node, keyframes]) => {
    const animation = node.animate(keyframes, {
      duration: layer.duration,
      easing: "cubic-bezier(0.6, 0, 0.4, 1)",
      fill: "both",
      direction: opening ? "normal" : "reverse",
    });
    animation.currentTime = start * layer.duration;
    return animation;
  });
  layer.animations = animations;
  try {
    await Promise.all(animations.map((animation) => animation.finished));
  } catch {
    return false;
  }
  if (opening) {
    animations.forEach((animation) => animation.cancel()); // дальше размеры держит CSS
    layer.animations = null;
  }
  return true;
}

/* --- Слои --- */
function createLayer(name, { button = null, rect = null } = {}) {
  const isWindow = WINDOWS.includes(name);
  const frame = el("iframe", { src: `${name}.html?${isWindow ? "window" : "tab"}`, title: "Вкладка сайта" });
  const page = el("div", { className: "layer-page" }, frame);
  const box = el("dialog", { className: `layer ${isWindow ? "window" : "tab"}` }, page);
  const layer = { name, isWindow, button, rect, frame, page, box };
  if (isWindow) {
    box.append(el("button", { type: "button", className: "layer-close", title: "Закрыть", onclick: goBack }, "✕"));
    box.addEventListener("click", (e) => e.target === box && goBack()); // нажали мимо окошка
  } else {
    layer.rim = el("div", { className: "layer-rim" });
    box.append(layer.rim);
    if (button) {
      layer.label = el("div", { className: "layer-label b" }, ...button.cloneNode(true).childNodes);
      box.append(layer.label);
    }
  }
  box.addEventListener("cancel", (e) => {
    e.preventDefault();
    goBack();
  });
  setTimeout(() => showPage(layer), READY_TIMEOUT);
  return layer;
}

function showPage(layer) {
  layer.page.classList.add("ready");
}

/** Под вкладкой главная не видна: не рисуем там снег и не прокручиваем её. */
function updateHome() {
  const covered = layers.some((layer) => !layer.isWindow && layer.opened);
  document.documentElement.classList.toggle("covered", covered || layers.some((layer) => layer.isWindow));
  pauseEffects(covered);
}

async function openLayer(name, origin, animated = true) {
  const layer = createLayer(name, origin);
  layers.push(layer);
  document.body.append(layer.box);
  layer.box.showModal();
  layer.frame.focus();
  updateHome();
  if (animated && !(await animate(layer, true))) return;
  layer.opened = true;
  updateHome();
}

async function closeLayer() {
  const layer = layers.pop();
  updateHome();
  if (!(await animate(layer, false))) return;
  layer.box.close();
  layer.box.remove();
}

/* --- История: в ней список открытых вкладок, адрес страницы прежний --- */
const savedTabs = () => (Array.isArray(history.state?.tabs) ? history.state.tabs.filter(isPage) : []);

function goBack() {
  if (layers.length && savedTabs().length === layers.length) history.back();
}

function open(name, origin) {
  if (layers.at(-1)?.name === name || savedTabs().length !== layers.length) return;
  history.pushState({ tabs: [...layers.map((layer) => layer.name), name] }, "");
  openLayer(name, origin);
}

/** Приводит слои к тому, что записано в истории. */
function followHistory(animated) {
  const wanted = savedTabs();
  while (layers.length > wanted.length) closeLayer();
  for (const name of wanted.slice(layers.length)) openLayer(name, { button: findButton(name) }, animated);
}

export function startTabs() {
  if (parent !== window) return; // в предпросмотре админки вкладки не открываем
  addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const name = tabName(link);
    if (!name) return;
    e.preventDefault();
    open(name, { button: link });
  });
  addEventListener("message", ({ origin, source, data }) => {
    const layer = layers.find(({ frame }) => frame.contentWindow === source);
    if (origin !== location.origin || !layer) return;
    if (data.type === "ready") showPage(layer);
    if (data.type === "home" && layer === layers.at(-1)) goBack();
    if (data.type === "open" && isPage(data.page) && layer === layers.at(-1)) {
      const shift = layer.frame.getBoundingClientRect();
      const { x, y, width, height } = data.rect;
      open(data.page, { rect: new DOMRect(x + shift.x, y + shift.y, width, height) });
    }
  });
  addEventListener("popstate", () => followHistory(true));
  followHistory(false); // страницу обновили с открытой вкладкой
}
