import { $, lastSeenNews, loadNews } from "./common.js";

const [latest] = await loadNews();
if (latest && latest.time > lastSeenNews()) {
  $("newsbtn").classList.add("new");
  $("newsbtn").title = "Есть новые новости";
}
