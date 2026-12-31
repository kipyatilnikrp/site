/* Вкладка «Ивенты»: список и форма для выбранного ивента */
import { $, el } from "../common.js";
import { EVENT_HOURS, eventState, sortEvents } from "../design-rules.js";
import { addImage, addVideo, change, getDraft, onDraft } from "./draft.js";
import { run, toLocalInput } from "./ui.js";

const TEXT_FIELDS = ["title", "host", "place", "text"];
let selected = null; // id ивента, открытого в форме

const events = () => getDraft().events ?? [];
const current = () => events().find((event) => event.id === selected);

function set(name, value) {
  const id = selected;
  change(
    (draft) => {
      const event = draft.events.find((item) => item.id === id);
      if (value === "" || value === undefined) delete event[name];
      else event[name] = value;
    },
    { key: `event-${id}-${name}` },
  );
}

/** Место ивента на сайте: короткая подпись для списка. */
function place(event) {
  if (event.on === false) return "скрыт";
  if (!event.title?.trim() || !event.start) return "не заполнен";
  const { main } = sortEvents(events());
  if (main?.id === event.id) return eventState(event).phase === "live" ? "идёт сейчас" : "ближайший, на главной";
  return eventState(event).phase === "past" ? "прошёл" : "будущий";
}

function statusText(event) {
  if (event.on === false) return "Скрыт: на сайте его не видно.";
  if (!event.title?.trim()) return "Напишите название, без него ивент не появится.";
  if (!event.start) return "Укажите, когда начало, без этого ивент не появится.";
  const { phase, end } = eventState(event);
  if (phase === "past") return "Уже прошёл, лежит на вкладке «Прошедшие».";
  if (sortEvents(events()).main.id !== event.id) return "Лежит на вкладке «Будущие». На главной сейчас другой ивент.";
  const time = new Date(end).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" });
  return `${phase === "live" ? "Идёт сейчас" : "На главной виден отсчёт"}. С главной пропадёт ${time}.`;
}

function renderList() {
  const time = (event) => Date.parse(event.start ?? "") || Infinity;
  $("e-list").replaceChildren(
    ...[...events()]
      .sort((a, b) => time(b) - time(a))
      .map((event) =>
        el(
          "button",
          { type: "button", className: event.id === selected ? "on" : "", onclick: () => select(event.id) },
          event.title?.trim() || "Без названия",
          el("small", {}, (event.admin ? "админский, " : "") + place(event)),
        ),
      ),
  );
}

function renderForm() {
  const event = current();
  $("e-form").hidden = !event;
  if (!event) return;
  $("e-on").checked = event.on !== false;
  $("e-admin").checked = event.admin === true;
  $("e-start").value = event.start ? toLocalInput(new Date(event.start)) : "";
  $("e-hours").value = event.hours ?? EVENT_HOURS;
  for (const name of TEXT_FIELDS) $(`e-${name}`).value = event[name] ?? "";
}

/** То, что меняется от каждой правки; поля формы здесь не трогаем, чтобы не сбить ввод. */
function renderInfo() {
  renderList();
  const event = current();
  if (!event) return;
  $("e-status").textContent = statusText(event);
  $("e-nomedia").hidden = !event.media;
}

function select(id) {
  selected = id;
  renderForm();
  renderInfo();
}

function addEvent() {
  const id = `e${Date.now().toString(36)}`;
  change((draft) => (draft.events ??= []).push({ id }));
  select(id);
  $("e-title").focus();
}

function removeEvent() {
  const id = selected;
  change((draft) => (draft.events = draft.events.filter((event) => event.id !== id)), { redraw: true });
}

export function initEvent() {
  $("e-new").onclick = addEvent;
  $("e-delete").onclick = removeEvent;
  $("e-on").onchange = () => set("on", $("e-on").checked ? undefined : false);
  $("e-admin").onchange = () => set("admin", $("e-admin").checked || undefined);
  $("e-start").onchange = () => set("start", $("e-start").value && new Date($("e-start").value).toISOString());
  $("e-hours").oninput = () => set("hours", Number($("e-hours").value) || undefined);
  for (const name of TEXT_FIELDS) $(`e-${name}`).oninput = () => set(name, $(`e-${name}`).value);
  $("e-file").onchange = () => {
    const [file] = $("e-file").files;
    if (!file) return;
    const add = file.type.startsWith("video/")
      ? () => addVideo(file, "event")
      : () => addImage(file, "event", { photo: true });
    run("Готовлю файл…", async () => set("media", await add()), "Файл добавлен в черновик.").then(
      () => ($("e-file").value = ""),
    );
  };
  $("e-nomedia").onclick = () => set("media", undefined);
  onDraft((redraw) => {
    if (redraw) {
      if (!current()) selected = (sortEvents(events()).main ?? events().at(-1))?.id ?? null;
      renderForm();
    }
    renderInfo();
  });
}
