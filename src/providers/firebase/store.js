// Провайдер хранения: база Firestore.
// Структура (заранее под роли и нескольких пользователей):
//   workspaces/{wsId}                 склад: { name, owner, members: { uid: 'owner'|'editor'|'viewer' } }
//   workspaces/{wsId}/items/{itemId}  товар (тот же формат, что в localStorage)
//   workspaces/{wsId}/events/{id}     событие истории (с итерации 24; раньше log/{YYYY-MM} = { entries } за месяц)
// У каждого свой личный склад (wsId = его uid); по приглашению можно состоять и в чужом (итерация 27).
// Кто что может читать/менять, проверяет сама база: см. firestore.rules.
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, onSnapshot, increment, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore';
import { getFirebase } from './app.js';
import { createCloudSync } from '../storage/cloud-sync.js';

// Свой личный склад (wsId = uid): создать, если ещё нет. names — чтобы участники видели email владельца.
async function ensureWorkspace(db, user) {
  const ref = doc(db, 'workspaces', user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { name: 'My stockroom', owner: user.uid, members: { [user.uid]: 'owner' }, names: { [user.uid]: user.email }, created: serverTimestamp() });
  } else if (!(snap.data().names || {})[user.uid]) {
    await updateDoc(ref, { [`names.${user.uid}`]: user.email }); // склады до итерации 27
  }
}

// wsId — какой склад открыть (с итерации 27 человек может состоять в чужом складе). По умолчанию — свой.
export async function connectFirebaseCloud(user, { onError, wsId = user.uid }) {
  const { db } = getFirebase();
  if (wsId === user.uid) await ensureWorkspace(db, user);
  const base = ['workspaces', wsId];
  // Адаптер: Firestore -> интерфейс cloud-sync (такой же, как у облака Claude)
  const adapter = {
    doc: path => {
      const ref = doc(db, ...base, ...path.split('/'));
      return {
        // stamp — поле, куда сервер сам впишет своё время (не время телефона: у того часы могут врать)
        set: (data, stamp) => setDoc(ref, stamp ? { ...data, [stamp]: serverTimestamp() } : data),
        delete: () => deleteDoc(ref),
        // Только эти поля; inc — «прибавь» на сервере (increment): правки двух людей складываются, а не затирают друг друга
        patch: (fields, inc) => updateDoc(ref, {
          ...fields,
          ...Object.fromEntries(Object.entries(inc || {}).map(([k, v]) => [k, increment(v)])),
        }),
      };
    },
    // Пакет: все записи уходят одним запросом и применяются вместе — либо все, либо ни одной (итерация 32)
    batch: ops => {
      const b = writeBatch(db);
      for (const op of ops) {
        const ref = doc(db, ...base, ...op.path.split('/'));
        if (op.del) b.delete(ref);
        else if (op.patch) b.update(ref, { ...op.patch, ...Object.fromEntries(Object.entries(op.inc || {}).map(([k, v]) => [k, increment(v)])) });
        else b.set(ref, op.stamp ? { ...op.set, [op.stamp]: serverTimestamp() } : op.set);
      }
      return b.commit();
    },
    collection: (name, o = {}) => ({
      onSnapshot: (next, err) => {
        const coll = collection(db, ...base, name);
        const q = o.since ? query(coll, where('t', '>=', o.since))                        // свежая история (время телефона)
          : o.after ? query(coll, where('at', '>=', Timestamp.fromMillis(o.after)))       // попало в облако после after
          : coll;
        return onSnapshot(q, { includeMetadataChanges: true }, next, err);
      },
    }),
  };
  return createCloudSync(adapter, onError);
}
