import { button, el, failure, notice } from '../components/dom.js';

export function loginPage(auth, appName) {
  const email = el('input', { id: 'email', class: 'form-control', type: 'email', autocomplete: 'username', required: true });
  const password = el('input', { id: 'password', class: 'form-control', type: 'password', autocomplete: 'current-password', required: true });
  const toggle = button('Show Password', () => {
    password.type = password.type === 'password' ? 'text' : 'password';
    toggle.textContent = password.type === 'password' ? 'Show Password' : 'Hide Password';
  }, 'btn btn-outline-primary', { 'aria-controls': 'password' });
  const remember = el('input', {
    id: 'remember-sign-in', type: 'checkbox', class: 'form-check-input',
    'aria-describedby': 'remember-sign-in-note',
  });
  const submit = button('Sign In', null, 'btn btn-primary save-button', { type: 'submit' });
  const status = el('div');
  const form = el('form', { class: 'login-form', onsubmit: signIn },
    el('div', { class: 'field' }, el('label', { for: 'email' }, 'Email'), email),
    el('div', { class: 'field' }, el('label', { for: 'password' }, 'Password'), password),
    toggle,
    el('div', { class: 'remember-sign-in', lang: 'fil' },
      el('label', { for: remember.id }, remember, 'Tandaan ako sa device na ito'),
      el('p', { id: 'remember-sign-in-note' }, 'I-check kung sarili mong phone o computer ito.')),
    status, submit);

  async function signIn(event) {
    event.preventDefault();
    if (submit.disabled) return;
    status.replaceChildren(notice('Signing in…'));
    submit.disabled = true;
    try {
      const { error } = await auth.signInWithPassword(
        { email: email.value.trim(), password: password.value }, remember.checked,
      );
      if (error) {
        status.replaceChildren(notice(error.code === 'invalid_credentials'
          ? 'Check your email and password, then try again.'
          : failure({ connection: error.name === 'AuthRetryableFetchError' }, 'Sign-in failed. Try again.'), 'danger'));
      }
    } catch (error) {
      status.replaceChildren(notice(failure(error, 'Sign-in failed. Try again.'), 'danger'));
    } finally {
      password.value = '';
      submit.disabled = false;
    }
  }
  return el('section', { class: 'panel login-panel' }, el('h1', {}, 'Sign In'),
    el('p', { class: 'page-intro', lang: 'fil' }, 'Gamitin ang account na ginawa para sa ' + appName + '.'), form);
}
