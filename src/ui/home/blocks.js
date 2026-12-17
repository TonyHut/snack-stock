// Блоки Главной по порядку (итерация 38). Добавить блок = новый файл в этой папке + одна строка здесь.
// Убрать — удалить строку. Каждый блок — { id, render() }, см. block.js.
import { actions } from './actions.js';
import { low } from './low.js';
import { forecastBlock } from './forecast.js';
import { week } from './week.js';
import { top } from './top.js';
import { recent } from './recent.js';
import { idle } from './idle.js';

export const BLOCKS = [actions, low, forecastBlock, week, top, recent, idle];
