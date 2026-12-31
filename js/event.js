/* Ивенты из админ-панели: кнопка с обратным отсчётом на главной и страница event.html */
import { $, el, textWithLinks, videoPlayer } from "./common.js";
import { eventState, isImage, isVideo, sortEvents } from "./design-rules.js";

const TICK = 1000;
const fullDate = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  weekday: "long",
  hour: "2-digit",
  minute: "2-digit",
});
const shortDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });
const TABS = ["main", "soon", "past"];
const button = document.querySelector("[data-item=event]");
const page = $("events");

let events = [];
let urls = {};
let buttonHidden = false; // кнопку скрыли на вкладке «Расположение»
let timer = 0;
let drawn = ""; // что сейчас нарисовано на странице: перерисовываем, только когда это изменилось
let chosenTab = null; // вкладка, которую выбрал посетитель
const opened = new Set(); // раскрытые карточки
const mediaNodes = new Map(); // адрес -> узел: чтобы видео не начиналось заново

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

function timeText(event) {
  const state = eventState(event);
  if (state?.phase === "live") return "Идёт прямо сейчас";
  return state?.phase === "soon" ? `Начало через ${duration(state.left)}` : "Уже прошёл";
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

/* --- Кнопка на главной --- */
function updateButton(event) {
  button.hidden = buttonHidden || !event;
  if (!event) return;
  button.classList.toggle("live", eventState(event).phase === "live");
  button.classList.toggle("vip", event.admin === true);
  setText(button.querySelector(".event-title"), event.title);
  setText(button.querySelector(".event-time"), timeText(event));
}

/* --- Страница --- */
const mediaSrc = ({ media }) => (isImage(media) ? (urls[media] ?? media) : "");

function mediaNode(event) {
  const src = mediaSrc(event);
  if (!src) return "";
  if (!mediaNodes.has(src)) {
    const node = isVideo(event.media) ? videoPlayer(src) : el("img", { src, alt: "" });
    node.classList.add("event-media");
    mediaNodes.set(src, node);
  }
  return mediaNodes.get(src);
}

/** Когда, кто проводит и где: то, что ищут в первую очередь. */
function infoList(event) {
  const rows = [
    ["Когда", fullDate.format(new Date(event.start)), "по вашему времени"],
    ["Организатор", event.host],
    ["Координаты", event.place],
  ];
  return el(
    "dl",
    { className: "info" },
    ...rows
      .filter(([, value]) => String(value ?? "").trim())
      .map(([name, value, note]) =>
        el("div", {}, el("dt", {}, name), el("dd", {}, value, ...(note ? [el("small", {}, note)] : []))),
      ),
  );
}

function details(event) {
  const text = String(event.text ?? "").trim();
  return text ? [el("h3", {}, "Подробности"), textWithLinks(text)] : [];
}

function countdown(event) {
  const node = el("b", { className: "countdown" }, timeText(event));
  node.dataset.event = event.id;
  return node;
}

const adminMark = (event) => (event.admin ? [el("b", { className: "mark" }, "Админский ивент")] : []);

function mainEvent(event) {
  return el(
    "article",
    { className: `step main${eventState(event).phase === "live" ? " live" : ""}${event.admin ? " vip" : ""}` },
    mediaNode(event),
    el("div", { className: "marks" }, countdown(event), ...adminMark(event)),
    el("h2", {}, event.title),
    infoList(event),
    ...details(event),
  );
}

/** Строка списка: раскрывается по нажатию, картинку и видео загружаем только тогда. */
function listedEvent(event, isPast) {
  const body = el("div", { className: "body" });
  const card = el(
    "details",
    { className: `step card${isPast ? " past" : ""}${event.admin ? " vip" : ""}` },
    el(
      "summary",
      {},
      el("b", {}, event.title, ...adminMark(event)),
      isPast ? el("span", {}, shortDate.format(new Date(event.start))) : countdown(event),
    ),
    body,
  );
  const fill = () => {
    if (card.open) opened.add(event.id);
    else opened.delete(event.id);
    if (card.open && !body.childElementCount) body.append(mediaNode(event), infoList(event), ...details(event));
  };
  card.ontoggle = fill;
  if (opened.has(event.id)) {
    card.open = true;
    fill();
  }
  return card;
}

function showTab(lists) {
  const tab = lists[chosenTab]?.length ? chosenTab : TABS.find((name) => lists[name].length);
  const buttons = [...document.querySelectorAll("[data-events]")];
  for (const node of buttons) {
    const { events: name } = node.dataset;
    node.hidden = !lists[name].length;
    node.setAttribute("aria-pressed", String(name === tab));
    const count = node.querySelector("i");
    if (count) setText(count, String(lists[name].length));
  }
  // одна вкладка ничего не переключает
  $("event-tabs").hidden = buttons.filter((node) => !node.hidden).length < 2 && tab === "main";
  $("event-none").hidden = Boolean(tab);
  for (const name of TABS) $(`events-${name}`).hidden = name !== tab;
}

function updatePage(sorted) {
  const lists = { ...sorted, main: sorted.main ? [sorted.main] : [] };
  const live = sorted.main && eventState(sorted.main).phase;
  const now = JSON.stringify([live, lists, Object.values(lists).flat().map(mediaSrc)]);
  if (now !== drawn) {
    drawn = now;
    $("events-main").replaceChildren(...lists.main.map(mainEvent));
    $("events-soon").replaceChildren(...lists.soon.map((event) => listedEvent(event, false)));
    $("events-past").replaceChildren(...lists.past.map((event) => listedEvent(event, true)));
    setText($("tab-main"), live === "live" ? "Идёт сейчас" : "Ближайший");
    showTab(lists);
  }
  for (const node of page.querySelectorAll(".countdown")) {
    setText(node, timeText(events.find((event) => event.id === node.dataset.event)));
  }
}

function tick() {
  const sorted = sortEvents(events);
  if (button) updateButton(sorted.main);
  if (page) updatePage(sorted);
  if (!sorted.main) clearInterval(timer);
}

for (const node of document.querySelectorAll("[data-events]")) {
  node.onclick = () => {
    chosenTab = node.dataset.events;
    drawn = "";
    tick();
  };
}

/** Вызывать после applyDesign: он показывает и прячет кнопки по настройкам. */
export function applyEvents(list, newUrls) {
  if (!button && !page) return;
  events = Array.isArray(list) ? list : [];
  urls = newUrls;
  buttonHidden = button?.hidden ?? false;
  clearInterval(timer);
  timer = setInterval(tick, TICK);
  tick();
}
