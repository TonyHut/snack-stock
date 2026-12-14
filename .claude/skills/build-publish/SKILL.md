---
name: build-publish
description: Build Snack Stock into dist/ and publish it as the Claude artifact (or later GitHub Pages). Use when asked to build, deploy, publish or update the live app.
---

# Сборка и публикация

1. `npm install` (если нет `node_modules`), затем `npm run build`.
2. Проверь `dist/`: `index.html`, `ort/` (4 файла), `zx/` (2 файла).
3. Проверь в браузере: `npm run serve` → http://localhost:8080, консоль без ошибок.
4. **Артефакт Claude** (Snack Stock): публикуй файлами (publish_files) с путями
   `index.html`, `ort/<файл>`, `zx/<файл>`. Если менялся только код — достаточно `index.html`
   (режим patch, WASM-файлы остаются). Возможности артефакта `db` и `downloads` не трогать:
   от них зависят данные пользователя в облаке.
5. **GitHub Pages**: появится в следующей итерации — тогда описать здесь.
6. Публикуй только из смердженного `main`, не из ветки, если владелец не попросил иначе.
