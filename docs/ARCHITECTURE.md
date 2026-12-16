# Архитектура

## Слои
```
src/
  main.js              точка входа: только «проводка» — соединяет всё ниже
  core/                ядро, ни от чего не зависит (кроме себя)
    config.js          константы (ключ хранилища, категории, порог «мало», количество заказа по умолчанию, пути к WASM)
    state.js           единое состояние приложения { items, logs, mode, filter, view, kitchen, kFilter, histOf }
    storage.js         фасад хранения → провайдеры: saveItem / deleteItem, bumpItem («прибавь d»), setItemQty (пересчёт),
                       addEvent / removeEvent (одно событие истории), uploadEvents; кухня — то же с Kitchen в имени
                       (свой локальный ключ, свои коллекции в облаке). STOCK_COLLS / KITCHEN_COLLS — имена коллекций
    utils.js           $, esc, uid, pad, monthKey
    utils.js: hasPhoto — можно ли показать фото товара (data URL или фото примера demo/*.jpg)
    demo.js            DEMO = открыто ли по ссылке с ?demo (одно место, где это решается)
    image.js           canvas, загрузка картинки и скрипта
    errors.js          ядро ошибок: report(ошибка, { code, msg, quiet }) -> запись -> подписчики (onReport); каталог кодов CODES
  providers/           «как» — подключаемые реализации внешних вещей
    storage/memory.js       «память» для демо: load() отдаёт пример, save() ничего не делает
    storage/local.js        localStorage (ключ и список полей задаются: склад — items/logs, кухня — fridges/items/logs)
    storage/cloud-sync.js   общая синхронизация с облаком документов (запись, подписка, upload при пустом облаке);
                            listen(коллекция, …) — общий кусок, им же слушается кухня
    storage/claude-cloud.js облако Claude (claude.use('db')), только внутри артефакта
    firebase/app.js         подключение к Firebase по конфигу из core/config.js (+ эмуляторы на localhost/?emu)
    firebase/auth.js        вход: email + пароль
    firebase/store.js       база Firestore: склад (свой или чужой по приглашению) + адаптер под cloud-sync
    firebase/team.js        команда: users/{uid}, приглашения, вступить, роли, убрать, уйти, переименовать склад
    storage/flags.js        отметки «уже сделано на этом телефоне» (snackstock.done.*): перенос истории — один раз;
                            snackstock.ws — какой склад сейчас лежит на телефоне
    storage/persist.js      просьба к браузеру не удалять данные (navigator.storage.persist)
    product-info/openfoodfacts.js  справочник товаров: штрихкод -> название, тип, фото (Open Food Facts)
    platform/download.js    сохранить файл (Claude downloads или обычное скачивание)
    platform/network.js     есть ли интернет (события online/offline)
    platform/updates.js     есть ли на сайте новая версия (version.json в обход кэша)
    platform/camera.js      камера: разрешение сайта (permissions.query), запрос доступа (getUserMedia), встроенный браузер мессенджера
    platform/share.js       «Поделиться» файлами (Web Share API), запасной вариант — скачать
    platform/global-errors.js  ловушка непойманных ошибок: window 'error' и 'unhandledrejection'
    platform/errmap.js      скачать dist/errmap.json (один раз, только когда случилась ошибка)
    errors/local-log.js     журнал ошибок на телефоне (snackstock.errors, последние 30; в демо — только память)
    errors/firestore-log.js журнал ошибок в базе: workspaces/{wsId}/errors/{id}. Тот же интерфейс add/list/clear —
                            можно заменить на Sentry, ничего больше не трогая
  modules/             «что» — бизнес-логика без HTML
    inventory/         остатки, изменение с историей и undo, поиск по штрихкоду, массовое добавление, guess
    order/             текст закупки, ссылка WhatsApp, сортировка «меньше → выше», раскладка по фото (photoGroups);
                       card.js — коллаж до 4 карточек (фото + название + «× N») на canvas → файл JPEG
    history/           события по дням; sync.js — история из облачных событий (mergeEvents), перенос старой (missingEntries)
    backup/            JSON-копия и восстановление
    machines/          список автоматов и автомат по умолчанию (пока один, из config.js)
    restock/           «загрузка автомата»: список что беру (сохраняется в snackstock.run), списать всё разом с Undo
    scanner/           чтение штрихкода (zxing WASM, ленивая загрузка); readBarcode -> { code, why }, каждая неудача
                       пишется в журнал ошибок (ERR-SCAN-01..04: не прочитал / не загрузилась библиотека / не открылось фото / не нашёл)
    photo/             удаление фона (onnxruntime + u2netp), уменьшение фото
    fx/                физика конфетти (частицы, гравитация) — только числа, без DOM
    kitchen/           кухня: холодильники, продукты в них, +/− с историей (кто изменил — поле by) и Undo, заказ по умолчанию
    demo/              пример данных для демо-режима (склад, кухня, история) — тот же формат, что настоящие данные
    errors/            where.js — стек -> «src/файл.js:строка» по таблице errmap.json;
                       journal.js — журнал: место в коде, телефон, облако (досылает то, что было до входа), список для More
    team/              роли: canEdit, myRole/canEditNow/isOwnerNow, membersList, normalizeEmail/validEmail, actor (кто изменил)
    theme/             список тем (id, название, цвет статус-бара, цвета конфетти) и выбранная тема (snackstock.theme)
  ui/                  всё, что трогает DOM
    render.js          перерисовка шапки и открытой вкладки, переключение вкладок
    actions.js         действие «изменить остаток» = модуль + перерисовка + toast с Undo
    sheet.js toast.js pic.js clipboard.js   общие UI-кусочки; sheet.js: onSheetRefresh — открытая шторка обновляется при render()
    fx.js              анимации: прыжок цифры (все элементы с data-qty="<id>"), конфетти (canvas), волна карточек; уважает prefers-reduced-motion
    updater.js         автообновление: при открытии и возврате на экран; если человек что-то вводит — кнопка Update
    theme.js           применяет тему: <html data-skin="…"> + meta theme-color; карточка выбора темы в More
    photo-field.js     поле «фото товара» (снимок → без фона, Clean/Original) — общее для шторок склада и кухни
    account-badge.js   значок аккаунта в шапке: буква email + точка онлайн/офлайн, ведёт в More
    enable.js          setEnabled(кнопка, да/нет) — выключить кнопку или ссылку-кнопку (класс .off); guardOff — гасит нажатие
    error-popup.js     красный попап ошибки (текст + код · место), тап -> шторка с подробностями и «Copy details»
    views/team.js      карточка Team в More: участники и роли, приглашение по email, Join/No, переключение складов, выйти
    views/             вкладки: stock, kitchen, order, history (переключатель Stock / Kitchen), more (+ account — карточка входа в More,
                       errors — карточка Errors в More)
    sheets/            шторки: move (шторка товара: быстрые −/+ и счётчик), count, item, bulk, barcode, restock (Take to machine);
                       camera-help (шторка «камера не открылась»: мессенджер, Allow camera, где включить, ввести цифры;
                       guardScan — сторож кнопки Scan: запрещено -> сразу шторка; камера не открылась за 1,5 с -> запрос доступа);
                       кухня: kitchen-move (продукт: −/+, Bought/Used, точное количество), kitchen-item (новый/правка),
                       kitchen-order (список закупки: текст или фото-коллажи), kitchen-scan, fridge (добавить/переименовать/удалить)
  styles/app.css       общий CSS; все цвета — переменные (--bg, --ink, --yel, --top, --btn…), это тема Classic
  styles/themes/*.css  остальные темы: меняют переменные и немного формы под :root[data-skin=<id>]
  index.html           разметка; при сборке сюда вклеиваются CSS и JS
  manifest.webmanifest «паспорт» приложения для установки на экран (имя, иконки, display: standalone), копируется в dist/
vendor/                сторонние библиотеки как есть (не редактировать)
  ort/                 ONNX Runtime Web 1.30.0 + модель u2netp (base64)
  zx/                  zxing-wasm reader
assets/icons/         иконка приложения: icon.svg (исходник) + PNG 180/192/512 (сделаны из SVG; поменял SVG — пересними PNG)
assets/demo/           фото товаров для демо (Open Food Facts, PNG без фона), при сборке → dist/demo/; источник — README.md в папке
scripts/build.mjs      сборка → dist/
scripts/errmap.mjs     из source map делает dist/errmap.json (сжатый код -> файл:строка)
scripts/serve.mjs      локальный сервер для dist/
firestore.rules        правила доступа и проверка данных в базе (публикуются вручную в Firebase Console)
test/                  автотесты: *.test.js — модули (npm test), rules/ — правила базы на эмуляторе (npm run test:rules)
firebase.json          настройки локальных эмуляторов Firebase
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
- `logs['YYYY-MM'] = [{ id, t, item, name, d (+/-), after, k: 'in'|'out'|'count', machine? }]`
  `machine` (с итерации 7) — id автомата из `MACHINES` в config.js; есть у каждого `out`. У старых записей его нет.
- `snackstock.theme` (отдельный ключ, только телефон) — id выбранной темы: `classic` | `bright` | `minimal`.
- `snackstock.errors` (с итерации 20, только телефон) — последние 30 ошибок `[{ id, t, code, msg, tech, stack, where, screen, user, uid, ua, ver, sent? }]`.
- `snackstock.run` (отдельный ключ, только телефон) — незавершённая загрузка автомата `{ machine, lines: { itemId: n } }`.
- `snackstock.kitchen` (с итерации 15) — кухня, отдельно от склада, поэтому `snackstock.v1` не менялся и миграция не нужна:
  `{ fridges, items, logs }`
  - `fridges[id] = { id, name, created }`. Первый холодильник всегда `f1` («Fridge 1»), создаётся с первым продуктом.
  - `items[id] = { id, name, fridge, qty, icon, photo, cut, barcode, created, upd }` — как товар склада, но вместо `cat` — `fridge`.
  - `logs['YYYY-MM'] = [{ id, t, item, name, fridge, d, after, k: 'in'|'out'|'count', by? }]`,
    `by = { uid, name }` — кто изменил (есть, если человек вошёл). Нужен для ролей в следующей итерации.
Облако Claude: документы `items/<id>` и `events/<id>` (событие истории); кухня — `kitchen/<id>`, `fridges/<id>`, `kevents/<id>`.
До итерации 24 история была `log/<YYYY-MM>` / `klog/<YYYY-MM>` = `{ entries: [...] }` — теперь только читается один раз для переноса.
Backup: `{ app: 'snack-stock', v: 1, at, items, logs, kitchen? }`. `kitchen` есть с итерации 15; в старых копиях его нет —
тогда при восстановлении кухня не трогается.
Меняешь формат → добавь миграцию и подними версию.

Firestore (тот же формат товаров и истории, плюс склад сверху — под будущие роли):
```
workspaces/{wsId}                 { name, owner, members: { uid: 'owner'|'editor'|'viewer' }, names: { uid: email }, created }
invites/{wsId}:{email}            { ws, wsName, email, role: 'editor'|'viewer', by, created } — приглашение (итерация 27)
users/{uid}                       { current: wsId, spaces: { wsId: название } } — какой склад открыт, в каких состоит
workspaces/{wsId}/items/{itemId}  товар
workspaces/{wsId}/events/{id}     событие истории склада (с итерации 24), поля как в logs
workspaces/{wsId}/log/{YYYY-MM}   { entries: [...] } — старая история, только для переноса
workspaces/{wsId}/kitchen/{id}    продукт кухни
workspaces/{wsId}/fridges/{id}    холодильник
workspaces/{wsId}/kevents/{id}    событие истории кухни (с итерации 24)
workspaces/{wsId}/klog/{YYYY-MM}  { entries: [...] } — старая история кухни, только для переноса
workspaces/{wsId}/errors/{id}     ошибка { id, t, code, msg, tech, stack, where, screen, user, uid, ua, ver }
```
Кухня лежит в своих коллекциях, чтобы потом выдать права отдельно (например, повару — только кухню).
Сейчас у каждого пользователя один личный склад: `wsId = uid`. Права проверяет сервер по `firestore.rules`:
читать — участники склада; менять товары — owner и editor; менять склад (участников) — только owner;
создать можно только свой склад и только себя владельцем.

Команда (итерация 27):
- Свой склад у каждого: `wsId = uid`. По приглашению человек состоит и в чужих (`users/{uid}.spaces`), открыт один
  (`current`). На телефоне лежат данные только открытого склада: при переключении они заменяются данными из базы.
- Приглашение по email: владелец создаёт `invites/{wsId}:{email}`. Приглашённый входит с этим email,
  **подтверждает его** (письмо от Firebase) — иначе любой мог бы зарегистрироваться с чужим email и забрать приглашение —
  и жмёт Join: добавляет себя в `members` с ролью из приглашения (правила сверяют роль с приглашением).
- Роли меняет и людей убирает только владелец; владелец всегда остаётся владельцем. Участник может уйти сам.
- Viewer: `<html data-role="viewer">` — CSS прячет кнопки, которые меняют данные; шторки не открываются; база не даст записать.
- Коды ошибок (`ERR-…` и место в коде) видит только владелец (`showTech`). Ошибки участников пишутся в журнал
  открытого склада — владелец видит их в More → Errors.
- В истории склада и кухни — `by` (кто изменил); на складе показывается, если людей больше одного.

Проверка данных (итерация 25) — тоже на сервере, в `firestore.rules`:
- товар / продукт кухни: только знакомые поля (`id, name, cat, qty, icon, photo, cut, barcode, created, upd, fridge`),
  имя 1–120 символов, `qty` — целое ≥ 0 (поэтому «прибавь −1» ниже нуля база не примет), фото до ~400 КБ;
- холодильник: `id, name, created`;
- событие истории: знакомые поля, `k` ∈ in/out/count, id = имя документа. **Историю нельзя переписать**:
  повторная запись разрешена, только если ничего не меняется; удалить можно только событие моложе 15 минут (Undo);
- старая история `log` / `klog` — только чтение (для переноса).
Новое поле в товаре или событии = добавь его и в `validItem` / `validEvent` в `firestore.rules`, иначе база его не примет.
Тесты правил: `test/rules/` (`npm run test:rules`, эмулятор).

## Ошибки
```
ошибка -> core/errors.js report() -> подписчики:
            ui/error-popup.js            попап (если не quiet)
            modules/errors/journal.js    место в коде -> журнал телефона -> журнал в базе (если вошёл)
