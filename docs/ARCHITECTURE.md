# Архитектура

## Слои
```
src/
  main.js              точка входа: только «проводка» — соединяет всё ниже
  core/                ядро, ни от чего не зависит (кроме себя)
    config.js          константы (ключ хранилища, категории, порог «мало», пути к WASM)
    state.js           единое состояние приложения { items, logs, mode, filter, view }
    storage.js         фасад хранения: saveItem / deleteItem / saveLog → провайдеры
    utils.js           $, esc, uid, pad, monthKey
    image.js           canvas, загрузка картинки и скрипта
  providers/           «как» — подключаемые реализации внешних вещей
    storage/local.js        localStorage
    storage/claude-cloud.js облако Claude (claude.use('db')), только внутри артефакта
    storage/persist.js      просьба к браузеру не удалять данные (navigator.storage.persist)
    platform/download.js    сохранить файл (Claude downloads или обычное скачивание)
  modules/             «что» — бизнес-логика без HTML
    inventory/         остатки, изменение с историей и undo, поиск по штрихкоду, массовое добавление, guess
    order/             текст закупки, ссылка WhatsApp
    history/           события по дням
    backup/            JSON-копия и восстановление
    scanner/           чтение штрихкода (zxing WASM, ленивая загрузка)
    photo/             удаление фона (onnxruntime + u2netp), уменьшение фото
  ui/                  всё, что трогает DOM
    render.js          перерисовка шапки и открытой вкладки, переключение вкладок
    actions.js         действие «изменить остаток» = модуль + перерисовка + toast с Undo
    sheet.js toast.js pic.js clipboard.js   общие UI-кусочки
    views/             вкладки: stock, order, history, more
    sheets/            шторки: move, count, item, bulk, barcode
  styles/app.css
  index.html           разметка; при сборке сюда вклеиваются CSS и JS
vendor/                сторонние библиотеки как есть (не редактировать)
  ort/                 ONNX Runtime Web 1.30.0 + модель u2netp (base64)
  zx/                  zxing-wasm reader
scripts/build.mjs      сборка → dist/
scripts/serve.mjs      локальный сервер для dist/
.github/workflows/pages.yml  CI: сборка на каждый PR, публикация на GitHub Pages после merge в main
```

## Правило зависимостей
`ui → modules → core`, `main → всё`, `providers` подключаются в `main` и передаются в `core/storage`.
- `core` не импортирует `modules`, `ui`, `providers`.
- `modules` не трогают DOM и не импортируют `ui`.
- Провайдеры взаимозаменяемы: у всех провайдеров одного вида одинаковый интерфейс.

## Данные (не ломать!)
localStorage, ключ `snackstock.v1`: `{ items, logs }`.
- `items[id] = { id, name, cat, qty, icon, photo (data URL), cut (bool), barcode, created, upd }`
- `logs['YYYY-MM'] = [{ id, t, item, name, d (+/-), after, k: 'in'|'out'|'count' }]`
Облако Claude: документы `items/<id>` и `log/<YYYY-MM>` = `{ entries: [...] }`.
Backup: `{ app: 'snack-stock', v: 1, at, items, logs }`.
Меняешь формат → добавь миграцию и подними версию.

## Где что работает
Код один, а возможности зависят от того, где открыт сайт. Провайдеры сами проверяют,
есть ли нужная возможность (feature detection), и тихо отключаются, если нет:
| | Артефакт Claude | GitHub Pages / обычный браузер |
|---|---|---|
| localStorage | да | да |
| облако Claude (`claude.use('db')`) | да | нет → только телефон |
| скачивание backup | `claude.use('downloads')` | обычная ссылка-скачивание |

## Сборка
esbuild собирает `src/main.js` со всеми import-ами в один IIFE-скрипт и вклеивает его и CSS
в `index.html`. WASM-библиотеки (~20 МБ) не вклеиваются, а копируются рядом: `dist/ort/`, `dist/zx/`,
и грузятся только когда нужны (первое сканирование / первое фото).

## Как добавить функционал
См. `.claude/skills/new-module/SKILL.md`.
