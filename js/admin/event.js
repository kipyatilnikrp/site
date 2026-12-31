/* Вкладка «Ивент»: название, время, описание и картинка или видео */
import { $ } from "../common.js";
import { EVENT_HOURS, eventState } from "../design-rules.js";
import { addImage, addVideo, change, getDraft, onDraft } from "./draft.js";
import { run, toLocalInput } from "./ui.js";

const current = () => getDraft().event ?? {};

function set(name, value) {
  change(
    (draft) => {
      const event = (draft.event ??= {});
      if (value === "" || value === undefined) delete event[name];
      else event[name] = value;
    },
    { key: `event-${name}` },
  );
}

function statusText() {
  const event = current();
  if (!event.on) return "Кнопка скрыта: ивент выключен.";
  if (!event.title?.trim()) return "Кнопка скрыта: напишите название.";
  if (!event.start) return "Кнопка скрыта: укажите, когда начало.";
  const state = eventState(event);
  if (!state) return "Кнопка скрыта: ивент уже прошёл. Укажите новое время.";
  const end = new Date(state.end).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" });
  return state.phase === "live"
    ? `Ивент идёт: рамка подсвечена, кнопка пропадёт ${end}.`
    : `На главной виден отсчёт. Кнопка пропадёт ${end}.`;
}

function showStatus() {
  $("e-status").textContent = statusText();
  $("e-nomedia").hidden = !current().media;
}

function render() {
  const event = current();
  $("e-on").checked = event.on === true;
  $("e-title").value = event.title ?? "";
  $("e-start").value = event.start ? toLocalInput(new Date(event.start)) : "";
  $("e-hours").value = event.hours ?? EVENT_HOURS;
  $("e-text").value = event.text ?? "";
}

export function initEvent() {
  $("e-on").onchange = () => set("on", $("e-on").checked);
  $("e-title").oninput = () => set("title", $("e-title").value);
  $("e-start").onchange = () => set("start", $("e-start").value && new Date($("e-start").value).toISOString());
  $("e-hours").oninput = () => set("hours", Number($("e-hours").value) || undefined);
  $("e-text").oninput = () => set("text", $("e-text").value);
  $("e-file").onchange = () => {
    const [file] = $("e-file").files;
    if (!file) return;
    const add = file.type.startsWith("video/") ? addVideo : addImage;
    run("Готовлю файл…", async () => set("media", await add(file, "event")), "Файл добавлен в черновик.").then(
      () => ($("e-file").value = ""),
    );
  };
  $("e-nomedia").onclick = () => set("media", undefined);
  onDraft((redraw) => {
    if (redraw) render();
    showStatus();
  });
}
