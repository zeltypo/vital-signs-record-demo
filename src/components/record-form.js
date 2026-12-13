import { button, el, failure, notice } from './dom.js';
import { localFields, timeZone } from '../utils/datetime.js';
import { measurements, validate } from '../utils/validation.js';

export function recordForm({ row, consent, onSave, onCancel, onSuccess }) {
  const inputs = {};
  const errors = {};
  const message = el('div');
  const submit = button(row ? 'Save Changes' : 'Save Record', null, 'btn btn-primary save-button', { type: 'submit' });
  const fields = localFields(row?.recorded_at);
  let lastAttempt;
  const form = el('form', { class: 'record-form', novalidate: true, onsubmit: save });

  function field(key, label, options = {}) {
    const id = (row ? 'edit-' : 'record-') + key;
    const { spec, initial, type = 'text' } = options;
    const unit = spec && el('span', { id: id + '-unit', class: 'field-unit' }, spec.unit);
    const error = el('span', { id: id + '-error', class: 'field-error' });
    const input = el('input', {
      id, name: key, type, class: 'form-control',
      inputmode: spec ? (spec.decimals ? 'decimal' : 'numeric') : null,
      'aria-describedby': [unit ? id + '-unit' : '', id + '-error'].filter(Boolean).join(' '),
      required: !spec,
    });
    input.value = initial ?? '';
    inputs[key] = input;
    errors[key] = error;
    return el('div', { class: 'field' }, el('label', { for: id }, label),
      el('div', { class: 'field-entry' }, input, unit), error);
  }

  const measurement = key => field(key, measurements[key].label, {
    initial: row?.[key], spec: measurements[key],
  });
  const permission = consent && !consent.granted
    ? el('input', { type: 'checkbox', class: 'form-check-input', id: 'record-consent', 'aria-describedby': 'consent-error' })
    : null;
  const permissionField = permission && el('div', { class: 'consent' },
    el('label', { for: permission.id }, permission, 'I have permission to save these readings.'),
    el('span', { id: 'consent-error', class: 'field-error' }));
  const cancel = onCancel && button('Cancel', onCancel, 'btn btn-outline-secondary');
  form.append(
    el('div', { class: 'two-columns date-time' },
      field('date', 'Date', { type: 'date', initial: fields.date }),
      field('time', 'Time', { type: 'time', initial: fields.time })),
    el('p', { class: 'field-note' }, timeZone === 'Asia/Manila' ? 'Philippine time' : timeZone),
    el('fieldset', { class: 'blood-pressure' }, el('legend', {}, 'Blood Pressure'),
      el('div', { class: 'pressure-fields' },
        measurement('systolic'), el('span', { class: 'pressure-slash', 'aria-hidden': 'true' }, '/'), measurement('diastolic'))),
    el('div', { class: 'two-columns' },
      ...Object.keys(measurements).slice(2).map(measurement)),
    ...(permissionField ? [permissionField] : []),
    message,
    el('div', { class: 'form-actions' }, submit, cancel),
  );

  async function save(event) {
    event.preventDefault();
    if (submit.disabled) return;
    message.replaceChildren();
    const values = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value]));
    const result = validate(values);
    for (const [key, error] of Object.entries(errors)) {
      error.textContent = result.errors[key] || '';
      if (result.errors[key]) inputs[key].setAttribute('aria-invalid', 'true');
      else inputs[key].removeAttribute('aria-invalid');
    }
    const consentError = permission?.isConnected && !permission.checked;
    if (permission) {
      if (consentError) permission.setAttribute('aria-invalid', 'true');
      else permission.removeAttribute('aria-invalid');
      permissionField.lastElementChild.textContent = consentError ? 'Confirm permission before saving.' : '';
    }
    const invalid = Object.keys(result.errors);
    if (invalid.length || consentError) {
      message.replaceChildren(notice(result.errors.form || 'Check the highlighted fields.', 'danger'));
      (inputs[invalid[0]] || (consentError ? permission : inputs.systolic)).focus();
      return;
    }

    const signature = JSON.stringify(result.record);
    if (lastAttempt?.signature !== signature) lastAttempt = { signature, id: row?.id || crypto.randomUUID() };
    submit.disabled = true;
    if (cancel) cancel.disabled = true;
    Object.values(inputs).forEach(input => { input.readOnly = true; });
    if (permission) permission.disabled = true;
    const label = submit.textContent;
    submit.textContent = 'Saving…';
    message.replaceChildren(notice('Saving record…'));
    try {
      await onSave(lastAttempt.id, result.record);
      if (!form.isConnected) return;
      if (permission) consent.granted = true;
      lastAttempt = null;
      if (!row) {
        for (const key of Object.keys(measurements)) inputs[key].value = '';
        const now = localFields();
        inputs.date.value = now.date;
        inputs.time.value = now.time;
        permissionField?.remove();
      }
      message.replaceChildren(notice('Record saved successfully.', 'success'));
      onSuccess();
    } catch (error) {
      message.replaceChildren(notice(failure(error, 'We could not save the record. Try again.'), 'danger'));
    } finally {
      submit.disabled = false;
      if (cancel) cancel.disabled = false;
      Object.values(inputs).forEach(input => { input.readOnly = false; });
      if (permission) permission.disabled = false;
      submit.textContent = label;
    }
  }
  return form;
}
