/* Вкладки на главной: рамка кнопки растягивается на весь экран, внутри страница сайта.
   Гайд и ивент открываются окошком. Адрес не меняется, кнопка «Назад» закрывает вкладку.
   Со стороны самой страницы этим занимается tab-page.js. */
import { el } from "./common.js";
import { pauseEffects } from "./effects.js";
import { inTelegram } from "./telegram.js";

const TABS = ["news", "respack", "build"];
const WINDOWS = ["guide", "event"];
const DURATION = 560;
const REVEAL_DELAY = 260; // содержимое начинает проявляться, пока рамка ещё растёт
const REVEAL_TIME = 900;
const HOVER_DELAY = 60; // мышь просто проехала мимо кнопки
const PREPARED_LIFE = 60000; // потом содержимое могло устареть
const READY_TIMEOUT = 4000; // если страница не ответила, всё равно показываем, что есть
const still = matchMedia("(prefers-reduced-motion: reduce)");
const layers = []; // открытые слои, верхний последний
let prepared = null; // слой, загруженный заранее: на его кнопку навели мышь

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
/** Всё, что под слоем, темнеет и размывается. Конечный вид такой же, как у .layer::backdrop в index.css. */
function backdropFrames({ box }) {
  const { backgroundColor, backdropFilter } = getComputedStyle(box, "::backdrop");
  return [
    box,
    [
      { backgroundColor: "#050b1700", backdropFilter: "blur(0px)" },
      { backgroundColor, backdropFilter },
    ],
    "::backdrop",
  ];
}

