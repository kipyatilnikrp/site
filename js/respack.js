/* Каталог предметов из items.json. Нажатие на карточку копирует название. */
import { $, el, loadJson } from "./common.js";

let toastTimer;

function showToast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("on"), 1500);
}

/** Запасной способ для страниц без https и старых браузеров. */
function copyOldWay(text) {
  const area = el("textarea", { value: text });
  document.body.append(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  return ok;
}

async function copyName(card, name) {
  let ok = true;
  try {
    await navigator.clipboard.writeText(name);
  } catch {
    ok = copyOldWay(name);
  }
  showToast(ok ? `✓ Скопировано: ${name}` : "Не получилось скопировать");
  if (!ok) return;
  card.classList.add("ok");
  setTimeout(() => card.classList.remove("ok"), 1500);
}

function renderItem({ name, english, base, image }) {
  const card = el(
    "li",
    { className: "item", tabIndex: 0, role: "button" },
    el("img", { loading: "lazy", alt: name, src: image }),
    el("code", {}, name),
    ...(english ? [el("span", {}, `(${english})`)] : []),
    el("small", {}, base),
  );
  card.onclick = () => copyName(card, name);
  card.onkeydown = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    copyName(card, name);
  };
  return card;
}

function renderSection({ title, groups }) {
  const lists = groups.flatMap((group) => [
    ...(group.title ? [el("h3", {}, group.title)] : []),
    el("ul", { className: "items" }, ...group.items.map(renderItem)),
  ]);
  return [el("h2", {}, title), ...lists];
}

const sections = await loadJson("items.json", null);
if (sections) $("catalog").replaceChildren(...sections.flatMap(renderSection));
else $("catalog").textContent = "Не получилось загрузить список предметов. Обновите страницу.";
