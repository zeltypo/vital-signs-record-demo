import { localFields, atLocalTime } from '../utils/datetime.js';

export function createDemoStore() {
  const rows = Array.from({ length: 18 }, (_, index) => {
    const { date } = localFields(Date.now() - index * 86_400_000);
    return {
      id: crypto.randomUUID(), recorded_at: atLocalTime(date, '07:30'),
      systolic: 115 + (index * 7) % 13, diastolic: 72 + (index * 3) % 10,
      oxygen_saturation: 97 + index % 3, pulse_rate: 69 + (index * 4) % 15,
      temperature: (363 + index % 5) / 10, respiratory_rate: 15 + index % 4,
      blood_glucose: index % 3 ? 91 + (index * 7) % 23 : null,
    };
  });
  function matches({ from, to } = {}) {
    return rows.filter(row => (!from || row.recorded_at >= from) && (!to || row.recorded_at < to))
      .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id.localeCompare(a.id));
  }
  return {
    async list(bounds, offset = 0, limit = 15) {
      const filtered = matches(bounds);
      return { rows: filtered.slice(offset, offset + limit), total: filtered.length };
    },
    async trend(bounds) { return matches(bounds).reverse(); },
    async save(id, record) {
      if (!rows.some(row => row.id === id)) rows.push({ id, ...record });
    },
    async update(id, record) {
      const row = rows.find(item => item.id === id);
      if (!row) throw new Error('Record no longer exists');
      Object.assign(row, record);
    },
    async remove(id) {
      const index = rows.findIndex(item => item.id === id);
      if (index < 0) throw new Error('Record no longer exists');
      rows.splice(index, 1);
    },
  };
}
