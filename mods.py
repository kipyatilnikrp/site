"""Из KIPRP.mrpack собирает KIPRP-mods.zip, список модов mods.json и их значки."""
import io, json, hashlib, zipfile, urllib.request, os

RU=dict([
('sodium','Главный ускоритель графики: заметно больше FPS.'),('sodium-extra','Дополнительные настройки графики для Sodium: можно отключать лишние эффекты.'),
('entityculling','Не рисует мобов и сундуки, которых не видно за стенами.'),('ferritecore','Уменьшает расход оперативной памяти.'),
('rrls','Ресурспаки перезагружаются в фоне, без долгого красного экрана.'),('notenoughcrashes','При вылете возвращает в меню и показывает, какой мод виноват.'),
('voicechat','Голосовой чат: игроков рядом слышно прямо в игре.'),('voicechat-names','Подписи с именами участников вашей группы в голосовом чате.'),
('voicemessages','Голосовые сообщения прямо в чате.'),('chat_heads','Головы игроков рядом с их сообщениями в чате.'),
('emotecraft','Эмоции и танцы для персонажа.'),('headpats','Можно погладить другого игрока по голове.'),
('dreamdisplays','Экраны внутри игры, на которых можно смотреть видео.'),
('iris','Поддержка шейдеров.'),('entity_texture_features','Разные и особые текстуры мобов из ресурспаков.'),('entity_model_features','Особые 3D-модели мобов из ресурспаков.'),('extra_entity_features','Дополнительные возможности для моделей из Entity Model Features.'),
('xaerominimap','Мини-карта в углу экрана.'),('xaeroworldmap','Большая карта мира, которая заполняется по мере исследования.'),
('locator-heads','Головы игроков вместо точек на полоске поиска игроков.'),('locator_lodestones','Показывает магнетиты на полоске поиска игроков.'),
('appleskin','Показывает, сколько голода и насыщения даст еда.'),('apple-skin-fix','Исправляет индикатор насыщения AppleSkin после выпада копьём.'),
('shulkerboxtooltip','Содержимое шалкера видно при наведении.'),('simpleshulkerpreview','Значок на шалкере показывает, что лежит внутри.'),
('bettermounthud','Удобный интерфейс, когда едете верхом.'),('bettersavedhotbars','Удобная работа с сохранёнными панелями предметов в творческом режиме.'),
('centered-crosshair','Ставит прицел точно по центру экрана.'),('smoothscroll','Плавная прокрутка списков и меню.'),
('zoomify','Приближение камеры, как в бинокле.'),('modmenu','Список модов и их настройки в меню игры.'),
('multi_lang_seach','Поиск предметов сразу на нескольких языках.'),('languagereload','Быстрая смена языка и запасные языки.'),
('fabric-api','Основа, без которой большинство модов не запустится.'),('fabric-language-kotlin','Нужен модам, написанным на Kotlin.'),
('yet_another_config_lib_v3','Окна настроек для других модов.'),('cicada','Служебная библиотека для других модов.'),
('placeholder-api','Служебная библиотека для текстовых подстановок.'),('pneumonocore','Служебная библиотека модов автора Pneumono.'),
('bendable_cuboids','Библиотека сгибающихся частей модели, нужна для анимаций.'),('player_animation_library','Библиотека анимаций игрока, нужна для эмоций.')])
GROUP = {i: title for title, ids in [('Производительность','sodium sodium-extra entityculling ferritecore rrls notenoughcrashes'),
('Общение','voicechat voicechat-names voicemessages chat_heads emotecraft headpats dreamdisplays'),
('Графика','iris entity_texture_features entity_model_features extra_entity_features'),
('Карты и поиск игроков','xaerominimap xaeroworldmap locator-heads locator_lodestones'),
('Удобства','appleskin apple-skin-fix shulkerboxtooltip simpleshulkerpreview bettermounthud bettersavedhotbars centered-crosshair smoothscroll zoomify modmenu multi_lang_seach languagereload'),
('Библиотеки (нужны другим модам)','fabric-api fabric-language-kotlin yet_another_config_lib_v3 cicada placeholder-api pneumonocore bendable_cuboids player_animation_library')] for i in ids.split()}


def info(data):
    jar = zipfile.ZipFile(io.BytesIO(data))
    meta = json.loads(jar.read("fabric.mod.json").decode("utf-8", "replace"), strict=False)
    mid = meta["id"]
    icon = meta.get("icon")
    if isinstance(icon, dict):
        icon = icon[max(icon, key=int)]
    path = ""
    if icon:
        try:
            path = "mod-icons/%s.png" % mid
            with open(path, "wb") as f:
                f.write(jar.read(icon.removeprefix("./").lstrip("/")))
        except KeyError:
            path = ""
    badges = meta.get("custom", {}).get("modmenu", {}).get("badges", [])
    group = GROUP.get(mid) or ("Библиотеки (нужны другим модам)" if "library" in badges else "Другие")
    return mid, {"n": meta.get("name", mid), "v": meta.get("version", ""), "g": group,
                 "d": RU.get(mid) or meta.get("description", ""), "i": path, "h": hashlib.sha1(data).hexdigest()}


def main():
    pack = zipfile.ZipFile("KIPRP.mrpack")
    index = json.loads(pack.read("modrinth.index.json"))
    os.makedirs("mod-icons", exist_ok=True)
    mods = {}
    with zipfile.ZipFile("KIPRP-mods.tmp", "w", zipfile.ZIP_STORED) as out:
        def add(name, data):
            out.writestr(name, data)
            try:
                mid, m = info(data)
                mods[mid] = m
            except Exception as e:
                print("нет описания у", name, e)
        for f in index["files"]:
            if not f["path"].startswith("mods/") or not f["path"].endswith(".jar"):
                continue
            req = urllib.request.Request(f["downloads"][0], headers={"User-Agent": "KIPRP-site"})
            data = urllib.request.urlopen(req, timeout=120).read()
            if hashlib.sha1(data).hexdigest() != f["hashes"]["sha1"]:
                raise SystemExit("Файл повреждён: " + f["path"])
            add(f["path"].split("/")[-1], data)
        for name in pack.namelist():
            if name.startswith("overrides/mods/") and name.endswith(".jar"):
                add(name.split("/")[-1], pack.read(name))
    os.replace("KIPRP-mods.tmp", "KIPRP-mods.zip")
    with open("mods.json", "w", encoding="utf-8") as f:
        json.dump(mods, f, ensure_ascii=False)
    print("модов:", len(mods))


main()
