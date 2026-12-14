export function createSessionStorage(key, browser = window) {
  const persistent = availableStorage(browser, 'localStorage');
  const temporary = availableStorage(browser, 'sessionStorage');
  let active = temporary.getItem(key) === null ? persistent : temporary;
  let signingIn = false;

  const storage = {
    getItem: name => active.getItem(name),
    setItem(name, value) {
      active.setItem(name, value);
      if (name === key && signingIn) {
        const other = active === persistent ? temporary : persistent;
        other.removeItem(key);
        signingIn = false;
      }
    },
    removeItem: name => active.removeItem(name),
  };

  function choose(remember) {
    const previous = active;
    active = remember ? persistent : temporary;
    signingIn = true;
    return success => {
      signingIn = false;
      if (!success) active = previous;
    };
  }

  function clear() {
    persistent.removeItem(key);
    temporary.removeItem(key);
  }

  function ownsEvent(session) {
    // Supabase broadcasts session events between tabs. A tab-only session may
    // share that channel, but only the selected storage can authorize its UI.
    try {
      const saved = JSON.parse(storage.getItem(key));
      return (saved?.access_token ?? null) === (session?.access_token ?? null);
    } catch {
      return !session;
    }
  }

  return { storage, choose, ownsEvent, clear };
}

function availableStorage(browser, name) {
  try {
    const device = browser[name];
    const probe = 'vital-signs-auth-storage-check';
    device.setItem(probe, '1');
    device.removeItem(probe);
    return device;
  } catch {
    const memory = new Map();
    return {
      getItem: key => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
      removeItem: key => memory.delete(key),
    };
  }
}
