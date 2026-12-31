/* Правила оформления, общие для сайта и админ-панели. Здесь только чистые функции. */

/** Ключ цвета совпадает с именем CSS-переменной в css/base.css. */
export const COLORS = {
  bg: "Фон",
  light: "Светлое пятно на фоне",
  card: "Карточки и тёмные кнопки",
  line: "Рамки",
  text: "Текст",
  muted: "Второстепенный текст",
  accent: "Ссылки и подсветка",
  play: "Кнопка «Играть»",
  guide: "Кнопка «Как играть»",
  mrpack: "Кнопка .mrpack",
  zip: "Кнопка .zip",
  number: "Номера шагов в гайде",
};

export const isColor = (value) => /^#[0-9a-f]{6}$/i.test(value ?? "");

/** Своя картинка: только файл из папки custom/. */
export const isImage = (value) => /^custom\/[\w.-]+$/.test(value ?? "");

export const isVideo = (path) => /\.(mp4|webm|mov)$/i.test(path ?? "");

/** Сколько часов после начала ивент считается идущим, если не указано другое. */
export const EVENT_HOURS = 2;

/** { phase: "soon" | "live" | "past", left, end }. null, если ивент скрыт или не заполнен. */
export function eventState(event, now = Date.now()) {
  const start = Date.parse(event?.start ?? "");
  if (!event || event.on === false || !String(event.title ?? "").trim() || Number.isNaN(start)) return null;
  const end = start + (clamp(event.hours, 0.1, 240) ?? EVENT_HOURS) * 3600e3;
  if (now >= end) return { phase: "past", left: 0, end };
  return now < start ? { phase: "soon", left: start - now, end } : { phase: "live", left: end - now, end };
}

/** main: идущий или ближайший ивент, soon: остальные будущие, past: прошедшие, свежие первыми. */
export function sortEvents(events, now = Date.now()) {
  const list = (Array.isArray(events) ? events : [])
    .filter((event) => eventState(event, now))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const isPast = (event) => eventState(event, now).phase === "past";
  const [main = null, ...soon] = list.filter((event) => !isPast(event));
  return { main, soon, past: list.filter(isPast).reverse() };
}

/** Возвращает адрес, если по нему можно безопасно перейти, иначе пустую строку. */
export function safeHref(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const { protocol } = new URL(value, location.href);
    return ["https:", "http:", "mailto:"].includes(protocol) ? value.trim() : "";
  } catch {
    return "";
  }
}

/** Дописывает https://, если его забыли: t.me/name → https://t.me/name. Страницы сайта (build.html) не трогает. */
export function fixHref(value) {
  const href = value.trim();
  const isSite = /^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]|$)/.test(href) && !/^[\w-]+\.html([?#]|$)/.test(href);
  return isSite ? `https://${href}` : href;
}

/** Число в границах; если это не число, возвращает null. */
export const clamp = (value, min, max) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : null;

/**
 * Что в какой зоне стоит. Сначала сохранённый порядок, затем всё, о чём настройки
 * не знают (например, новая кнопка в HTML): она встаёт на своё место по умолчанию.
 */
export function placement(defaults, customIds = [], saved = {}) {
  const known = new Set([...Object.values(defaults).flat(), ...customIds]);
  const used = new Set();
  const result = {};
  for (const zone of Object.keys(defaults)) {
    const ids = Array.isArray(saved?.[zone]) ? saved[zone] : [];
    result[zone] = ids.filter((id) => known.has(id) && !used.has(id) && used.add(id));
  }
  for (const [zone, ids] of Object.entries(defaults)) {
    ids.forEach((id, i) => used.has(id) || result[zone].splice(i, 0, id));
  }
  return result;
}

/* --- Контраст по WCAG --- */
export const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const DARK = "#14263c";
/** Тёмный или белый текст: что лучше видно на этом цвете. */
export const textOn = (rgb) => (contrast(rgb, hexToRgb(DARK)) >= contrast(rgb, [255, 255, 255]) ? DARK : "#ffffff");