```
- Непойманные ошибки ловит `providers/platform/global-errors.js` (коды `ERR-JS-01`, `ERR-JS-02`).
  Известные места сообщают сами: `report(e, { code: 'ERR-SAVE-01' })`. Новый код — добавь в `CODES` в `core/errors.js`
  (код + простой текст) и ставь его рядом с местом ошибки, чтобы находился поиском.
- Камера: кнопка Scan — это `<input type="file" capture>`, камеру открывает сам браузер. Если он её не открыл,
  наш код об этом не узнаёт (события нет). Поэтому `guardScan` смотрит: если страница за 1,5 с не ушла в фон
  (нет `blur` / `visibilitychange`), камера не открылась (`ERR-CAM-04`) -> сами просим доступ (`getUserMedia`),
  отказ — `ERR-CAM-01`, нет камеры — `ERR-CAM-03`; известный запрет — `ERR-CAM-02`. Полоска `#inAppBar` — для мессенджеров.
- `quiet: true` — только в журнал, без попапа (когда на экране и так понятно, что не вышло).
- Одна и та же ошибка не повторяется чаще раза в 10 с; в базу — не больше 20 записей за запуск.
- Место в коде: в браузере работает один сжатый скрипт. `scripts/build.mjs` берёт source map от esbuild и
  `scripts/errmap.mjs` сжимает её в `dist/errmap.json` (~30 КБ; только наши файлы, Firebase = «чужое»).
  Приложение качает её только при ошибке; версия таблицы должна совпасть с версией кода.
