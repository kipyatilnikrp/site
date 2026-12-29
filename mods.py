"""Собирает KIPRP-mods.zip из KIPRP.mrpack: качает моды по ссылкам из сборки и проверяет их."""
import json, hashlib, zipfile, urllib.request, os

pack = zipfile.ZipFile("KIPRP.mrpack")
index = json.loads(pack.read("modrinth.index.json"))
with zipfile.ZipFile("KIPRP-mods.tmp", "w", zipfile.ZIP_STORED) as out:
    for f in index["files"]:
        if not f["path"].startswith("mods/"):
            continue
        req = urllib.request.Request(f["downloads"][0], headers={"User-Agent": "KIPRP-site"})
        data = urllib.request.urlopen(req, timeout=120).read()
        if hashlib.sha1(data).hexdigest() != f["hashes"]["sha1"]:
            raise SystemExit("Файл повреждён: " + f["path"])
        out.writestr(f["path"].split("/")[-1], data)
    for name in pack.namelist():
        if name.startswith("overrides/mods/") and name.endswith(".jar"):
            out.writestr(name.split("/")[-1], pack.read(name))
os.replace("KIPRP-mods.tmp", "KIPRP-mods.zip")
