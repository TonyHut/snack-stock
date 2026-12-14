// Настройки приложения в одном месте. Меняешь число здесь — меняется везде.
export const STORAGE_KEY = 'snackstock.v1'; // ключ в localStorage, НЕ менять: там данные пользователей
export const CATS = ['Snack', 'Drink', 'Other'];
export const LOW_STOCK = 6; // столько или меньше = «заканчивается»

// Папки с тяжёлыми библиотеками (WASM), лежат рядом с index.html
export const ASSETS = { ort: 'ort/', zx: 'zx/' };

// Firebase (база данных + вход). Эти значения не секретные: они видны в коде любого сайта.
// Базу защищают правила доступа в firestore.rules. null = Firebase выключен.
export const FIREBASE = null;
