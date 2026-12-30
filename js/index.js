import { $, lastSeenNews, loadNews } from "./common.js";
import "./ip.js";
import { startTabs } from "./tabs.js";

startTabs();

const [latest] = await loadNews();
function updateBadge() {
  const isNew = Boolean(latest) && latest.time > lastSeenNews();
  $("newsbtn").classList.toggle("new", isNew);
  $("newsbtn").title = isNew ? "Есть новые новости" : "";
}
updateBadge();
addEventListener("storage", updateBadge); // новости прочитали во вкладке
