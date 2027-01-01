/* Сайт внутри Telegram (Mini App). В обычном браузере этот файл ничего не делает. */
import { pageName } from "./common.js";

const KEY = "kip-tg";
const COLOR = "#0a1428";

// Telegram передаёт данные после # только первой странице, поэтому запоминаем на время сеанса
function detect() {
  try {
    if (location.hash.includes("tgWebApp")) sessionStorage.setItem(KEY, "1");
    return sessionStorage.getItem(KEY) === "1" && !location.search.includes("preview");
  } catch {
    return location.hash.includes("tgWebApp");
  }
}

export const inTelegram = detect();

// вкладки сайта это iframe: с приложением Telegram общается только главная в них
const nested = /^\?(tab|window)$/.test(location.search);
const app = () => (nested ? parent : window).Telegram?.WebApp;

function openOutside(url) {
  const tg = app();
  if (url.hostname === "t.me") tg.openTelegramLink(url.href);
  else tg.openLink(url.href);
}

/* Чужие ссылки и файлы сборки открываем снаружи: внутри Telegram они не скачиваются */
function handleClick(e) {
  const link = e.target.closest("a[href]");
  if (!link || !app()) return;
  const url = new URL(link.href);
  if (!url.protocol.startsWith("http")) return;
  if (url.origin === location.origin && !/\.(zip|mrpack)$/i.test(url.pathname)) return;
  e.preventDefault();
  openOutside(url);
}

/* Кнопка «Назад» в шапке Telegram */
function setupBack(tg) {
  const tabsOpen = () => Boolean(history.state?.tabs?.length);
  const update = () => (tabsOpen() || pageName() !== "index" ? tg.BackButton.show() : tg.BackButton.hide());
  const push = history.pushState.bind(history);
  history.pushState = (...args) => {
    push(...args);
    update();
  };
  addEventListener("popstate", update);
  tg.BackButton.onClick(() => {
    if (tabsOpen() || document.referrer.startsWith(location.origin)) history.back();
    else location.href = "./";
  });
  update();
}

function setup() {
  const tg = window.Telegram.WebApp;
  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast("6.1")) {
    tg.setHeaderColor(COLOR);
    tg.setBackgroundColor(COLOR);
    setupBack(tg);
  }
  if (tg.isVersionAtLeast("7.7")) tg.disableVerticalSwipes(); // прокрутка не закрывает приложение
  if (tg.isVersionAtLeast("7.10")) tg.setBottomBarColor(COLOR);
}

export function startTelegram() {
  if (!inTelegram) return;
  addEventListener("click", handleClick, true);
  const open = window.open.bind(window);
  window.open = (address, ...rest) => {
    if (!app()) return open(address, ...rest);
    openOutside(new URL(address, location.href));
    return null;
  };
  if (nested) return;
  const script = document.createElement("script");
  script.src = "https://telegram.org/js/telegram-web-app.js";
  script.onload = setup;
  document.head.append(script);
}
