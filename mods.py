"""Из KIPRP.mrpack собирает KIPRP-mods.zip, список модов mods.json и значки в mod-icons/.

Русские описания, разделы и порядок модов лежат в mods-info.json.
Мод, которого там нет, попадёт в «Другие» (или в библиотеки) с описанием автора.
"""
import hashlib
import io
import json
import os
import urllib.request
import zipfile

PACK = "KIPRP.mrpack"
OTHER = "Другие"
LIBRARIES = "Библиотеки (нужны другим модам)"

with open("mods-info.json", encoding="utf-8") as f:
    SECTIONS = json.load(f)
SECTION_ORDER = [s["title"] for s in SECTIONS]
KNOWN = {mod: (s["title"], text) for s in SECTIONS for mod, text in s["mods"].items()}
MOD_ORDER = list(KNOWN)


def pack_jars():
    """Отдаёт (имя, содержимое) каждого мода: скачанного по ссылке и вложенного в сборку."""
    with zipfile.ZipFile(PACK) as pack:
        for f in json.loads(pack.read("modrinth.index.json"))["files"]:
            if f["path"].startswith("mods/") and f["path"].endswith(".jar"):
                yield os.path.basename(f["path"]), download(f)
        for name in pack.namelist():
            if name.startswith("overrides/mods/") and name.endswith(".jar"):
                yield os.path.basename(name), pack.read(name)


def download(f):
    req = urllib.request.Request(f["downloads"][0], headers={"User-Agent": "KIPRP-site"})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read()
    if hashlib.sha1(data).hexdigest() != f["hashes"]["sha1"]:
        raise SystemExit("Файл повреждён: " + f["path"])
    return data


def save_icon(jar, meta):
    icon = meta.get("icon")
    if isinstance(icon, dict):  # {"16": "...", "128": "..."}: берём самый большой
        icon = icon[max(icon, key=int)]
    if not icon:
        return ""
    try:
        data = jar.read(icon.removeprefix("./").lstrip("/"))
    except KeyError:
        return ""
    path = "mod-icons/%s.png" % meta["id"]
    with open(path, "wb") as f:
        f.write(data)
    return path


def describe(data):
    """Читает fabric.mod.json и возвращает (id, запись для mods.json)."""
    jar = zipfile.ZipFile(io.BytesIO(data))
    meta = json.loads(jar.read("fabric.mod.json").decode("utf-8", "replace"), strict=False)
    mod = meta["id"]
    badges = meta.get("custom", {}).get("modmenu", {}).get("badges", [])
    default = (LIBRARIES if "library" in badges else OTHER, meta.get("description", ""))
    section, text = KNOWN.get(mod, default)
    return mod, {
        "name": meta.get("name", mod),
        "version": meta.get("version", ""),
        "section": section,
        "description": text,
        "icon": save_icon(jar, meta),
        "sha1": hashlib.sha1(data).hexdigest(),
    }


def sort_key(item):
    mod, info = item
    known = MOD_ORDER.index(mod) if mod in KNOWN else len(MOD_ORDER)
    return SECTION_ORDER.index(info["section"]), known, info["name"].lower()


def main():
    os.makedirs("mod-icons", exist_ok=True)
    mods = {}
    with zipfile.ZipFile("KIPRP-mods.tmp", "w", zipfile.ZIP_STORED) as out:
        for name, data in pack_jars():
            out.writestr(name, data)
            try:
                mod, info = describe(data)
                mods[mod] = info
            except Exception as e:
                print("нет описания у", name, e)
    os.replace("KIPRP-mods.tmp", "KIPRP-mods.zip")
    with open("mods.json", "w", encoding="utf-8") as f:
        json.dump(dict(sorted(mods.items(), key=sort_key)), f, ensure_ascii=False)
    print("модов:", len(mods))


if __name__ == "__main__":
    main()
