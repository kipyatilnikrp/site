"""Добавляет версию к ссылкам на css и js: css/base.css -> css/base.css?v=1a2b3c4d.

Браузер хранит файлы 10 минут. Без версии он может показать новую страницу со старыми
стилями. Запускается только в CI перед публикацией: файлы в репозитории не меняются.
"""
import glob
import hashlib
import re

pages = glob.glob("*.html")
scripts = glob.glob("js/**/*.js", recursive=True)
styles = glob.glob("css/*.css")

digest = hashlib.sha1()
for path in sorted(scripts + styles):
    with open(path, "rb") as f:
        digest.update(f.read())
version = digest.hexdigest()[:8]

# "css/base.css" и "js/site.js" в HTML и JS, а в JS ещё и импорты "./common.js", "../common.js"
LINK = re.compile(r'"((?:css/|js/|\.{1,2}/)[\w./-]+\.(?:css|js))"')

count = 0
for path in pages + scripts:
    with open(path, encoding="utf-8", newline="") as f:
        text = f.read()
    text, found = LINK.subn(rf'"\1?v={version}"', text)
    count += found
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)

if not count:
    raise SystemExit("Не нашёл ни одной ссылки на css и js")
print(f"версия {version}, ссылок: {count}")
