import { button, el, failure, icon, notice } from './dom.js';
import { recentBounds } from '../utils/datetime.js';

export function reportDownload(store) {
  const range = el('select', { id: 'pdf-date-range', class: 'form-select' },
    el('option', { value: '7' }, 'Huling 7 araw'),
    el('option', { value: '30' }, 'Huling 30 araw'));
  const status = el('div');
  const trigger = button([icon('file-earmark-pdf'), 'PDF para sa doktor'], open,
    'btn btn-outline-primary', { 'aria-haspopup': 'dialog' });
  const download = button('I-download ang PDF', exportReport, 'btn btn-primary');
  const close = button('Isara', () => dialog.close());
  const dialog = el('dialog', { lang: 'fil', 'aria-labelledby': 'pdf-title' },
    el('h2', { id: 'pdf-title' }, 'PDF para sa doktor'),
    el('p', {}, 'Pumili ng saklaw. Kasama sa PDF ang mga reading at graph. Buksan ang na-download na PDF at piliin ang Print.'),
    el('div', { class: 'field' }, el('label', { for: range.id }, 'Saklaw ng petsa'), range),
    status, el('div', { class: 'form-actions mt-3' }, download, close));

  let request = 0;
  dialog.addEventListener('close', () => {
    request++;
    trigger.focus();
  });

  function open() {
    status.replaceChildren();
    download.disabled = false;
    download.textContent = 'I-download ang PDF';
    range.disabled = false;
    dialog.showModal();
  }

  async function exportReport() {
    const token = ++request;
    const days = Number(range.value);
    const bounds = recentBounds(days);
    const isCurrent = () => token === request && dialog.open && dialog.isConnected;

    download.disabled = true;
    range.disabled = true;
    download.textContent = 'Ginagawa ang PDF...';
    status.replaceChildren();
    try {
      const rows = await store.trend(bounds);
      if (!isCurrent()) return;
      if (!rows.length) {
        status.replaceChildren(notice('Walang reading sa napiling saklaw.'));
        return;
      }
      const { createReport } = await import('../services/pdf-report.js');
      if (!isCurrent()) return;
      const report = createReport(rows, bounds, days, __DEMO__);
      report.document.save(report.filename);
      status.replaceChildren(notice('Handa na ang PDF. Tingnan ang Downloads.', 'success'));
    } catch (error) {
      if (isCurrent()) {
        status.replaceChildren(notice(failure(error, 'Hindi nagawa ang PDF. Subukan ulit.'), 'danger'));
      }
    } finally {
      if (isCurrent()) {
        download.disabled = false;
        range.disabled = false;
        download.textContent = 'I-download ang PDF';
      }
    }
  }

  return el('div', { class: 'report-download', lang: 'fil' }, trigger, dialog);
}