function tabFrames(layer) {
  const { box, rim, label } = layer;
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
  const frames = [...(layer.isWindow ? windowFrames(layer) : tabFrames(layer)), backdropFrames(layer)];
  const animations = frames.map(([node, keyframes, pseudoElement]) => {
    const animation = node.animate(keyframes, {
      duration: layer.duration,
      easing: "cubic-bezier(0.6, 0, 0.4, 1)",
      fill: "both",
      direction: opening ? "normal" : "reverse",
      pseudoElement,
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
  document.body.append(box);
  return layer;
}

/* --- Загрузка заранее --- */
function dropPrepared() {
  clearTimeout(prepared?.timer);
  prepared?.box.remove();
  prepared = null;
}

/** Загружает вкладку невидимой, чтобы к нажатию она была готова. */
function prepare(button) {
  const name = tabName(button);
  if (!name || layers.length || prepared?.button === button) return;
  dropPrepared();
  prepared = createLayer(name, { button });
  prepared.timer = setTimeout(dropPrepared, PREPARED_LIFE);
}

function takeLayer(name, origin) {
  if (!prepared || prepared.name !== name || prepared.button !== origin.button) {
    dropPrepared();
    return createLayer(name, origin);
  }
  const layer = prepared;
  clearTimeout(layer.timer);
  prepared = null;
  return layer;
}

/** Кладёт в кеш браузера страницы вкладок с их стилями и скриптами: на телефоне наведения нет. */
async function warmCache() {
  if (navigator.connection?.saveData) return;
  const names = [...TABS, ...WINDOWS].filter(findButton);
  await Promise.all(
    names.map(async (name) => {
      const mode = WINDOWS.includes(name) ? "window" : "tab";
      const html = await (await fetch(`${name}.html?${mode}`)).text();
      const files = [...html.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)].map(([, file]) => file);
      await Promise.all(files.map((file) => fetch(file)));
    }),
  ).catch(() => {}); // не вышло: вкладка загрузится при открытии
}

/* --- Содержимое проявляется сверху вниз: по странице едет маска .masked из index.css --- */
const HIDDEN = "0% 100%";
const SHOWN = "0% 0%";

/** Начинает проявлять, когда страница загрузилась и рамка достаточно выросла. */
function reveal(layer) {
  if (!layer.loaded || !layer.grown || layer.closing || layer.page.matches(".ready")) return;
  const { page } = layer;
  page.classList.add("ready");
  if (layer.instant || still.matches) return;
  page.classList.add("masked");
  layer.reveal = page.animate([{ maskPosition: HIDDEN }, { maskPosition: SHOWN }], {
    duration: REVEAL_TIME,
    easing: "cubic-bezier(0.3, 0, 0.5, 1)",
  });
  layer.reveal.onfinish = () => page.classList.remove("masked");
}

/** Обратно, снизу вверх: быстрее, чтобы успеть, пока рамка сжимается. */
function conceal(layer) {
  layer.closing = true;
  const { page } = layer;
  if (!page.matches(".ready") || layer.isWindow || still.matches) return;
  const from = page.matches(".masked") ? getComputedStyle(page).maskPosition : SHOWN;
  if (layer.reveal) layer.reveal.onfinish = null;
  layer.reveal?.cancel();
  page.classList.add("masked");
  page.animate([{ maskPosition: from }, { maskPosition: HIDDEN }], {
    duration: DURATION * 0.7,
    easing: "ease-in-out",
    fill: "both",
  });
}

function showPage(layer) {
  layer.loaded = true;
  reveal(layer);
}

/** Страница могла загрузиться заранее, поэтому сообщаем ей, когда её действительно открыли. */
function tellShown(layer) {
  layer.frame.contentWindow.postMessage({ type: "shown" }, location.origin);
}

/** Под вкладкой главная не видна: не рисуем там снег и не прокручиваем её. */
function updateHome() {
  const covered = layers.some((layer) => !layer.isWindow && layer.opened);
  document.documentElement.classList.toggle("covered", covered || layers.some((layer) => layer.isWindow));
  pauseEffects(covered);
}

async function openLayer(name, origin, animated = true) {
  const layer = takeLayer(name, origin);
  layers.push(layer);
  layer.box.showModal();
  tellShown(layer);
  setTimeout(() => showPage(layer), READY_TIMEOUT);
  layer.frame.focus();
  updateHome();
  layer.instant = !animated;
  const grow = () => {
    layer.grown = true;
    reveal(layer);
  };
  if (animated) setTimeout(grow, layer.isWindow ? REVEAL_DELAY / 2 : REVEAL_DELAY);
  else grow();
  if (animated && !(await animate(layer, true))) return;
  layer.opened = true;
  updateHome();
}

async function closeLayer() {
  const layer = layers.pop();
  updateHome();
  conceal(layer);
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
  // в предпросмотре админки вкладки не открываем; веб-версия Telegram тоже показывает сайт во фрейме
  if (parent !== window && !inTelegram) return;
  addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const name = tabName(link);
    if (!name) return;
    e.preventDefault();
    open(name, { button: link });
  });
  addEventListener("message", ({ origin, source, data }) => {
    const layer = [...layers, prepared].find((item) => item?.frame.contentWindow === source);
    if (origin !== location.origin || !layer) return;
    if (data.type === "ready") {
      showPage(layer);
      if (layer !== prepared) tellShown(layer);
    }
    if (data.type === "home" && layer === layers.at(-1)) goBack();
    if (data.type === "open" && isPage(data.page) && layer === layers.at(-1)) {
      const shift = layer.frame.getBoundingClientRect();
      const { x, y, width, height } = data.rect;
      open(data.page, { rect: new DOMRect(x + shift.x, y + shift.y, width, height) });
    }
  });
  let hover = 0;
  addEventListener("pointerover", (e) => {
    clearTimeout(hover);
    const button = e.target.closest("a[href]");
    if (button && e.pointerType === "mouse") hover = setTimeout(() => prepare(button), HOVER_DELAY);
  });
  addEventListener(
    "focusin",
    (e) => e.target.matches("a[href]") && e.target.matches(":focus-visible") && prepare(e.target),
  );
  if (document.readyState === "complete") warmCache();
  else addEventListener("load", warmCache);
  addEventListener("popstate", () => followHistory(true));
  followHistory(false); // страницу обновили с открытой вкладкой
}
