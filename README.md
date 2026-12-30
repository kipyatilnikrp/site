# Кипятильник

Сайт сервера: обычные HTML, CSS и JS без сборщика. Публикует GitHub Actions
(`.github/workflows/site.yml`) при каждом изменении `main` и каждые 10 минут.

## Что где менять

| Что | Где |
|---|---|
| Новости | канал https://t.me/dlasyta или `admin.html` |
| Предметы ресурспака | `items.json` + картинка в `items/` |
| Состав сборки | `KIPRP.mrpack` (можно заменить в `admin.html`) |
| Русские описания, разделы и порядок модов | `mods-info.json` |
| Цвета и общий вид | `css/base.css`, остальное в `css/<страница>.css` |
| Снег и пузыри | `js/effects.js` |
| Репозиторий, куда пишет админка | `REPO` в `js/admin/github.js` |

`mods.json`, `mod-icons/`, `KIPRP-mods.zip` и `news.json` создаются в CI, в git их нет.

## Запуск у себя

    python check.py
    python mods.py
    python news.py
    python -m http.server

Открыть http://localhost:8000. Без сервера, двойным щелчком, страницы не заработают.

Форматирование: `npx prettier@3 --write "*.html" "css/*.css" "js/**/*.js"`.

## Откат

Состояние до переделки: тег `backup-2026-12-30`.
Отменить слияние: `git revert -m 1 <коммит слияния>`.