- Права в базе: записать ошибку может любой участник склада, читать и чистить — только owner (`firestore.rules`).
- Коды видит владелец. Сейчас это все, кроме демо (`showTech()` в `ui/error-popup.js`); роли решат это потом.

## Демо-режим (`?demo`)
Ссылка `https://tonyhut.github.io/snack-stock/?demo` — показать приложение как макет. `main.js` видит `DEMO`
и подключает `providers/storage/memory.js` с примером из `modules/demo/sample.js` вместо localStorage, облако и вход
не запускаются. В демо не пишутся и отдельные ключи: тема (`snackstock.theme`) и загрузка автомата (`snackstock.run`).
Настоящие данные на том же телефоне не трогаются. Перезагрузка = пример с начала (автообновление сохраняет `?demo` в адресе).

## Где что работает
Код один, а возможности зависят от того, где открыт сайт. Провайдеры сами проверяют,
есть ли нужная возможность (feature detection), и тихо отключаются, если нет:
| | Артефакт Claude | GitHub Pages / обычный браузер |
|---|---|---|
| localStorage | да | да |
| облако Claude (`claude.use('db')`) | да | нет → только телефон |
| скачивание backup | `claude.use('downloads')` | обычная ссылка-скачивание |
| Firebase (вход + база) | нет (там своё облако) | да, если задан `FIREBASE` в config.js и человек вошёл |

