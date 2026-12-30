/* Вкладка «Расположение»: порядок, видимость, цвет и ссылки кнопок, свои кнопки и картинки */
import { $, el } from "../common.js";
import { isColor, placement, safeHref } from "../design-rules.js";
import { addImage, change, getDraft, onDraft } from "./draft.js";
import { currentPage, highlight, onPreview, pageInfo } from "./preview.js";
import { run } from "./ui.js";

let opened = null; // id элемента, у которого раскрыты настройки
let dragged = null;

const layoutOf = (draft) => ((draft.layout ??= {})[currentPage()] ??= {});
const saved = () => getDraft().layout?.[currentPage()] ?? {};
const savedItems = () => saved().items ?? {};
const customIds = () => Object.keys(savedItems()).filter((id) => savedItems()[id].custom);
const zonesNow = () => placement(pageInfo().defaults, customIds(), saved().zones);
const isButtonZone = (zone) => pageInfo().zones[zone].buttons;

/* --- Правки --- */
function setField(id, field, value, options = {}) {
  change(
    (draft) => {
      const items = (layoutOf(draft).items ??= {});
      const item = (items[id] ??= {});
      if (value === undefined || value === "" || value === false) delete item[field];
      else item[field] = value;
      if (!Object.keys(item).length) delete items[id];
    },
    { key: `item-${currentPage()}-${id}-${field}`, ...options },
  );
}

/** Ставит элемент в зону перед before; без before в конец. */
function move(id, zone, before = null) {
  const zones = zonesNow();
  const from = Object.keys(zones).find((name) => zones[name].includes(id));
  // блоки целиком можно менять местами только внутри своей зоны
  if (from !== zone && !(isButtonZone(from) && isButtonZone(zone))) return;
  if (id === before) return;
  zones[from] = zones[from].filter((other) => other !== id);
  const index = before ? zones[zone].indexOf(before) : -1;
  zones[zone].splice(index < 0 ? zones[zone].length : index, 0, id);
  change((draft) => (layoutOf(draft).zones = zones), { redraw: true });
}

function shift(id, zone, step) {
  const ids = [...zonesNow()[zone]];
  const index = ids.indexOf(id);
  if (!ids[index + step]) return;
  move(id, zone, step < 0 ? ids[index - 1] : (ids[index + 2] ?? null));
}

function addItem(zone, item) {
  const id = `x${Date.now().toString(36)}`;
  opened = id;
  change(
    (draft) => {
      const layout = layoutOf(draft);
      layout.zones = placement(pageInfo().defaults, customIds(), layout.zones);
      layout.zones[zone].push(id);
      (layout.items ??= {})[id] = item;
    },
    { redraw: true },
  );
  highlight(id);
}

function removeItem(id) {
  change((draft) => delete layoutOf(draft).items[id], { redraw: true });
}

/* --- Поля --- */
const field = (title, input) => el("label", {}, el("small", {}, title), input);

function linkField(id, value) {
  const note = el("small", { className: "warn" });
  const input = el("input", { value, placeholder: "https://… или build.html" });
  const check = () =>
    (note.textContent = input.value && !safeHref(input.value) ? "Такая ссылка работать не будет" : "");
  input.oninput = () => {
    check();
    setField(id, "href", input.value.trim());
  };
  check();
  return el("div", {}, field("Ссылка", input), note);
}

function filePicker(name, onPath) {
  const input = el("input", { type: "file", accept: "image/*" });
  input.onchange = () => {
    const [file] = input.files;
    if (file)
      run("Готовлю картинку…", async () => onPath(await addImage(file, name)), "Картинка добавлена в черновик.");
  };
  return input;
}

function itemSettings(id, zone) {
  const original = pageInfo().items[id];
  const item = savedItems()[id] ?? {};
  const box = el("div", { className: "details" });
  const isPicture = item.custom === "image";

  if (isPicture) {
    box.append(
      field(
        "Другая картинка",
        filePicker("image", (path) => setField(id, "src", path)),
      ),
    );
    const size = el("input", { type: "range", min: 20, max: 1200, step: 10, value: item.size ?? 200 });
    size.oninput = () => setField(id, "size", Number(size.value));
    box.append(field("Ширина", size));
  }
  if (item.custom || original.label !== null) {
    const input = el("input", { value: item.label ?? original?.label ?? "" });
    input.oninput = () => setField(id, "label", input.value.trim());
    box.append(field(isPicture ? "Описание картинки" : id === "ip" ? "Адрес сервера" : "Надпись", input));
  }
  if (item.custom || original.href !== null) box.append(linkField(id, item.href ?? original?.href ?? ""));
  if (!isPicture && (item.custom || original.button) && id !== "ip") {
    const input = el("input", { type: "color", value: isColor(item.color) ? item.color : "#cdc5e6" });
    input.oninput = () => setField(id, "color", input.value);
    const clear = el("button", { type: "button", onclick: () => setField(id, "color", "", { redraw: true }) }, "↺");
    clear.title = "Вернуть обычный цвет";
    box.append(el("div", { className: "color" }, el("label", {}, input, el("span", {}, "Свой цвет")), clear));
  }
  if (isButtonZone(zone)) {
    const select = el("select", { onchange: () => move(id, select.value) });
    for (const [name, info] of Object.entries(pageInfo().zones)) {
      if (info.buttons) select.append(el("option", { value: name, selected: name === zone }, info.title));
    }
    box.append(field("Где стоит", select));
  }
  if (item.custom) box.append(el("button", { type: "button", onclick: () => removeItem(id) }, "Удалить"));
  return box.childElementCount ? box : null;
}

