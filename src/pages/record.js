import { button, el, failure, notice } from '../components/dom.js';
import { recordForm } from '../components/record-form.js';
import { readingCard } from '../components/reading.js';

export function recordPage(store, appName, consent) {
  const latest = el('div', {}, notice('Loading latest record…'));
  const node = el('div', { class: 'record-page' },
    el('h1', { tabindex: '-1' }, appName),
    el('p', { class: 'page-intro', lang: 'fil' }, 'Ilagay ang mga sukat na nakuha mo, tapos pindutin ang Save Record.'),
    el('section', { class: 'panel', 'aria-label': 'Measurements' }, recordForm({
      consent, onSave: (id, record) => store.save(id, record), onSuccess: loadLatest,
    })),
    el('section', { class: 'panel latest-panel' }, el('h2', {}, 'Latest Record'), latest));

  let request = 0;
  async function loadLatest() {
    const id = ++request;
    try {
      const { rows } = await store.list({}, 0, 1);
      if (id === request && node.isConnected) {
        latest.replaceChildren(rows.length ? readingCard(rows[0]) : notice('Your latest reading will appear here.'));
      }
    } catch (error) {
      if (id === request && node.isConnected) latest.replaceChildren(
        notice(failure(error, 'Could not load the latest record.'), 'danger'), button('Retry', loadLatest));
    }
  }
  return { node, start: loadLatest };
}
