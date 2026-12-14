// Провайдер хранения: база Firestore.
// Структура (заранее под роли и нескольких пользователей):
//   workspaces/{wsId}                 склад: { name, owner, members: { uid: 'owner'|'editor'|'viewer' } }
//   workspaces/{wsId}/items/{itemId}  товар (тот же формат, что в localStorage)
//   workspaces/{wsId}/log/{YYYY-MM}   { entries: [...] } история за месяц
// Пока у каждого пользователя один личный склад: wsId = его uid.
// Кто что может читать/менять, проверяет сама база: см. firestore.rules.
import { doc, getDoc, setDoc, deleteDoc, collection, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from './app.js';
import { createCloudSync } from '../storage/cloud-sync.js';

async function ensureWorkspace(db, user) {
  const ref = doc(db, 'workspaces', user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { name: 'My stockroom', owner: user.uid, members: { [user.uid]: 'owner' }, created: serverTimestamp() });
  }
  return user.uid;
}

export async function connectFirebaseCloud(user, { onError }) {
  const { db } = getFirebase();
  const wsId = await ensureWorkspace(db, user);
  const base = ['workspaces', wsId];
  // Адаптер: Firestore -> интерфейс cloud-sync (такой же, как у облака Claude)
  const adapter = {
    doc: path => {
      const ref = doc(db, ...base, ...path.split('/'));
      return { set: data => setDoc(ref, data), delete: () => deleteDoc(ref) };
    },
    collection: name => ({
      onSnapshot: (next, err) => onSnapshot(collection(db, ...base, name), { includeMetadataChanges: true }, next, err),
    }),
  };
  return createCloudSync(adapter, onError);
}
