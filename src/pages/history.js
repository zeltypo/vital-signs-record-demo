import { button, el, failure, notice } from '../components/dom.js';
import { recordForm } from '../components/record-form.js';
import { readingCard } from '../components/reading.js';
import { reportDownload } from '../components/report-download.js';
import { dayBounds, displayDate, displayTime } from '../utils/datetime.js';
import { groups, groupValue } from '../utils/validation.js';

const pageSize = 15;

export function historyPage(store) {
  let page = 0;
  let request = 0;
  const date = el('input', { id: 'history-date', type: 'date', class: 'form-control', onchange: resetFilter });
  const clear = button('Clear Date', () => { date.value = ''; resetFilter(); });
  const results = el('div');
  const activity = el('div');
  const dialogs = el('div');
  const node = el('section', {},
    el('div', { class: 'page-heading-actions' },
      el('h1', { tabindex: '-1' }, 'History'), reportDownload(store)),
    el('section', { class: 'panel history-panel', 'aria-label': 'Record history' },
      el('div', { class: 'filters' }, el('div', { class: 'field' }, el('label', { for: date.id }, 'Filter by Date'), date), clear),
      activity, results),
    dialogs);
  clear.disabled = true;

  function resetFilter() {
    page = 0;
    clear.disabled = !date.value;
    activity.replaceChildren();
    load();
  }

  async function load(focusResults = false) {
    const token = ++request;
    results.replaceChildren(notice('Loading records…'));
    if (date.value && !dayBounds(date.value).from) {
      results.replaceChildren(notice('Enter a valid filter date.', 'danger'));
      return;
    }
    try {
      const { rows, total } = await store.list(dayBounds(date.value), page * pageSize, pageSize);
      if (token !== request || !node.isConnected) return;
      if (!rows.length && page > 0) {
        page = Math.max(0, Math.min(page - 1, Math.ceil(total / pageSize) - 1));
        return load(focusResults);
      }
      if (!rows.length) {
        const empty = notice(date.value ? 'No records on this date.' : 'No records yet.');
        empty.tabIndex = -1;
        results.replaceChildren(empty);
        if (focusResults) empty.focus();
        return;
      }
      const pages = Math.ceil(total / pageSize);
      const pageLabel = el('span', { tabindex: '-1', role: 'status' }, 'Page ' + (page + 1) + ' of ' + pages);
      const pagination = pages > 1 && el('nav', { class: 'pagination-controls', 'aria-label': 'History pages' },
        button('Previous', () => { page--; load(true); }, undefined, { disabled: page === 0 }), pageLabel,
        button('Next', () => { page++; load(true); }, undefined, { disabled: page + 1 >= pages }));
      results.replaceChildren(
        desktopTable(rows),
        el('div', { class: 'mobile-history' }, rows.map(row => readingCard(row, actions(row)))),
        ...(pagination ? [pagination] : []),
      );
      if (focusResults) {
        if (!pagination) results.tabIndex = -1;
        (pagination ? pageLabel : results).focus();
      }
    } catch (error) {
      if (token === request && node.isConnected) results.replaceChildren(
        notice(failure(error, 'Could not load your records.'), 'danger'), button('Retry', () => load()));
    }
  }

  function actions(row) {
    const description = displayDate(row.recorded_at) + ' at ' + displayTime(row.recorded_at);
    return el('div', { class: 'row-actions' },
      button('Edit', () => edit(row), undefined, { 'aria-label': 'Edit record from ' + description }),
      button('Delete', () => confirmDelete(row), 'btn btn-outline-danger', { 'aria-label': 'Delete record from ' + description }));
  }

  function desktopTable(rows) {
    return el('div', { class: 'desktop-history table-responsive' },
      el('table', { class: 'table align-middle' },
        el('caption', { class: 'visually-hidden' }, 'Vital signs by date and time'),
        el('thead', {}, el('tr', {}, ['Date', 'Time', ...groups.map(group => group.short), 'Actions']
          .map(text => el('th', { scope: 'col' }, text)))),
        el('tbody', {}, rows.map(row => el('tr', {},
          el('th', { scope: 'row' }, displayDate(row.recorded_at)),
          el('td', {}, displayTime(row.recorded_at)),
          groups.map(group => el('td', {}, groupValue(row, group))),
          el('td', {}, actions(row)))))));
  }

  function openDialog(title) {
    const dialog = el('dialog', { 'aria-labelledby': 'dialog-title' },
      el('h2', { id: 'dialog-title' }, title));
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.addEventListener('cancel', event => {
      if (dialog.querySelector('button[disabled]')) event.preventDefault();
    });
    dialogs.replaceChildren(dialog);
    return dialog;
  }

  function edit(row) {
    const dialog = openDialog('Edit Record');
    dialog.append(recordForm({
      row, onSave: (id, record) => store.update(id, record),
      onCancel: () => dialog.close(),
      onSuccess: () => {
        dialog.close();
        activity.replaceChildren(notice('Record saved successfully.', 'success'));
        load(true);
      },
    }));
    dialog.showModal();
  }

  function confirmDelete(row) {
    const dialog = openDialog('Delete Record?');
    const status = el('div');
    const cancel = button('Cancel', () => dialog.close(), 'btn btn-outline-secondary', { autofocus: true });
    const remove = button('Delete Record', async () => {
      remove.disabled = true;
      cancel.disabled = true;
      remove.textContent = 'Deleting…';
      try {
        await store.remove(row.id);
        if (!node.isConnected) return;
        dialog.close();
        activity.replaceChildren(notice('Record deleted.', 'success'));
        load(true);
      } catch (error) {
        status.replaceChildren(notice(failure(error, 'Could not delete the record. Try again.'), 'danger'));
      } finally {
        remove.disabled = false;
        cancel.disabled = false;
        remove.textContent = 'Delete Record';
      }
    }, 'btn btn-danger');
    dialog.append(el('p', {}, 'Delete the reading from ' + displayDate(row.recorded_at) + ' at ' + displayTime(row.recorded_at) + '?'),
      status, el('div', { class: 'form-actions' }, cancel, remove));
    dialog.showModal();
  }

  return { node, start: load };
}
