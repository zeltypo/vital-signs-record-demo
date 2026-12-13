import { button, el, icon } from './dom.js';

const welcomeKey = 'vital-signs-welcome-v1';
let seen = false;

export function createWelcome({ demo, signedIn, sizes, onContinue }) {
  let returnTo;
  const saveCopy = demo ? 'Halimbawang sukat lang. Nabubura ang entries kapag ni-refresh.' : null;
  const openLabel = signedIn || demo ? 'Simulan' : 'Mag-sign in';
  const continueButton = button(openLabel, () => dialog.close(), 'btn btn-primary welcome-start');
  const skip = button('Mamaya na', () => dialog.close(), 'btn btn-outline-primary');
  const dialog = el('dialog', { class: 'welcome-dialog', lang: 'fil', 'aria-labelledby': 'welcome-title' },
    el('span', { class: 'brand-icon welcome-icon' }, icon('activity')),
    el('h2', { id: 'welcome-title', tabindex: '-1' }, 'Mabilis na gabay'),
    el('p', {}, 'Isang lugar para itala at balikan ang mga sukat.'),
    el('div', { class: 'welcome-text-size' },
      el('strong', {}, 'Maliliit ang letra? Subukan ang A+ o A++.'), sizes),
    el('ol', { class: 'welcome-steps' },
      el('li', {}, el('strong', {}, signedIn || demo ? 'Record' : 'Sign In'),
        el('span', {}, signedIn || demo ? 'Ilagay ang mga sukat na nakuha mo.' : 'Gamitin ang email at password na ginawa para sa app.')),
      el('li', {}, el('strong', {}, 'Save Record'), el('span', {}, 'Pindutin ito pagkatapos ilagay ang sukat.')),
      el('li', {}, el('strong', {}, 'History at Trends'), el('span', {}, 'Balikan ang readings o mag-download ng PDF para sa doktor.'))),
    saveCopy ? el('p', { class: 'welcome-note' }, saveCopy) : null,
    el('p', { class: 'welcome-note' }, 'May Gabay sa loob kung gusto mo ng step-by-step na tulong.'),
    el('div', { class: 'welcome-actions' }, skip, continueButton),
  );

  dialog.addEventListener('close', () => {
    seen = true;
    try { localStorage.setItem(welcomeKey, '1'); } catch { /* Optional preference. */ }
    if (returnTo) returnTo.focus();
    else onContinue?.();
  });

  return {
    dialog,
    open(trigger, firstVisitOnly = false) {
      if (dialog.open) return;
      try { seen ||= localStorage.getItem(welcomeKey) === '1'; } catch { /* Optional preference. */ }
      if (firstVisitOnly && seen) return;
      returnTo = trigger;
      dialog.showModal();
      dialog.querySelector('#welcome-title').focus({ preventScroll: true });
    },
  };
}
