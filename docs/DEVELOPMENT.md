# Разработка

## Процесс
1. Задача → обсудить спорные моменты.
2. Ветка `iter-N-коротко` от свежего `main`.
3. Код + документация + запись в `docs/LEARNING.md`.
4. `npm run build` и проверка в браузере (`npm run serve`).
5. Pull Request с разделом «Что и почему». Сборка в GitHub Actions должна быть зелёной. Владелец мерджит → ветка удаляется → следующая итерация.

## Сборка
```bash
npm install
npm run build    # dist/index.html + dist/ort/ + dist/zx/
npm run serve    # http://localhost:8080 (PORT=xxxx для другого порта)
```

## Firebase
- Проект Firebase: `snack-stock-th` (владелец Tonny). Конфиг — `FIREBASE` в `src/core/config.js` (не секрет). `null` = вход и база выключены.
- Правила доступа — `firestore.rules`. После изменения: Firebase Console → Firestore Database → Rules →
  вставить файл → **Publish**. Без этого сайт с новыми правилами работать не будет.
- В Authentication → Settings → Authorized domains должен быть `tonyhut.github.io`.
- Локальная проверка без настоящей базы (нужна Java 21+):
  `npm run emulators` в одном терминале, `npm run build && npm run serve` в другом,
  открыть http://localhost:8080/?emu — приложение подключится к эмуляторам (проект `demo-snack-stock`).
  С `?emu` приложение подменяет projectId на `demo-snack-stock` и в настоящую базу не пишет.

## Проверка перед PR
Ручной сценарий (пока нет автотестов): добавить товар, +/−, Undo, точное количество,
Order (текст и ссылка WhatsApp), History, Bulk add, Backup → Restore, скан фото со штрихкодом,
фото товара (фон удаляется, переключатель Clean/Original).
Kitchen: добавить холодильник, продукт в нём, −/+ и Undo, точное количество, Kitchen shopping list (текст и фото),
History → Kitchen, перезагрузка (кухня на месте), склад при этом не изменился.
Демо: открыть `/?demo` — пример виден, изменения работают, в localStorage ничего не появилось, запросов к Firebase нет.
С базой: регистрация, вход на втором устройстве (видны те же товары), изменение на одном видно на другом,
работа без интернета и досинхронизация, выход (телефон очищается, в базе всё остаётся),
чужой пользователь не видит чужой склад.
Ошибки: в консоли браузера выполнить `setTimeout(() => null.x)` — красный попап `ERR-JS-01`, тап — подробности,
карточка Errors в More. Место в коде (`файл.js:строка`) видно только для ошибок из нашего кода.
В консоли браузера не должно быть ошибок.

## Публикация
- **Артефакт Claude**: опубликовать `dist/index.html` + все файлы `dist/ort/*`, `dist/zx/*`
  с теми же путями (см. `.claude/skills/build-publish`). Объявленные возможности артефакта: `db`, `downloads`.
- **GitHub Pages** (основной адрес https://tonyhut.github.io/snack-stock/): ничего делать руками не нужно.
  `.github/workflows/pages.yml` на каждый PR собирает проект (проверка), а после merge в `main`
  собирает и публикует `dist/`. Ход публикации — вкладка **Actions** в репозитории.
  Однократная настройка (уже сделана владельцем): Settings → Pages → Source: **GitHub Actions**.

## Обновление библиотек в vendor/
Заменить файлы целиком, обновить версию в `docs/ARCHITECTURE.md`, проверить скан и фото.
