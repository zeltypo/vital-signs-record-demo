import { button, el, icon } from './dom.js';

const seenKey = 'vital-signs-guide-seen-v2';
const steps = [
  {
    title: 'Palakihin ang mga letra',
    icon: 'type',
    color: 'amber',
    text: 'Pindutin ang A+ para lumaki ang mga letra o A++ para mas malaki pa. Makikita rin ang mga button na ito sa itaas ng website.',
  },
  {
    title: 'Buksan ang Record',
    icon: 'calendar-check',
    color: 'blue',
    text: 'Sa Record, tingnan ang Date at Time. Nakalagay na ang oras sa Pilipinas. Palitan ang mga ito kung mas maaga mo kinuha ang sukat.',
  },
  {
    title: 'Ilagay ang mga sukat',
    icon: 'heart-pulse',
    color: 'rose',
    text: 'Sa Blood Pressure, ilagay ang unang numero sa Systolic at ang pangalawa sa Diastolic. Ilagay lang ang ibang sukat na nakuha mo. Puwedeng iwanang blangko ang iba.',
  },
  {
    title: 'Pindutin ang Save Record',
    icon: 'check-circle',
    color: 'green',
    text: 'Kapag lumabas ang “Record saved successfully”, makikita mo ang pinakahuling entry sa Latest Record.',
  },
  {
    title: 'Balikan ang History at Trends',
    icon: 'graph-up',
    color: 'violet',
    text: 'Sa History, balikan o itama ang mga entry. Sa Trends, tingnan ang graphs. Pindutin ang PDF para sa doktor para ma-download at ma-print ang readings at graphs ng huling 7 o 30 araw.',
  },
];

export function createGuide(isDemo, sizeControls) {
  let seen = false;
  let index = 0;
  let returnFocus;
  const progress = el('p', { class: 'guide-progress' });
  const title = el('h3', { id: 'guide-step-title', tabindex: '-1' });
  const illustration = el('span', { class: 'guide-icon', 'aria-hidden': 'true' });
  const copy = el('p', { lang: 'fil' });
  const tip = el('p', { class: 'guide-tip', lang: 'fil' });
  const sizing = el('div', { class: 'guide-sizing' }, sizeControls);
  const card = el('div', { class: 'guide-card', lang: 'fil' }, illustration, title, copy, sizing, tip);
  const back = button('Bumalik', () => move(-1), 'btn btn-outline-primary');
  const next = button('Susunod', () => {
    if (index === steps.length - 1) dialog.close();
    else move(1);
  }, 'btn btn-primary guide-next');
  const close = button('Isara', () => dialog.close(), 'btn btn-outline-secondary guide-close', {
    'aria-label': 'Isara ang gabay',
  });
  const dialog = el('dialog', {
    class: 'guide-dialog', lang: 'fil', 'aria-labelledby': 'guide-title',
  },
  el('div', { class: 'guide-heading' }, el('h2', { id: 'guide-title' }, 'Gabay sa Paggamit'), close),
  progress, card, el('div', { class: 'guide-actions' }, back, next));

  dialog.addEventListener('close', () => {
    seen = true;
    try { localStorage.setItem(seenKey, '1'); } catch { /* Optional preference. */ }
    returnFocus?.focus();
  });

  function render() {
    const step = steps[index];
    progress.textContent = 'Hakbang ' + (index + 1) + ' sa ' + steps.length;
    card.dataset.color = step.color;
    illustration.replaceChildren(icon(step.icon));
    title.textContent = step.title;
    title.setAttribute('aria-label', progress.textContent + ': ' + step.title);
    copy.textContent = step.text;
    sizing.hidden = index !== 0;
    tip.hidden = !(isDemo && index === 0);
    tip.textContent = isDemo
      ? 'Subukan gamit ang halimbawang sukat. Nabubura ang mga inilagay kapag ni-refresh ang page. Gumamit ng pribadong bersyon para sa totoong readings.'
      : '';
    back.hidden = index === 0;
    next.textContent = index === steps.length - 1 ? 'Simulan' : 'Susunod';
    title.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  function move(direction) {
    index += direction;
    render();
  }

  return {
    dialog,
    open(trigger, firstVisitOnly = false) {
      if (dialog.open) return;
      try { seen ||= localStorage.getItem(seenKey) === '1'; } catch { /* Optional preference. */ }
      if (firstVisitOnly && seen) return;
      returnFocus = trigger;
      index = 0;
      dialog.showModal();
      render();
    },
  };
}
