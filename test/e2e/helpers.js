// Помощники для проверок «как настоящий человек» (итерация 35): эмулятор Firebase + сайт из dist/ + браузер.
// Запуск: npm run test:e2e (сам соберёт сайт, поднимет эмуляторы и выключит их).
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const P = 'demo-snack-stock';
const FS = `http://127.0.0.1:8085/v1/projects/${P}/databases/(default)/documents`;
const AU = 'http://127.0.0.1:9099';
const ADMIN = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }; // «владелец» эмулятора: в обход правил
export const PORT = 8091;
export const URL_EMU = `http://localhost:${PORT}/?emu`;
export const DAY = 864e5;
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// --- Firestore REST: значение JS <-> формат Firestore ---
const val = v => v instanceof Date ? { timestampValue: v.toISOString() }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(val) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
const unval = f => f.integerValue !== undefined ? +f.integerValue : f.timestampValue ? new Date(f.timestampValue)
  : f.doubleValue ?? f.stringValue ?? f.booleanValue
  ?? (f.mapValue ? Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, x]) => [k, unval(x)]))
    : f.arrayValue ? (f.arrayValue.values || []).map(unval) : null);

export const put = (path, obj) => fetch(`${FS}/${path}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: val(obj).mapValue.fields }) }).then(r => r.json());
export const get = async path => { const d = await fetch(`${FS}/${path}`, { headers: ADMIN }).then(r => r.json()); return d.fields ? unval({ mapValue: d }) : null; };
export const list = async path => {
  const d = await fetch(`${FS}/${path}?pageSize=300`, { headers: ADMIN }).then(r => r.json());
  return (d.documents || []).map(x => ({ _id: x.name.split('/').pop(), ...unval({ mapValue: x }) }));
};

// Чистые эмуляторы + пользователь a@test.dev со своим складом. Возвращает путь склада W.
export const signUp = email => fetch(`${AU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'secret1', returnSecureToken: true }),
}).then(r => r.json());
// Отметить email подтверждённым (как будто человек открыл письмо)
export const verifyEmail = localId => fetch(`${AU}/identitytoolkit.googleapis.com/v1/projects/${P}/accounts:update`, {
  method: 'POST', headers: ADMIN, body: JSON.stringify({ localId, emailVerified: true }),
}).then(r => r.json());

export async function freshWorld() {
  await fetch(`http://127.0.0.1:8085/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`${AU}/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' });
  const su = await signUp('a@test.dev');
  const W = `workspaces/${su.localId}`;
  await put(W, { name: 'My stockroom', owner: su.localId, members: { [su.localId]: 'owner' } });
  return { W, uid: su.localId };
}
export const cola = (x = {}) => ({ id: 'i1', name: 'Cola', cat: 'Drink', qty: 10, icon: '🥤', photo: '', created: Date.now(), ...x });

// --- Сайт и браузер ---
let server = null;
export async function startSite() {
  server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${PORT}/`); return; } catch { await sleep(100); } }
  throw new Error('site did not start');
}
export const stopSite = () => server?.kill();

export const launch = () => chromium.launch();

// «Телефон»: свой браузерный профиль (своя память), вход под a@test.dev. bad — ошибки страницы и отказы базы.
export async function phone(browser, name, email = 'a@test.dev') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const p = await ctx.newPage();
  const bad = [];
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`));
  p.on('console', m => { if (bad.length < 20 && /permission|PERMISSION|insufficient/i.test(m.text())) bad.push(`${name}: ${m.text().slice(0, 200)}`); });
  await p.goto(URL_EMU); await sleep(800);
  await p.click('button[data-v="more"]'); await p.fill('#aEmail', email); await p.fill('#aPass', 'secret1'); await p.click('#aIn');
  await sleep(3500);
  await p.click('button[data-v="stock"]'); await sleep(400);
  return { ctx, p, bad, name };
}
// −1 у товара через шторку товара
export async function minusOne(p, id = 'i1') {
  await p.click(`#v-stock [data-open="${id}"] >> nth=0`); await sleep(400);
  await p.click('#sheet [data-sq="-1"]'); await sleep(300);
  await p.mouse.click(200, 60); await sleep(300);
}
export const qtyOf = (p, id = 'i1') => p.textContent(`[data-qty="${id}"] >> nth=0`);
// Запись из базы на телефоне (IndexedDB 'snackstock', итерация 41), например 'v1/logs' или 'v1/pic/i1'
export const deviceGet = (p, key) => p.evaluate(k => new Promise((res, rej) => {
  const r = indexedDB.open('snackstock');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => {
    const db = r.result;
    if (!db.objectStoreNames.contains('kv')) { db.close(); return res(null); }
    const g = db.transaction('kv').objectStore('kv').get(k);
    g.onsuccess = () => { db.close(); res(g.result ?? null); };
    g.onerror = () => { db.close(); rej(g.error); };
  };
}), key);
// id событий истории, что лежат на телефоне
export const localEventIds = async p => Object.values(await deviceGet(p, 'v1/logs') || {}).flat().map(e => e.id).sort();
