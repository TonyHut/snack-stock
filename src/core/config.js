// Настройки приложения в одном месте. Меняешь число здесь — меняется везде.
export const STORAGE_KEY = 'snackstock.v1'; // ключ в localStorage, НЕ менять: там данные пользователей
export const CATS = ['Snack', 'Drink', 'Other'];
export const LOW_STOCK = 6; // столько или меньше = «заканчивается»

// Заказ: столько или меньше = поднимаем наверх и подставляем количество по умолчанию
export const ORDER_LOW = 10;
export const ORDER_DEFAULT = 10; // сколько дозаказать по умолчанию (только там, где ≤ ORDER_LOW)

// Папки с тяжёлыми библиотеками (WASM), лежат рядом с index.html
export const ASSETS = { ort: 'ort/', zx: 'zx/' };

// Firebase (база данных + вход). Эти значения не секретные: они видны в коде любого сайта.
// Базу защищают правила доступа в firestore.rules. null = Firebase выключен.
export const FIREBASE = {
  apiKey: 'AIzaSyAZ-4EzWV1YHfzvyolls4vDj0pYli2AhDc',
  authDomain: 'snack-stock-th.firebaseapp.com',
  projectId: 'snack-stock-th',
  storageBucket: 'snack-stock-th.firebasestorage.app',
  messagingSenderId: '372044576758',
  appId: '1:372044576758:web:ac94a5f710ec0d9c5739d7',
};

// Автоматы. Пока один; список уже здесь, чтобы потом добавить второй без переделки данных.
// id записывается в историю у каждого списания «в автомат» — не меняй id после начала работы.
export const MACHINES = [{ id: 'm1', name: 'Machine 1' }];
