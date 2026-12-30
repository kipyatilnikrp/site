/* Страница внутри админ-панели: показывает черновик, даёт выбирать и перетаскивать кнопки мышью */
import { describePage } from "./design.js";

const DRAG_START = 6; // на сколько пикселей сдвинуть мышь, чтобы началось перетаскивание
const send = (message) => parent.postMessage(message, location.origin);

function select(id) {
  document.querySelectorAll(".picked").forEach((node) => node.classList.remove("picked"));
  if (id) document.querySelector(`[data-item="${CSS.escape(id)}"]`)?.classList.add("picked");
}

/** Элемент зоны, перед которым встанет кнопка, если отпустить её здесь. */
function nextItem(zone, dragged, x, y) {
  return [...zone.children].find((node) => {
    if (node === dragged || !node.matches("[data-item]") || node.hidden) return false;
    const rect = node.getBoundingClientRect();
    return y < rect.top || (y < rect.bottom && x < rect.left + rect.width / 2);
  });
}

function startDragging() {
  let drag = null; // { node, x, y, moving }
  addEventListener("pointerdown", (e) => {
    const node = e.target.closest("[data-buttons] > [data-item]");
    if (node && e.button === 0 && e.pointerType !== "touch") drag = { node, x: e.clientX, y: e.clientY };
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_START) return;
    drag.moving = true;
    drag.node.classList.add("dragging");
    const zone = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-buttons]");
    if (!zone) return;
    const next = nextItem(zone, drag.node, e.clientX, e.clientY) ?? null;
    if (drag.node.parentElement !== zone || drag.node.nextElementSibling !== next) zone.insertBefore(drag.node, next);
  });
  const finish = () => {
    if (drag?.moving) {
      const { node } = drag;
      node.classList.remove("dragging");
      send({
        type: "move",
        id: node.dataset.item,
        zone: node.parentElement.dataset.zone,
        before: node.nextElementSibling?.dataset.item ?? null,
      });
    }
    drag = null;
  };
  addEventListener("pointerup", finish);
  addEventListener("pointercancel", finish);
  addEventListener("dragstart", (e) => e.preventDefault());
}

export function startPreview(applySettings) {
  const style = Object.assign(document.createElement("link"), { rel: "stylesheet", href: "css/preview.css" });
  document.head.append(style);
  document.documentElement.classList.add("editing");

  // в предпросмотре ссылки не открываются: нажатие выбирает элемент
  addEventListener(
    "click",
    (e) => {
      if (e.target.closest("a, .ip")) {
        e.preventDefault();
        e.stopPropagation();
      }
      const id = e.target.closest("[data-item]")?.dataset.item;
      if (id) {
        select(id);
        send({ type: "pick", id });
      }
    },
    true,
  );
  startDragging();

  addEventListener("message", ({ origin, source, data }) => {
    if (origin !== location.origin || source !== parent) return;
    if (data.type === "settings") applySettings(data.settings, { urls: data.urls, previewing: true });
    if (data.type === "select") select(data.id);
  });
  send({ type: "ready", info: describePage() });
}
