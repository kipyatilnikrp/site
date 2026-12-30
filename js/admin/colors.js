/* Вкладка «Цвета»: палитра для одной страницы или для всех сразу */
import { $, el } from "../common.js";
import { COLORS, contrast, hexToRgb, isColor } from "../design-rules.js";
import { change, getDraft, onDraft } from "./draft.js";
import { currentPage, onPreview, pageInfo } from "./preview.js";

// какие кнопки есть на странице; остальные цвета нужны везде
const BUTTON_PAGES = { light: ["index"], play: ["index", "guide"], guide: ["index", "guide"] };
Object.assign(BUTTON_PAGES, { mrpack: ["build", "guide"], zip: ["build"], number: ["guide"] });

const theme = (bg, light, card, line, muted, accent, play, guide, mrpack, zip) => ({
  ...{ bg, light, card, line, muted, accent, play, guide, mrpack, zip },
});
const THEMES = {
  "Зимняя ночь": {},
  Мята: theme(
    ...["#0c1f1f", "#1c4642", "#143230", "#2c5a55", "#a5cfc6"],
    ...["#a4dccb", "#bfe3c8", "#c5d9ee", "#a8d8cd", "#e6dcb8"],
  ),
  Лаванда: theme(
    ...["#171430", "#352d63", "#242048", "#463f78", "#bcb5de"],
    ...["#cbbdf0", "#d5c8f0", "#f0c9dc", "#bccbf0", "#efd3c0"],
  ),
  Персик: theme(
    ...["#241820", "#54333c", "#38262f", "#664651", "#dcbab8"],
    ...["#f3c3ac", "#f3cbb3", "#ecc3cf", "#ecd9b0", "#c9d8c2"],
  ),
  Сакура: theme(
    ...["#23142a", "#512a50", "#35203d", "#613f69", "#dcb3d0"],
    ...["#f2b8d3", "#f2c4d8", "#cfc4ee", "#c0d4f0", "#f2d6bd"],
  ),
  Туман: theme(
    ...["#1a2029", "#38465a", "#28323f", "#465467", "#b3c0cf"],
    ...["#bdd3e6", "#c3d9cf", "#d2cde2", "#bfd2e4", "#e2d5c8"],
  ),
};

const scope = () => ($("allpages").checked ? "all" : currentPage());
const own = () => getDraft().colors?.[scope()] ?? {};
const initial = (key) => pageInfo()?.colors[key] ?? "#000000";
/** Цвет, который сейчас действует: свой, общий или исходный. */
const effective = (key) => [own()[key], getDraft().colors?.all?.[key], initial(key)].find(isColor);

function setColor(key, value) {
  change(
    (draft) => {
      const colors = ((draft.colors ??= {})[scope()] ??= {});
      if (value) colors[key] = value;
      else delete colors[key];
    },
    { key: `color-${scope()}-${key}`, redraw: !value },
  );
  updateWarning();
}

function applyTheme(colors) {
  change(
    (draft) => {
      draft.colors ??= {};
      draft.colors[scope()] = { ...colors };
      // «для всех» значит для всех: собственные цвета страниц иначе перекрыли бы тему
      if (scope() === "all") draft.colors = { all: { ...colors } };
    },
    { redraw: true },
  );
}

function hslToHex(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const channel = (n) => {
    const k = (n + h / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** Случайная тема: тёмный фон одного тона и пастельные кнопки. */
function randomTheme() {
  const hue = Math.random() * 360;
  const dark = (s, l) => hslToHex(hue, s, l);
  const pastel = (shift) => hslToHex((hue + shift) % 360, 0.45, 0.82);
  return theme(
    ...[dark(0.45, 0.1), dark(0.45, 0.24), dark(0.4, 0.16), dark(0.32, 0.31), dark(0.35, 0.78)],
    ...[pastel(0), pastel(130), pastel(50), pastel(10), pastel(200)],
  );
}

function updateWarning() {
  const pairs = [
    ["text", "bg", "Текст плохо видно на фоне"],
    ["text", "card", "Текст плохо видно на карточках"],
    ["muted", "bg", "Второстепенный текст плохо видно на фоне"],
    ["accent", "bg", "Ссылки плохо видно на фоне"],
  ];
  const bad = pairs.filter(([a, b]) => contrast(hexToRgb(effective(a)), hexToRgb(effective(b))) < 4.5);
  $("contrast").textContent = bad.length ? `⚠ ${bad.map(([, , text]) => text).join(". ")}.` : "";
}

function colorRow(key) {
  const input = el("input", { type: "color", value: effective(key), oninput: () => setColor(key, input.value) });
  const row = el("div", { className: "color" }, el("label", {}, input, el("span", {}, COLORS[key])));
  if (own()[key]) {
    row.append(el("button", { type: "button", title: "Вернуть исходный", onclick: () => setColor(key, null) }, "↺"));
  }
  return row;
}

function render() {
  if (!pageInfo()) return;
  const everywhere = $("allpages").checked;
  const keys = Object.keys(COLORS).filter(
    (key) => everywhere || !BUTTON_PAGES[key] || BUTTON_PAGES[key].includes(currentPage()),
  );
  $("colorlist").replaceChildren(...keys.map(colorRow));
  updateWarning();
}

export function initColors() {
  for (const [name, colors] of Object.entries(THEMES)) {
    const button = el("button", { type: "button", onclick: () => applyTheme(colors) }, name);
    const dots = ["bg", "play", "guide", "mrpack"].map((key) => {
      const dot = el("i", {});
      dot.style.background =
        colors[key] ?? { bg: "#0a1428", play: "#79c10f", guide: "#d5e7fb", mrpack: "#b0e8bb" }[key];
      return dot;
    });
    button.prepend(el("span", { className: "dots" }, ...dots));
    $("themes").append(button);
  }
  $("themes").append(el("button", { type: "button", onclick: () => applyTheme(randomTheme()) }, "🎲 Случайная"));
  document.querySelectorAll("[name=scope]").forEach((radio) => (radio.onchange = render));
  onDraft((redraw) => redraw && render());
  onPreview("info", render);
}
