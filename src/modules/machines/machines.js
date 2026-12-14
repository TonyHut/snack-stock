// Модуль автоматов: какие есть и какой по умолчанию.
// Сейчас список берётся из config.js; позже можно хранить его в базе (у склада) — интерфейс не изменится.
import { MACHINES } from '../../core/config.js';

export const listMachines = () => MACHINES;
export const defaultMachine = () => MACHINES[0];
export const machineName = id => (MACHINES.find(m => m.id === id) || {}).name || 'machine';
