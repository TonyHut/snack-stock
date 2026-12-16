// Модуль команды (итерация 27): роли и кто что может. Без DOM и без базы — только правила.
// Роли: owner — всё; editor — меняет остатки, товары, кухню; viewer — только смотрит.
// Настоящую защиту даёт firestore.rules (сервер); здесь — чтобы интерфейс не предлагал лишнего.
import { state } from '../../core/state.js';

export const ROLES = ['owner', 'editor', 'viewer'];
export const INVITE_ROLES = ['editor', 'viewer']; // владельца пригласить нельзя: он один
export const ROLE_TEXT = { owner: 'Owner', editor: 'Can edit', viewer: 'View only' };

export const canEdit = role => role === 'owner' || role === 'editor';
// Текущий человек в открытом складе. Без входа (только телефон) или в облаке Claude — сам себе владелец.
// Склад открыт, а роль ещё не пришла из базы (чужой склад, первые секунды) — считаем «только смотрит»,
// пока база не скажет иначе (итерация 36; раньше в эти секунды был owner и пробовал писать).
export const myRole = () => !state.ws ? 'owner' : (state.ws.role || 'viewer');
export const canEditNow = () => canEdit(myRole());
export const isOwnerNow = () => myRole() === 'owner';

// Email: без пробелов, маленькими буквами (так его хранит вход и так ищутся приглашения)
export const normalizeEmail = s => String(s || '').trim().toLowerCase();
export const validEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(s));

// Участники склада списком: владелец первым, дальше по email. ws = { members: { uid: роль }, names: { uid: email } }
export function membersList(ws) {
  const names = (ws && ws.names) || {};
  return Object.entries((ws && ws.members) || {})
    .map(([uid, role]) => ({ uid, role, email: names[uid] || 'unknown' }))
    .sort((a, b) => (a.role !== 'owner') - (b.role !== 'owner') || a.email.localeCompare(b.email));
}

// Кто меняет: { uid, name } вошедшего человека или null (телефон без входа). Пишется в историю (поле by).
export const actor = () => state.user ? { uid: state.user.uid, name: String(state.user.email || '').split('@')[0] } : null;
