export const timeZone = typeof __APP_TIMEZONE__ === 'undefined' ? 'Asia/Manila' : __APP_TIMEZONE__;
const locale = 'en-PH';
const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const offsetFormat = new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'longOffset' });
const dayFormat = new Intl.DateTimeFormat(locale, {
  timeZone, year: 'numeric', month: 'long', day: 'numeric',
});
const hoursFormat = new Intl.DateTimeFormat(locale, {
  timeZone, hour: 'numeric', minute: '2-digit', hour12: true,
});
const tickFormat = new Intl.DateTimeFormat(locale, {
  timeZone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
});

export function localFields(instant = new Date()) {
  const fields = Object.fromEntries(dateTime.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]));
  return { date: [fields.year.padStart(4, '0'), fields.month, fields.day].join('-'), time: fields.hour + ':' + fields.minute };
}

export function atLocalTime(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000') || !/^\d{2}:\d{2}$/.test(time)) return null;
  const wallTime = date + 'T' + time + ':00';
  const guess = new Date(wallTime + 'Z');
  if (!Number.isFinite(+guess)) return null;
  const zone = offsetFormat.formatToParts(guess).find(({ type }) => type === 'timeZoneName').value;
  const actual = new Date(wallTime + (zone === 'GMT' ? 'Z' : zone.slice(3)));
  if (!Number.isFinite(+actual)) return null;
  const fields = localFields(actual);
  return fields.date === date && fields.time === time ? actual.toISOString() : null;
}

function shiftedDay(date, delta) {
  const day = new Date(date + 'T12:00:00Z');
  day.setUTCDate(day.getUTCDate() + delta);
  return day.toISOString().slice(0, 10);
}

export function dayBounds(date) {
  if (!atLocalTime(date, '00:00')) return {};
  return { from: atLocalTime(date, '00:00'), to: atLocalTime(shiftedDay(date, 1), '00:00') };
}

export function recentBounds(days, now = new Date()) {
  const { date } = localFields(now);
  return { from: atLocalTime(shiftedDay(date, 1 - days), '00:00'), to: dayBounds(date).to };
}

export const displayDate = value => dayFormat.format(new Date(value));
export const displayTime = value => hoursFormat.format(new Date(value)).toUpperCase();
export const displayTick = value => tickFormat.format(new Date(value));
