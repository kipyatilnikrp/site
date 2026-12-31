/* Страница, открытая вкладкой или окошком поверх главной (см. tabs.js): ссылки передаёт главной */
import { pageName } from "./common.js";

const PAGES = ["index", "news", "respack", "build", "guide", "event"];
const mode = { "?tab": "tab", "?window": "window" }[location.search];
const inside = parent !== window && Boolean(mode);
const send = (message) => parent.postMessage(message, location.origin);

/** Ждёт, пока страницу увидят: главная может загрузить вкладку заранее. */
export const whenShown = new Promise((resolve) => {
  if (!inside) return resolve();
  addEventListener("message", ({ origin, source, data }) => {
    if (origin === location.origin && source === parent && data.type === "shown") resolve();
  });
});

function openLink(e) {
  const link = e.target.closest("a[href]");
  if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin) {
    if (url.protocol.startsWith("http")) Object.assign(link, { target: "_blank", rel: "noopener" }); // чужие сайты внутри вкладки не откроются
    return;
  }
  const folder = new URL(".", location.href).pathname;
  const page = url.pathname === folder ? "index" : url.pathname.replace(folder, "").replace(".html", "");
  if (!PAGES.includes(page)) return;
  e.preventDefault();
  if (page === "index") return send({ type: "home" });
  if (page === pageName()) return;
  const { x, y, width, height } = link.getBoundingClientRect();
  send({ type: "open", page, rect: { x, y, width, height } });
}

export function startTabPage() {
  if (!inside) return;
  document.documentElement.classList.add(`in-${mode}`);
  addEventListener("click", openLink);
  if (mode === "window") addEventListener("keydown", (e) => e.key === "Escape" && send({ type: "home" }));
  requestAnimationFrame(() => send({ type: "ready" }));
}
