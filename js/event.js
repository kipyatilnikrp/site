/* Ивент из админ-панели: кнопка с обратным отсчётом на главной и страница event.html */
import { $, el, textWithLinks } from "./common.js";
import { eventState, isImage, isVideo } from "./design-rules.js";

const TICK = 1000;
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  weekday: "long",
  hour: "2-digit",
  minute: "2-digit",
});
const button = document.querySelector("[data-item=event]");
const page = $("event");
let event = null;
let buttonHidden = false; // кнопку скрыли на вкладке «Расположение»
let timer = 0;
let shownMedia = null;

/** 183000 → «3 мин 3 с»: две самые крупные единицы. */
function duration(ms) {
  const seconds = Math.ceil(ms / 1000);
  const parts = [
    [Math.floor(seconds / 86400), "д"],
    [Math.floor(seconds / 3600) % 24, "ч"],
    [Math.floor(seconds / 60) % 60, "мин"],
    [seconds % 60, "с"],
  ];
  const first = parts.findIndex(([value]) => value);
  return parts
    .slice(first, first + 2)
    .filter(([value]) => value)
    .map((part) => part.join(" "))
    .join(" ");
}

const timeText = ({ phase, left }) => (phase === "live" ? "Идёт прямо сейчас" : `Начало через ${duration(left)}`);

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

function updateButton(state) {
  button.hidden = buttonHidden || !state;
  if (!state) return;
  button.classList.toggle("live", state.phase === "live");
  setText(button.querySelector(".event-title"), event.title);
  setText(button.querySelector(".event-time"), timeText(state));
}

function updatePage(state) {
  page.hidden = !state;
  $("event-none").hidden = Boolean(state);
  if (!state) return;
  page.classList.toggle("live", state.phase === "live");
  setText($("event-title"), event.title);
  setText($("event-time"), timeText(state));
  setText($("event-date"), `${dateFormat.format(new Date(event.start))} по вашему времени`);
}

function tick() {
  const state = eventState(event);
  if (button) updateButton(state);
  if (page) updatePage(state);
  if (!state) clearInterval(timer);
}

/** Картинку или видео ставим заново, только если файл другой: иначе видео прерывалось бы. */
function showMedia(path, urls) {
  const src = isImage(path) ? (urls[path] ?? path) : "";
  if (src === shownMedia) return;
  shownMedia = src;
  if (!src) return $("event-media").replaceChildren();
  $("event-media").replaceChildren(
    isVideo(path)
      ? el("video", { src, controls: true, playsInline: true, preload: "metadata" })
      : el("img", { src, alt: "" }),
  );
}

/** Вызывать после applyDesign: он показывает и прячет кнопки по настройкам. */
export function applyEvent(settings, urls) {
  if (!button && !page) return;
  event = settings ?? null;
  buttonHidden = button?.hidden ?? false;
  if (page) {
    showMedia(event?.media, urls);
    $("event-text").replaceChildren(textWithLinks(String(event?.text ?? "")));
  }
  clearInterval(timer);
  timer = setInterval(tick, TICK);
  tick();
}
