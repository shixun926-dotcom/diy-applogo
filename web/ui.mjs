const paths = {
  plus:'M12 5v14M5 12h14', x:'M6 6l12 12M6 18L18 6', check:'M4 12l5 5L20 6',
  down:'M6 9l6 6 6-6', left:'M15 6l-6 6 6 6', right:'M9 6l6 6-6 6',
  pen:'M14.5 5.5l4 4M4 20l4.5-1L21 6.5a1.5 1.5 0 0 0 0-2l-2-2a1.5 1.5 0 0 0-2 0L4.5 15z',
  settings:'M4 7h4m4 0h8M4 17h9m4 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0zm5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z',
  cube:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  folder:'M3 6a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
  book:'M12 6Q9 3 2 5v14q7-2 10 1 3-3 10-1V5Q15 3 12 6zM12 6v14',
  search:'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 1 1 13.6 0zm-1.6 5L21 21',
  undo:'M3 5v6h6M3.5 11a8.5 8.5 0 1 1 1 6',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7',
  upload:'M6 17a5 5 0 0 1-.2-9.9 6.5 6.5 0 0 1 12.6 1.3A4.5 4.5 0 0 1 18 17M12 21V10m-4 4 4-4 4 4',
  image:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM3 17l5-5 4 4 5-6 4 4M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  file:'M13 2H5v20h14V8zM13 2v6h6M8 14h8m-4-4v8',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  success:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12l3 3 5-6',
  phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
  sync:'M3 10a9 9 0 0 1 16-4l2 2m0-5v5h-5M21 14a9 9 0 0 1-16 4l-2-2m0 5v-5h5'
};
export const $ = id => document.getElementById(id);
export function glyph(name) {
  return `<svg aria-hidden="true" class="ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(i => i.outerHTML = glyph(i.dataset.icon));
export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
let timer;
export function notice(text) {
  clearTimeout(timer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  timer = setTimeout(() => $('toast').hidden = true, 3800);
}
export function errorText(msg = '') {
  $('err').textContent = msg;
  $('err').hidden = !msg;
}
export const close = () => $('modal').close();
$('close').onclick = close;
$('modal').oncancel = e => { if ($('close').hidden) e.preventDefault(); };

export function action(label, fn = close, style = '') {
  const btn = el('button', 'btn ' + style, label);
  btn.onclick = async () => {
    errorText();
    btn.disabled = true;
    try { await fn(); }
    catch (err) { errorText(err.message); }
    finally { btn.disabled = false; }
  };
  $('actions').append(btn);
  return btn;
}
// Project data is assigned via textContent or form values, never parsed as markup.
export function dialog(title, html, locked = false) {
  $('dialog-title').textContent = title;
  $('body').innerHTML = html;
  $('actions').replaceChildren();
  $('close').hidden = locked;
  errorText();
  if (!$('modal').open) $('modal').showModal();
  $('modal').scrollTop = 0;
}
export function confirmAction(title, message, label, fn, destructive = false) {
  dialog(title, '<p id="confirm-text"></p>');
  $('confirm-text').textContent = message;
  action('取消');
  action(label, async () => { await fn(); close(); }, destructive ? 'danger' : 'primary');
}
export function download(blob, filename) {
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
