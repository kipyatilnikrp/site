/* Вкладки «Картинки и эффекты» и «Объявление» */
import { $ } from "../common.js";
import { addImage, change, getDraft, onDraft } from "./draft.js";
import { run } from "./ui.js";

const IMAGES = ["hero", "heroStd", "logo", "logoWinter"];

function render() {
  const draft = getDraft();
  $("winter").checked = draft.winter !== false;
  $("glow").checked = draft.glow !== false;
  $("aurora").checked = draft.aurora !== false;
  $("bubbles").checked = draft.bubbles !== false;
  $("snow").value = draft.snow ?? 90;
  $("radius").value = draft.radius ?? 12;
  const banner = draft.banner ?? {};
  $("b-on").checked = banner.on === true;
  $("b-text").value = banner.text ?? "";
  $("b-href").value = banner.href ?? "";
  $("b-color").value = banner.color ?? "#b1cfe8";
  $("b-until").value = banner.until ?? "";
}

const set = (name, value) => change((draft) => (draft[name] = value), { key: name });
const setBanner = (name, value) => change((draft) => ((draft.banner ??= {})[name] = value), { key: `banner-${name}` });

export function initLook() {
  $("winter").onchange = () => set("winter", $("winter").checked);
  $("glow").onchange = () => set("glow", $("glow").checked);
  $("aurora").onchange = () => set("aurora", $("aurora").checked);
  $("bubbles").onchange = () => set("bubbles", $("bubbles").checked);
  $("snow").oninput = () => set("snow", Number($("snow").value));
  $("radius").oninput = () => set("radius", Number($("radius").value));
  for (const key of IMAGES) {
    const input = $(`f-${key}`);
    input.onchange = () => {
      const [file] = input.files;
      if (!file) return;
      const apply = async () => set(key, await addImage(file, key));
      run("Готовлю картинку…", apply, "Картинка добавлена в черновик.").then(() => (input.value = ""));
    };
  }
  $("resetimages").onclick = () => change((draft) => IMAGES.forEach((key) => delete draft[key]), { redraw: true });

  $("b-on").onchange = () => setBanner("on", $("b-on").checked);
  $("b-text").oninput = () => setBanner("text", $("b-text").value);
  $("b-href").oninput = () => setBanner("href", $("b-href").value.trim());
  $("b-color").oninput = () => setBanner("color", $("b-color").value);
  $("b-until").onchange = () => setBanner("until", $("b-until").value);
  onDraft((redraw) => redraw && render());
}