## Синхронизация с облаком
`main.js` выбирает облако: внутри артефакта — облако Claude, иначе после входа — Firebase.
Оба подключаются через `providers/storage/cloud-sync.js` (паттерн «адаптер»): облако должно уметь
`doc(path).set/delete`, по желанию `doc(path).patch(поля, inc)`, и `collection(name, { since }).onSnapshot`.
Поэтому новое облако = новый адаптер, а логика та же.
- Всегда пишем и в localStorage, и в облако. Офлайн — Firestore копит изменения и досылает сам.
- Первый вход, а облако пустое → товары с телефона заливаются в облако.
- Облако не пустое → облако главнее, телефон получает его данные.
- Выход → данные с телефона стираются (они остаются в аккаунте).

### Работа вдвоём (итерация 24)
Раньше два человека затирали друг друга: остаток уходил готовым числом («стало 9»), а история месяца — целым списком.
- **Количество** — `patch` с `inc: { qty: d }` → в Firestore `increment(d)`: сервер сам складывает правки.
  Двое офлайн списали по 1 из 10 → после связи 8 (проверено на эмуляторе). Пересчёт полки (`count`) — точное число.
  Правка товара (название, фото, штрихкод) отправляет всё, кроме `qty`. Облако без `patch` (Claude) — пишем целиком, как раньше.
