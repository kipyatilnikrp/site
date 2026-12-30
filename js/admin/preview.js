/* Предпросмотр: страница сайта во фрейме, которой отправляем черновик */
import { $ } from "../common.js";
import { getDraft, imageUrls, onDraft } from "./draft.js";

const SIZES = { desktop: [1280, 800], phone: [390, 780] };
const frame = $("frame");
const box = $("framebox");
const listeners = { info: [], pick: [], move: [] };
let device = "desktop";
let info = null;
let queued = false;

export const pageInfo = () => info;
export const currentPage = () => $("page").value;
/** info: страница загрузилась, pick: выбрали элемент, move: перетащили элемент. */
export const onPreview = (type, listener) => listeners[type].push(listener);

const post = (message) => frame.contentWindow.postMessage(message, location.origin);
export const highlight = (id) => info && post({ type: "select", id });

function sendDraft() {
  if (queued || !info) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (info) post({ type: "settings", settings: getDraft(), urls: imageUrls() });
  });
}

export function openPage() {
  info = null;
  frame.src = `${currentPage()}.html?preview`;
}

function fit() {
  const [width, height] = SIZES[device];
  const scale = Math.min(1, box.clientWidth / width, device === "phone" ? box.clientHeight / height : 1);
  if (!scale) return;
  frame.style.width = `${width}px`;
  frame.style.height = `${box.clientHeight / scale}px`;
  frame.style.transform = `scale(${scale})`;
  frame.style.left = `${Math.max(0, (box.clientWidth - width * scale) / 2)}px`;
}

export function initPreview() {
  addEventListener("message", ({ origin, source, data }) => {
    if (origin !== location.origin || source !== frame.contentWindow) return;
    if (data.type === "ready") {
      info = data.info;
      sendDraft();
      listeners.info.forEach((listener) => listener());
    } else listeners[data.type]?.forEach((listener) => listener(data));
  });
  onDraft(sendDraft);
  $("page").addEventListener("change", openPage);
  document.querySelectorAll("[data-device]").forEach((button) => {
    button.onclick = () => {
      device = button.dataset.device;
      document.querySelectorAll("[data-device]").forEach((b) => b.classList.toggle("on", b === button));
      fit();
    };
  });
  new ResizeObserver(fit).observe(box);
}
