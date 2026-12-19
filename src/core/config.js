// Настройки приложения в одном месте. Меняешь число здесь — меняется везде.
export const STORAGE_KEY = 'snackstock.v1'; // ключ в localStorage, НЕ менять: там данные пользователей
export const CATS = ['Snack', 'Drink', 'Other'];
export const LOW_STOCK = 10; // столько или меньше = «заканчивается» (на складе и в заказе)
// История в облаке. Живое окно: события за столько последних дней слушаем целиком — так до телефона доходят и Undo
// с других телефонов. Всё остальное — на телефоне, а из облака догружается только новое (итерация 31).
// Облако без времени сервера (Claude) по-прежнему берёт окно HISTORY_SYNC_DAYS.
export const LIVE_HISTORY_DAYS = 1;
export const HISTORY_SYNC_DAYS = 92;
export const ORDER_DEFAULT = 10; // сколько дозаказать по умолчанию (только у заканчивающихся)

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

// App Check (итерации 33, 42): ключ сайта reCAPTCHA (публичный, его видно всем — это нормально). '' = App Check выключен.
// Как настроить: docs/DEVELOPMENT.md, раздел «App Check».
// APP_CHECK_PROVIDER — какого типа ключ, и в Firebase Console → App Check он вписан в тот же блок:
//   'v3'         — ключ reCAPTCHA v3 с секретным ключом (наш). В консоли блок «reCAPTCHA», туда вписан СЕКРЕТНЫЙ ключ.
//   'enterprise' — ключ reCAPTCHA Enterprise / Fraud Defense из проекта snack-stock-th. В консоли туда вписан ключ сайта.
export const APP_CHECK_SITE_KEY = '6Le1YUkuAAAAAJVeImpqBqbWaSa7v_EzvITcwV6s';
export const APP_CHECK_PROVIDER = 'v3';

// Автоматы. Пока один; список уже здесь, чтобы потом добавить второй без переделки данных.
// id записывается в историю у каждого списания «в автомат» — не меняй id после начала работы.
export const MACHINES = [{ id: 'm1', name: 'Machine 1' }];

// Кухня (итерация 15): свои продукты в холодильниках, отдельно от склада автомата.
export const KITCHEN_KEY = 'snackstock.kitchen'; // отдельный ключ в localStorage: snackstock.v1 не трогаем
export const KITCHEN_LOW = 2;   // столько или меньше = «заканчивается» на кухне
export const DEFAULT_FRIDGE = { id: 'f1', name: 'Fridge 1' }; // постоянный id: на двух телефонах не появится два «Fridge 1»
