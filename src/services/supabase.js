import { createClient } from '@supabase/supabase-js';
import { measurements } from '../utils/validation.js';
import { createSessionStorage } from './session-storage.js';

const fields = ['id', 'recorded_at', ...Object.keys(measurements)].join(',');

export function createPrivateServices(url, key) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    return null;
  }
  const projectRef = new URL(url).hostname.split('.')[0];
  // Keep the default Supabase key so existing remembered sessions still load.
  const storageKey = 'sb-' + projectRef + '-auth-token';
  const sessions = createSessionStorage(storageKey);
  const client = createClient(url, key, {
    auth: { detectSessionInUrl: false, storageKey, storage: sessions.storage },
  });
  const table = () => client.from('vital_signs');
  function unwrap(response) {
    if (response.error) {
      const error = new Error('Request failed');
      error.code = response.error.code;
      error.connection = response.status === 0;
      throw error;
    }
    return response.data;
  }
  function withBounds(query, { from, to } = {}) {
    if (from) query = query.gte('recorded_at', from);
    if (to) query = query.lt('recorded_at', to);
    return query;
  }
  return {
    auth: {
      async signInWithPassword(credentials, remember) {
        const finishSignIn = sessions.choose(remember);
        try {
          const result = await client.auth.signInWithPassword(credentials);
          finishSignIn(!result.error && Boolean(result.data.session));
          return result;
        } catch (error) {
          finishSignIn(false);
          throw error;
        }
      },
      async signOut(options) {
        try {
          return await client.auth.signOut(options);
        } finally {
          // Closing this device's session must still work if remote revocation fails.
          sessions.clear();
        }
      },
      onAuthStateChange(callback) {
        return client.auth.onAuthStateChange((event, session) => {
          if (event === 'INITIAL_SESSION' || sessions.ownsEvent(session)) callback(event, session);
        });
      },
    },
    store: {
      async list(bounds, offset = 0, limit = 15) {
        const response = await withBounds(table().select(fields, { count: 'exact' }), bounds)
          .order('recorded_at', { ascending: false }).order('id', { ascending: false })
          .range(offset, offset + limit - 1);
        if (response.status === 416 && offset) return { rows: [], total: 0 };
        return { rows: unwrap(response), total: response.count };
      },
      async trend(bounds) {
        const rows = [];
        const limit = 250;
        let cursor;
        do {
          let query = withBounds(table().select(fields), bounds);
          if (cursor) {
            query = query.or('recorded_at.gt.' + cursor.recorded_at + ',and(recorded_at.eq.' +
              cursor.recorded_at + ',id.gt.' + cursor.id + ')');
          }
          const batch = unwrap(await query.order('recorded_at').order('id').limit(limit));
          rows.push(...batch);
          cursor = batch.length === limit ? batch.at(-1) : null;
        } while (cursor);
        return rows;
      },
      async save(id, record) {
        const response = await table().insert({ id, ...record });
        if (response.error?.code === '23505') {
          const existing = unwrap(await table().select(fields).eq('id', id).single());
          const sameTime = Date.parse(existing.recorded_at) === Date.parse(record.recorded_at);
          const sameValues = Object.keys(measurements).every(key => existing[key] === record[key]);
          if (sameTime && sameValues) return;
        }
        unwrap(response);
      },
      async update(id, record) {
        unwrap(await table().update(record).eq('id', id).select('id').single());
      },
      async remove(id) {
        unwrap(await table().delete().eq('id', id).select('id').single());
      },
    },
  };
}
