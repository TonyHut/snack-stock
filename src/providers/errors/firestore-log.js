// Журнал ошибок в Firestore: workspaces/{wsId}/errors/{id}.
// Писать может любой участник склада, читать и чистить — только владелец (см. firestore.rules).
// Тот же интерфейс, что у local-log.js: add(rec), list(), clear(). Захотим Sentry — сделаем sentry-log.js с тем же интерфейсом.
import { doc, setDoc, deleteDoc, collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { getFirebase } from '../firebase/app.js';

// Поля, которые уходят в базу (те же перечислены в firestore.rules)
const FIELDS = ['id', 't', 'code', 'msg', 'tech', 'stack', 'where', 'screen', 'user', 'uid', 'ua', 'ver'];

// wsId — открытый склад: ошибки участников видит его владелец
export function createFirestoreErrorLog(user, wsId = user.uid) {
  const { db } = getFirebase();
  const coll = collection(db, 'workspaces', wsId, 'errors');
  return {
    add: rec => setDoc(doc(coll, rec.id), Object.fromEntries(FIELDS.map(f => [f, rec[f] ?? '']))),
    list: async () => (await getDocs(query(coll, orderBy('t', 'desc'), limit(30)))).docs.map(d => ({ ...d.data(), sent: true })),
    clear: async () => { for (const d of (await getDocs(coll)).docs) await deleteDoc(d.ref); },
  };
}
