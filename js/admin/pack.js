/* Вкладка «Сборка»: замена KIPRP.mrpack */
import { $ } from "../common.js";
import { replaceFile } from "./github.js";
import { run, say } from "./ui.js";

const MAX_SIZE = 20e6;

function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function replacePack(file) {
  await replaceFile("KIPRP.mrpack", await readBase64(file), "новая сборка");
  $("pack").value = "";
}

export function initPack() {
  $("savepack").onclick = () => {
    const [file] = $("pack").files;
    if (!file) return say("Выберите файл .mrpack.");
    if (!/\.mrpack$/i.test(file.name)) return say("Нужен файл .mrpack.");
    if (file.size > MAX_SIZE)
      return say("Файл больше 20 МБ: скорее всего, внутри лишние архивы. Уберите их и экспортируйте сборку заново.");
    run("Сохраняю…", () => replacePack(file), "Сохранено. На сайте появится через несколько минут.");
  };
}
