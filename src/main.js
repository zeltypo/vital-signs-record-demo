import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/main.css';
import './styles/guide.css';
import { button, el, failure, icon, notice } from './components/dom.js';
import { createGuide } from './components/guide.js';
import { createWelcome } from './components/welcome.js';
import { installControl } from './components/install.js';
import { recordPage } from './pages/record.js';
import { historyPage } from './pages/history.js';

const app = document.querySelector('#app');
const appName = import.meta.env.VITE_APP_NAME || 'Vital Signs Record';
const preferenceKey = 'vital-signs-text-size';
const scales = [
  ['A', 'Standard text, 100%'],
  ['A+', 'Large text, 115%'],
  ['A++', 'Extra large text, 130%'],
];
let scale = 0;
try {
  const saved = Number(localStorage.getItem(preferenceKey));
  if (Number.isInteger(saved) && scales[saved]) scale = saved;
} catch {
  // Browser storage can be disabled.
}
document.documentElement.dataset.scale = scale;
document.title = appName;

const footer = () => el('footer', { class: 'site-footer' },
  'For personal recordkeeping only. Not a substitute for professional medical advice or emergency care.');
let currentPage;
let pageRequest = 0;
let account;
let auth;
let store;
let currentSection;
let main;
let nav;
let consent;
let leaving = false;

function disposePage() {
  pageRequest++;
  currentPage?.dispose?.();
  currentPage = null;
}

function textControls() {
  const choices = scales.map(([label, description], index) => button(label, () => {
    scale = index;
    document.documentElement.dataset.scale = index;
    try { localStorage.setItem(preferenceKey, String(index)); } catch { /* Optional preference. */ }
    app.querySelectorAll('[data-text-scale]').forEach(choice => {
      choice.setAttribute('aria-pressed', String(Number(choice.dataset.textScale) === index));
    });
    currentPage?.resizeText?.();
  }, 'btn scale-option', { 'aria-label': description, 'aria-pressed': String(index === scale), 'data-text-scale': index }));
  return el('div', { class: 'text-controls' }, el('span', {}, 'Text Size'),
    el('div', { class: 'scale-options', role: 'group', 'aria-label': 'Text size' }, choices));
}

function topBar(showName, signOut, guideButton, installButton) {
  return el('header', { class: 'app-header' }, el('div', { class: 'shell header-inner' },
    el('div', { class: 'brand' }, el('span', { class: 'brand-icon' }, icon('activity')), showName ? appName : null),
    el('div', { class: 'header-controls' }, textControls(),
      el('div', { class: 'header-actions' }, guideButton, installButton,
        signOut && button('Sign Out', signOut, 'btn btn-outline-primary sign-out')))));
}

function showStatus(text, kind = 'info', action) {
  disposePage();
  app.replaceChildren(topBar(false), el('main', { class: 'shell login-shell' },
    el('section', { class: 'panel login-panel' },
      el('h1', {}, appName), notice(text, kind), action)), footer());
}

function showLogin(loginPage) {
  disposePage();
  const login = loginPage(auth, appName);
  const welcome = createWelcome({
    demo: false, signedIn: false, sizes: textControls(),
    onContinue: () => login.querySelector('input[type=email]')?.focus(),
  });
  const help = button([icon('question-circle'), 'Gabay'], () => welcome.open(help),
    'btn btn-outline-primary header-action', { lang: 'fil', 'aria-haspopup': 'dialog' });
  const install = installControl();
  app.replaceChildren(topBar(true, null, help, install.action),
    el('main', { class: 'shell login-shell' }, login), footer(), welcome.dialog, install.dialog);
  welcome.open(null, true);
}

function showWorkspace() {
  disposePage();
  consent = __DEMO__ ? null : { granted: false };
  const sections = [
    ['Record', 'plus-circle'],
    ['History', 'clock-history'],
    ['Trends', 'graph-up'],
  ];
  nav = el('nav', { class: 'app-nav', 'aria-label': 'Main navigation' }, sections.map(([label, glyph]) =>
    button([icon(glyph), el('span', {}, label)], () => openPage(label, true), 'btn nav-button', { 'data-page': label })));
  main = el('main', { class: 'shell workspace', id: 'main' });
  const guide = createGuide(__DEMO__, textControls());
  const welcome = createWelcome({ demo: __DEMO__, signedIn: true, sizes: textControls() });
  const install = installControl();
  const guideButton = button([icon('question-circle'), 'Gabay'], () => guide.open(guideButton),
    'btn btn-outline-primary header-action', { lang: 'fil', 'aria-haspopup': 'dialog' });
  app.replaceChildren(
    el('a', { href: '#main', class: 'visually-hidden-focusable skip-link' }, 'Skip to content'),
    topBar(true, __DEMO__ ? null : signOut, guideButton, install.action),
    el('div', { class: 'shell nav-shell' }, nav), main, footer(), guide.dialog, welcome.dialog, install.dialog);
  openPage('Record');
  welcome.open(null, true);
}

async function openPage(section, focusHeading = false) {
  if (currentSection === section && currentPage) return;
  disposePage();
  const request = pageRequest;
  currentSection = section;
  nav.querySelectorAll('button').forEach(item => {
    if (item.dataset.page === section) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  try {
    if (section === 'Record') currentPage = recordPage(store, appName, consent);
    if (section === 'History') currentPage = historyPage(store);
    if (section === 'Trends') {
      main.replaceChildren(notice('Loading trends…'));
      const { trendsPage } = await import('./pages/trends.js');
      if (request !== pageRequest) return;
      currentPage = trendsPage(store);
    }
    main.replaceChildren(currentPage.node);
    if (focusHeading) currentPage.node.querySelector('h1')?.focus();
    currentPage.start?.();
  } catch {
    if (request !== pageRequest) return;
    main.replaceChildren(notice('Could not open this page. Try again.', 'danger'),
      button('Retry', () => { currentPage = null; openPage(section, true); }));
  }
}

async function signOut() {
  leaving = true;
  showStatus('Signing out…');
  try {
    const { error } = await auth.signOut({ scope: 'local' });
    if (error) throw error;
    account = null;
    const { loginPage } = await import('./pages/login.js');
    leaving = false;
    showLogin(loginPage);
  } catch (error) {
    showStatus(failure({ connection: error?.name === 'AuthRetryableFetchError' },
      'Could not complete sign-out. Try again.'), 'danger', button('Retry Sign Out', signOut));
  }
}

async function start() {
  if (__DEMO__) {
    const { createDemoStore } = await import('./services/demo.js');
    store = createDemoStore();
    showWorkspace();
  } else {
    const mode = import.meta.env.VITE_APP_MODE || 'private';
    const { createPrivateServices } = await import('./services/supabase.js');
    const services = mode === 'private' && createPrivateServices(__SUPABASE_URL__, __SUPABASE_KEY__);
    if (!services) {
      showStatus('Setup required. Configure the Supabase project URL and publishable key, then restart or rebuild the app.');
      return;
    }
    ({ auth, store } = services);
    const { loginPage } = await import('./pages/login.js');
    auth.onAuthStateChange((_event, session) => {
      if (leaving) return;
      const id = session?.user?.is_anonymous ? null : session?.user?.id;
      if (id && id !== account) showWorkspace();
      else if (!id && account !== null) showLogin(loginPage);
      account = id || null;
    });
  }
}
start().catch(() => showStatus('Could not start the app. Reload the page or review the setup guide.', 'danger'));
