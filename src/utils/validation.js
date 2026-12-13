import { atLocalTime } from './datetime.js';

export const measurements = {
  systolic: { label: 'Systolic', unit: 'mmHg', min: 1, max: 2147483647, decimals: 0 },
  diastolic: { label: 'Diastolic', unit: 'mmHg', min: 1, max: 2147483647, decimals: 0 },
  oxygen_saturation: { label: 'Oxygen Saturation (SpO2)', unit: '%', min: 0, max: 100, decimals: 2 },
  pulse_rate: { label: 'Pulse Rate', unit: 'bpm', min: 0, max: 2147483647, decimals: 0 },
  temperature: { label: 'Temperature', unit: '�C', min: -273.1, max: 999.9, decimals: 1 },
  respiratory_rate: { label: 'Respiratory Rate', unit: 'breaths/min', min: 0, max: 2147483647, decimals: 0 },
  blood_glucose: { label: 'Capillary Blood Glucose', unit: 'mg/dL', min: 0, max: 99999.99, decimals: 2 },
};
export const groups = [
  { label: 'Blood Pressure', short: 'BP', keys: ['systolic', 'diastolic'] },
  { label: 'Oxygen Saturation', short: 'O2 Sat', keys: ['oxygen_saturation'] },
  { label: 'Pulse Rate', short: 'PR', keys: ['pulse_rate'] },
  { label: 'Temperature', short: 'TEMP', keys: ['temperature'] },
  { label: 'Respiratory Rate', short: 'RR', keys: ['respiratory_rate'] },
  { label: 'Blood Glucose', short: 'CBG', keys: ['blood_glucose'] },
];

export function validate(values) {
  const errors = {};
  const at = atLocalTime(values.date, values.time);
  if (!at) {
    const dateValid = atLocalTime(values.date, '00:00');
    errors[dateValid ? 'time' : 'date'] = dateValid ? 'Enter a valid time.' : 'Enter a valid date.';
  }
  const record = { recorded_at: at };
  for (const [key, spec] of Object.entries(measurements)) {
    const raw = String(values[key] ?? '').trim();
    record[key] = null;
    if (!raw) continue;
    const pattern = spec.decimals
      ? new RegExp('^-?(?:\\d+(?:[.,]\\d{1,' + spec.decimals + '})?|[.,]\\d{1,' + spec.decimals + '})$')
      : /^-?\d+$/;
    const value = Number(raw.replace(',', '.'));
    if (!pattern.test(raw)) {
      errors[key] = spec.decimals
        ? 'Enter a number with up to ' + spec.decimals + ' decimal places.'
        : 'Enter a whole number.';
    } else if (value < spec.min || value > spec.max) {
      errors[key] = 'Enter a value from ' + spec.min + ' to ' + spec.max + '.';
    } else {
      record[key] = value;
    }
  }
  const systolicEntered = Boolean(String(values.systolic ?? '').trim());
  const diastolicEntered = Boolean(String(values.diastolic ?? '').trim());
  if (systolicEntered !== diastolicEntered) {
    errors[systolicEntered ? 'diastolic' : 'systolic'] = 'Enter both blood pressure readings.';
  }
  if (!Object.keys(errors).length && Object.keys(measurements).every(key => record[key] === null)) {
    errors.form = 'Enter at least one measurement.';
  }
  return { record, errors };
}

export function groupValue(row, group) {
  const values = group.keys.map(key => row[key]);
  return values.some(value => value == null) ? '-' : values.join('/') + ' ' + measurements[group.keys[0]].unit;
}
