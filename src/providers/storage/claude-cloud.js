// Провайдер: облако аккаунта Claude (работает только внутри артефакта на claude.ai).
// Вне Claude connect() вернёт null — тогда используется Firebase или только телефон.
import { createCloudSync } from './cloud-sync.js';

export async function connectClaudeCloud({ onError }) {
  let db = null;
  try {
    if (!window.claude || !claude.use) return null;
    db = await claude.use('db');
  } catch (e) { db = null; }
  return db ? createCloudSync(db, onError) : null; // API Claude уже совпадает с нашим интерфейсом
}
