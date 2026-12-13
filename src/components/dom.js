export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter(value => value != null));
  return node;
}

export function button(label, handler, className = 'btn btn-outline-primary', attrs = {}) {
  return el('button', { type: 'button', class: className, onclick: handler, ...attrs }, label);
}

export function icon(name) {
  return el('i', { class: 'bi bi-' + name, 'aria-hidden': 'true' });
}

export function notice(text, type = 'info') {
  return el('p', { class: 'alert alert-' + type, role: type === 'danger' ? 'alert' : 'status' }, text);
}

export function failure(error, message) {
  return !navigator.onLine || error?.connection
    ? 'Could not connect. Check your internet connection and try again.'
    : message;
}