- **История** — событие = документ `events/<id>`. Undo = удалить этот документ. Ничего не перезаписывается.
- При открытии слушаем события за `HISTORY_SYNC_DAYS` (92) дней (`where t >= since`): иначе каждый запуск читал бы
  всю историю за годы, а за чтения Firebase берёт деньги. Старше — остаётся на телефоне (`mergeEvents`).
- **Перенос**: один раз на телефон и склад (`snackstock.done.events.<uid>`) — все события с телефона + старые
  `log/<месяц>` → отдельные документы. Повтор безопасен (id события = id документа).
- Backup → Restore заливает события копии; события из облака, которых нет в копии, остаются.

## Сборка
esbuild собирает `src/main.js` со всеми import-ами в один IIFE-скрипт и вклеивает его и CSS
(`app.css` + все файлы `styles/themes/*.css` подряд)
в `index.html`. WASM-библиотеки (~20 МБ) не вклеиваются, а копируются рядом: `dist/ort/`, `dist/zx/`,
и грузятся только когда нужны (первое сканирование / первое фото).

## Установка как приложение (итерация 23)
Chrome показывает «Установить», если у сайта есть манифест (`src/manifest.webmanifest`: имя, `start_url`, `display`,
иконки 192 и 512) и он открыт по HTTPS. Service worker не нужен (Chrome убрал это требование), и мы его специально
не добавляем: он кэширует файлы и мешал бы нашему автообновлению. iPhone манифест для установки не использует:
там Share → «На экран Домой», иконка — `apple-touch-icon` (180 px).

## Версии и обновление
`scripts/build.mjs` ставит номер версии (в CI — короткий хэш коммита) в код (`APP_VERSION`) и в `dist/version.json`.
Приложение сравнивает их при открытии и при каждом возврате на экран (`visibilitychange`, `pageshow`).
Новая версия → перезагрузка на `?v=<версия>` (новый адрес = браузер не берёт старую копию из кэша).
Нужно в первую очередь для иконки на экране «Домой» на iPhone: она часто не перезагружает страницу, а «будит» старую.

## Как добавить функционал
См. `.claude/skills/new-module/SKILL.md`.
