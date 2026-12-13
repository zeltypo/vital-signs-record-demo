import { el } from './dom.js';
import { displayDate, displayTime } from '../utils/datetime.js';
import { groupValue, groups } from '../utils/validation.js';

export function readingCard(row, actions) {
  const values = groups.map(group => el('div', {}, el('dt', {}, group.label),
    el('dd', {}, groupValue(row, group))));
  return el('article', { class: 'reading-card' },
    el('div', { class: 'reading-date' },
      el('strong', {}, displayDate(row.recorded_at)), el('span', {}, displayTime(row.recorded_at))),
    el('dl', { class: 'reading-values' }, values), actions);
}
