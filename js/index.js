import { $, lastSeenNews, loadNews } from "./common.js";

/* --- IP сервера --- */
const IP_NOTE = $("ipnote").textContent;
let noteTimer;

function showNote(text, copied) {
  $("ipnote").textContent = text;
  $("ip").classList.toggle("copied", copied);
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    $("ipnote").textContent = IP_NOTE;
    $("ip").classList.remove("copied");
  }, 2000);
}

$("ip").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("ipvalue").textContent.trim());
    showNote("Скопировано!", true);
  } catch {
    // браузер запретил копирование: выделяем, чтобы осталось нажать «Копировать»
    getSelection().selectAllChildren($("ipvalue"));
    showNote("Скопируйте выделенное", false);
  }
};

/* --- Отметка о новых новостях --- */
const [latest] = await loadNews();
if (latest && latest.time > lastSeenNews()) {
  $("newsbtn").classList.add("new");
  $("newsbtn").title = "Есть новые новости";
}
