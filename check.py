"""Проверяет данные сайта перед публикацией. Есть ошибки: сайт не обновится, останется прежний."""
import json
import os
import re
import sys
import zipfile

errors = []


def load(path, kind):
    """Читает JSON нужного вида (list или dict). При ошибке записывает её и возвращает пустой."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        errors.append(f"{path}: файла нет")
    except json.JSONDecodeError as e:
        errors.append(f"{path}: опечатка около строки {e.lineno} ({e.msg})")
    except UnicodeDecodeError:
        errors.append(f"{path}: сохраните файл в кодировке UTF-8")
    else:
        if isinstance(data, kind):
            return data
        errors.append(f"{path}: неверное устройство файла")
    return kind()


def check_items():
    names = set()
    for section in load("items.json", list):
        for group in section["groups"]:
            for item in group["items"]:
                name = item.get("name") or "предмет без названия"
                for field in ("name", "base", "image"):
                    if not item.get(field):
                        errors.append(f"items.json: «{name}», не заполнено поле {field}")
                if item.get("image") and not os.path.isfile(item["image"]):
                    errors.append(f"items.json: «{name}», нет картинки {item['image']}")
                if name in names:
                    errors.append(f"items.json: «{name}» встречается дважды")
                names.add(name)


def check_posts():
    for post in load("posts.json", list):
        if not post.get("id") or not post.get("date"):
            errors.append(f"posts.json: у новости {post.get('id', '?')} нет id или даты")
        video = post.get("video")
        for image in post.get("images", []) + ([video] if video else []):
            if not os.path.isfile(image):  # новость без картинки читаема, публикацию не держим
                print(f"Внимание: у новости {post.get('id')} нет файла {image}")


def check_mods():
    for section in load("mods-info.json", list):
        if not section.get("title") or not isinstance(section.get("mods"), dict):
            errors.append("mods-info.json: у раздела нет title или mods")
    if not zipfile.is_zipfile("KIPRP.mrpack"):
        errors.append("KIPRP.mrpack: файл повреждён или его нет")


def check_settings():
    if os.path.exists("site.json"):  # появляется после первого сохранения в админке
        text = json.dumps(load("site.json", dict))
        for image in sorted(set(re.findall(r'"(custom/[\w.-]+)"', text))):
            if not os.path.isfile(image):  # сайт откроется и без неё, публикацию не держим
                print(f"Внимание: в site.json указан файл {image}, но файла нет")


for check in (check_items, check_posts, check_mods, check_settings):
    try:
        check()
    except (KeyError, TypeError, AttributeError) as e:
        errors.append(f"{check.__name__}: неверное устройство файла ({e!r})")

for error in errors:
    print("ОШИБКА", error)
if errors:
    sys.exit(1)
print("Данные в порядке")
