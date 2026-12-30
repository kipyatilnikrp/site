/* Чтение и запись файлов репозитория через GitHub API */
export const REPO = "kipyatilnikrp/site";
let token = "";

export const setToken = (value) => {
  token = value;
};

async function request(path, { accept = "application/vnd.github+json", ...options } = {}) {
  const response = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...options,
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, Accept: accept },
  });
  if (!response.ok) throw Object.assign(new Error(`GitHub ${response.status}`), { status: response.status });
  return response;
}

const contents = (path) => `/contents/${path}`;

/** null, если файла нет. */
async function fileInfo(path, version) {
  try {
    return await (await request(contents(path) + (version ? `?ref=${version}` : ""))).json();
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

function toBase64(text) {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(base64) {
  const binary = atob(base64.replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

export const checkAccess = () => request("");

/** version: sha коммита, если нужна старая версия файла. */
export async function readJson(path, fallback, version) {
  const file = await fileInfo(path, version);
  return file ? { data: JSON.parse(fromBase64(file.content)), sha: file.sha } : { data: fallback };
}

/** content в base64; sha нужен, если файл уже есть. */
export async function writeFile(path, content, message, sha) {
  await request(contents(path), { method: "PUT", body: JSON.stringify({ message, content, sha }) });
}

export async function replaceFile(path, content, message) {
  await writeFile(path, content, message, (await fileInfo(path))?.sha);
}

/** Берёт свежий файл прямо перед записью, чтобы не затереть чужие изменения. */
export async function updateJson(path, fallback, change, message) {
  const { data, sha } = await readJson(path, fallback);
  const updated = change(data);
  await writeFile(path, toBase64(JSON.stringify(updated, null, 1)), message, sha);
  return updated;
}

export async function deleteFile(path, message) {
  const file = await fileInfo(path);
  if (file) await request(contents(path), { method: "DELETE", body: JSON.stringify({ message, sha: file.sha }) });
}

/** Последние коммиты, где меняли файл. */
export async function fileHistory(path, count = 15) {
  const response = await request(`/commits?path=${path}&per_page=${count}`);
  return (await response.json()).map(({ sha, commit }) => ({
    sha,
    date: commit.author.date,
    author: commit.author.name,
  }));
}

/** Адрес для <img>: работает и с приватным репозиторием. */
export async function imageUrl(path) {
  const response = await request(contents(path), { accept: "application/vnd.github.raw+json" });
  return URL.createObjectURL(await response.blob());
}

export function explain(error) {
  if (error.userMessage) return error.userMessage;
  switch (error.status) {
    case 401:
      return "Ключ неверный или просрочен.";
    case 403:
    case 404:
      return `У ключа нет доступа к ${REPO} или права Contents: Read and write.`;
    case 409:
      return "Файл только что изменился, попробуйте ещё раз.";
    default:
      return `Не получилось (${error.status || "нет связи"}).`;
  }
}
