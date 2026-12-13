import { button, el, icon } from './dom.js';

let request;
let installed = false;
const standalone = matchMedia('(display-mode: standalone)');

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  request = event;
});

window.addEventListener('appinstalled', () => {
  request = null;
  installed = true;
  document.querySelectorAll('[data-install-app]').forEach(control => { control.hidden = true; });
});

export function installControl() {
  const action = button([icon('phone'), 'Home Screen'], open, 'btn btn-outline-primary header-action', {
    lang: 'fil', 'aria-label': 'Ilagay sa Home Screen', 'aria-haspopup': 'dialog', 'data-install-app': true,
  });
  action.hidden = installed || standalone.matches || navigator.standalone === true;

  const dialog = el('dialog', { lang: 'fil', 'aria-labelledby': 'install-title' },
    el('h2', { id: 'install-title' }, 'Ilagay sa Home Screen'),
    el('p', {}, 'Kapag may icon na, pindutin ang Vital Signs sa Home Screen para buksan ang app.'),
    el('div', { class: 'install-steps' },
      el('h3', {}, 'Android · Chrome'),
      el('p', {}, 'Buksan ang menu na may tatlong tuldok. Piliin ang Add to Home screen o Install app, tapos pindutin ang Add o Install.'),
      el('h3', {}, 'iPhone · Safari'),
      el('p', {}, 'Pindutin ang Share, tapos Add to Home Screen. I-on ang Open as Web App kung lumabas, saka pindutin ang Add.')),
    button('Isara', () => dialog.close()),
  );
  dialog.addEventListener('close', () => action.focus());

  async function open() {
    if (request) {
      const prompt = request;
      request = null;
      try {
        await prompt.prompt();
        const result = await prompt.userChoice;
        if (result.outcome === 'accepted') {
          installed = true;
          action.hidden = true;
        }
        return;
      } catch { /* The browser can reject the prompt. Show its menu steps below. */ }
    }
    if (dialog.isConnected && !dialog.open) dialog.showModal();
  }

  return { action, dialog };
}
