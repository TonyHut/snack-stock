// Сборка: src/ (много модулей) -> dist/ (один index.html + папки ort/ и zx/).
// Запуск: npm run build
import { build } from 'esbuild';
import { readFile, readdir, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { makeErrMap } from './errmap.mjs';

const OUT = 'dist';

// Номер версии: в GitHub Actions — короткий хэш коммита, локально — время сборки.
// Попадает в код (APP_VERSION) и в dist/version.json, чтобы приложение узнало о новой версии.
const VERSION = (process.env.GITHUB_SHA || '').slice(0, 7) || 'dev-' + Date.now();

// 1) Склеиваем все JS-модули в один скрипт (esbuild идёт по import-ам от main.js)
const js = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',          // обычный <script>, всё внутри одной функции
  target: 'es2020',
  minify: true,
  write: false,
  legalComments: 'none',
  sourcemap: 'external',   // карта «сжатый код -> исходник» для поиска места ошибки (не вклеивается, см. шаг 4)
  sourcesContent: false,
  outfile: 'dist/app.js',  // нужен esbuild для имён файлов; на диск ничего не пишется (write: false)
  define: { APP_VERSION: JSON.stringify(VERSION) }, // подставить строку вместо имени APP_VERSION
});
const code = js.outputFiles.find(f => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script');

// 2) CSS: общий app.css + все темы из src/styles/themes/ (каждая включается атрибутом data-skin)
const THEME_DIR = 'src/styles/themes';
const themeFiles = (await readdir(THEME_DIR)).filter(f => f.endsWith('.css')).sort();
const css = [await readFile('src/styles/app.css', 'utf8'),
  ...await Promise.all(themeFiles.map(f => readFile(`${THEME_DIR}/${f}`, 'utf8')))].join('\n');

// 3) Вставляем CSS и JS прямо в HTML
let html = await readFile('src/index.html', 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('В src/index.html нет строки: ' + from);
  html = html.replace(from, () => to);
};
swap('<link rel="stylesheet" href="styles/app.css">', `<style>\n${css}</style>`);
swap('<script type="module" src="main.js"></script>', `<script>\n${code}</script>`);
// С какой строки index.html начинается код (нужно, чтобы по стеку ошибки найти файл и строку)
const codeLine = html.slice(0, html.indexOf(code)).split('\n').length;
const srcMap = JSON.parse(js.outputFiles.find(f => f.path.endsWith('.map')).text);

// 4) Пишем dist/
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await writeFile(`${OUT}/index.html`, html);
await writeFile(`${OUT}/version.json`, JSON.stringify({ version: VERSION }));
await writeFile(`${OUT}/errmap.json`, JSON.stringify({ ver: VERSION, ...makeErrMap(srcMap, codeLine) })); // файл:строка для ошибок
await cp('vendor/ort', `${OUT}/ort`, { recursive: true });
await cp('vendor/zx', `${OUT}/zx`, { recursive: true });
await cp('assets/demo', `${OUT}/demo`, { recursive: true }); // фото товаров для демо-режима (?demo)
// Установка как приложение (итерация 23): манифест + иконки. Без них Chrome пишет «Это приложение нельзя установить».
await cp('src/manifest.webmanifest', `${OUT}/manifest.webmanifest`);
await cp('assets/icons', `${OUT}/icons`, { recursive: true });
// Работа без интернета (итерация 34): service worker с номером версии — новая версия = новый sw.js, браузер его обновит
await writeFile(`${OUT}/sw.js`, (await readFile('src/sw.js', 'utf8')).replace('__VERSION__', VERSION));

console.log(`Версия ${VERSION}. Готово: ${OUT}/index.html (${(html.length / 1024).toFixed(1)} KB) + ${OUT}/ort/ + ${OUT}/zx/ + ${OUT}/demo/`);
