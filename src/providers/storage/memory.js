// Провайдер: хранение «в памяти» — для демо-режима. Тот же интерфейс, что у local.js:
// load() отдаёт стартовые данные (пример), save() ничего не делает. Закрыл вкладку — всё забылось.
export function createMemoryStorage(seed) {
  return {
    where: 'memory',
    load: () => seed,
    save: () => {},
  };
}