/* --- Список --- */
const small = (text, title, onclick) => el("button", { type: "button", title, ariaLabel: title, onclick }, text);

function itemRow(id, zone) {
  const item = savedItems()[id] ?? {};
  const original = pageInfo().items[id];
  const hidden = item.hidden === true;
  const title = (id !== "ip" && item.label) || original?.title || (item.custom === "image" ? "Картинка" : "Кнопка");
  const row = el(
    "div",
    { className: `item${hidden ? " off" : ""}${opened === id ? " open" : ""}`, draggable: true },
    el("span", { className: "grip" }, "⠿"),
    el("button", { type: "button", className: "name", onclick: () => toggle(id) }, title),
    small("▲", "Выше", () => shift(id, zone, -1)),
    small("▼", "Ниже", () => shift(id, zone, 1)),
    small(hidden ? "🚫" : "👁", hidden ? "Показать" : "Скрыть", () => setField(id, "hidden", !hidden, { redraw: true })),
  );
  row.dataset.id = id;
  row.ondragstart = (e) => {
    dragged = id;
    e.dataTransfer.effectAllowed = "move";
  };
  row.ondragover = (e) => {
    e.preventDefault();
    row.classList.add("over");
  };
  row.ondragleave = () => row.classList.remove("over");
  row.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragged) move(dragged, zone, id);
    dragged = null;
  };
  const settings = opened === id ? itemSettings(id, zone) : null;
  return el("div", {}, row, ...(settings ? [settings] : []));
}

function zoneBox(zone, ids) {
  const info = pageInfo().zones[zone];
  const box = el("div", { className: "zonebox" }, el("b", {}, info.title), ...ids.map((id) => itemRow(id, zone)));
  if (!info.buttons) return box;
  if (!ids.length) box.append(el("small", {}, "Пусто. Перетащите сюда кнопку или добавьте новую."));
  box.ondragover = (e) => e.preventDefault();
  box.ondrop = () => {
    if (dragged) move(dragged, zone);
    dragged = null;
  };
  const picker = filePicker("image", (src) => addItem(zone, { custom: "image", src, size: 200 }));
  box.append(
    el(
      "div",
      { className: "row" },
      small("＋ Кнопка", "Добавить кнопку", () => addItem(zone, { custom: "button", label: "Новая кнопка" })),
      el("label", { className: "button" }, "＋ Картинка", picker),
    ),
  );
  return box;
}

function toggle(id) {
  opened = opened === id ? null : id;
  highlight(opened);
  render();
}

function render() {
  if (!pageInfo()) return;
  $("zones").replaceChildren(...Object.entries(zonesNow()).map(([zone, ids]) => zoneBox(zone, ids)));
  $("picture").hidden = currentPage() !== "index";
  $("pic").value = saved().pic ?? "right";
  $("picsize").value = saved().picSize ?? 82;
  $("logosize").value = saved().logoSize ?? 600;
}

function setLayout(name, value) {
  change((draft) => (layoutOf(draft)[name] = value), { key: name });
}

export function initLayout() {
  $("pic").onchange = () => setLayout("pic", $("pic").value);
  $("picsize").oninput = () => setLayout("picSize", Number($("picsize").value));
  $("logosize").oninput = () => setLayout("logoSize", Number($("logosize").value));
  $("resetlayout").onclick = () => change((draft) => delete draft.layout?.[currentPage()], { redraw: true });
  onDraft((redraw) => redraw && render());
  onPreview("info", () => {
    opened = null;
    render();
  });
  onPreview("move", ({ id, zone, before }) => move(id, zone, before));
  onPreview("pick", ({ id }) => {
    opened = id;
    render();
    $("zones")
      .querySelector(`[data-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  });
}
