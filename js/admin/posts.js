/* Вкладка «Новости»: posts.json, картинки и видео в posts/ */
import { $, el } from "../common.js";
import { deleteFile, imageUrl, readJson, updateJson, writeFile } from "./github.js";
import { prepareImage, prepareVideo, run, say, toLocalInput } from "./ui.js";

const FILE = "posts.json";
let posts = [];
let editing = null; // id новости, которую меняем

export async function loadPosts() {
  posts = (await readJson(FILE, [])).data;
  render();
}

async function changePosts(change, message) {
  posts = await updateJson(FILE, [], change, message);
  render();
}

/** Новость уже сохранена, поэтому неудача с удалением файла не ошибка. */
async function removeFiles(paths) {
  for (const path of paths) await deleteFile(path, "удалить файл новости").catch(() => {});
}

const filesOf = (post) => [...(post?.images ?? []), ...(post?.video ? [post.video] : [])];

function resetForm() {
  editing = null;
  $("form").reset();
  $("title").textContent = "Новый пост";
  $("send").textContent = "Опубликовать";
  $("cancel").hidden = true;
}

function startEditing(post) {
  editing = post.id;
  $("text").value = post.text;
  $("when").value = toLocalInput(new Date(post.date));
  $("title").textContent = "Изменение поста";
  $("send").textContent = "Сохранить";
  $("cancel").hidden = false;
  $("form").scrollIntoView();
}

function deletePost(post) {
  return run(
    "Удаляю…",
    async () => {
      await changePosts((list) => list.filter((p) => p.id !== post.id), "удалить новость");
      await removeFiles(filesOf(post));
    },
    "Удалено. На сайте пропадёт через 1–2 минуты.",
  );
}

/** Первое нажатие спрашивает, второе удаляет. */
function deleteButton(post) {
  const button = el("button", { type: "button" }, "Удалить");
  let sure = false;
  button.onclick = () => {
    if (sure) return deletePost(post);
    sure = true;
    button.textContent = "Точно удалить?";
    setTimeout(() => {
      sure = false;
      button.textContent = "Удалить";
    }, 4000);
  };
  return button;
}

function preview(path) {
  const image = el("img", { alt: "" });
  imageUrl(path).then(
    (url) => (image.src = url),
    () => image.remove(),
  );
  return image;
}

/** Видео большое, поэтому загружаем его, только если попросили. */
function videoPreview(path) {
  const button = el("button", { type: "button" }, "▶ Показать видео");
  button.onclick = async () => {
    button.textContent = "Загружаю…";
    try {
      button.replaceWith(el("video", { src: await imageUrl(path), controls: true }));
    } catch {
      button.textContent = "Не получилось загрузить видео";
    }
  };
  return button;
}

function renderPost(post) {
  const date = new Date(post.date);
  const label = (date > Date.now() ? "⏳ Выйдет " : "") + date.toLocaleString("ru-RU");
  return el(
    "div",
    { className: "card" },
    el("small", {}, label),
    ...(post.images ?? []).map(preview),
    ...(post.video ? [videoPreview(post.video)] : []),
    el("div", { className: "text" }, post.text),
    el(
      "div",
      { className: "row" },
      el("button", { type: "button", onclick: () => startEditing(post) }, "Изменить"),
      deleteButton(post),
    ),
  );
}

function render() {
  $("posts").replaceChildren(...posts.map(renderPost));
}

async function savePost(text, photo, clip, when, old) {
  let images = old?.images ?? [];
  let video = old?.video;
  const ready = clip && (await prepareVideo(clip)); // проверяем до загрузки картинки
  if (photo) {
    const path = `posts/${Date.now()}.jpg`;
    await writeFile(path, await prepareImage(photo, "image/jpeg", "#12233f"), "картинка новости");
    images = [path];
  }
  if (ready) {
    video = `posts/${Date.now()}.${ready.extension}`;
    await writeFile(video, ready.base64, "видео новости");
  }
  const id = old?.id ?? Date.now();
  const date = when || old?.date || new Date().toISOString();
  const post = { id, date, text, images, ...(video && { video }) };
  await changePosts(
    (list) => (list.some((p) => p.id === id) ? list.map((p) => (p.id === id ? post : p)) : [post, ...list]),
    old ? "изменить новость" : "новая новость",
  );
  resetForm();
  await removeFiles(filesOf(old).filter((path) => !filesOf(post).includes(path)));
}

export function initPosts() {
  $("cancel").onclick = resetForm;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const text = $("text").value.trim();
    const [photo] = $("photo").files;
    const [clip] = $("video").files;
    const when = $("when").value && new Date($("when").value).toISOString();
    const old = posts.find((p) => p.id === editing);
    if (!text && !photo && !clip && !filesOf(old).length) return say("Напишите текст, выберите картинку или видео.");
    run(
      clip ? "Загружаю видео, это может занять пару минут…" : "Публикую…",
      () => savePost(text, photo, clip, when, old),
      "Готово! На сайте появится через 1–2 минуты, нажимать ничего не нужно.",
    );
  };
}
