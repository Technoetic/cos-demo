const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  cube: 'm12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
  layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0 M12 7v5l3 2',
  history: 'M3.2 9a9 9 0 1 1 .7 8 M3 4v5h5 M12 7v5l3 2',
  bell: 'M3.5 17h17l-2-4V9a6.5 6.5 0 0 0-13 0v4z M10 20a2.4 2.4 0 0 0 4 0',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4 M7 5h4v4H7z M13 15h4v4h-4z',
  help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14 M12 17h.01',
  alarm: 'M10 4a2.3 2.3 0 0 1 4 0l8 14a2 2 0 0 1-2 3H4a2 2 0 0 1-2-3z M12 9v4 M12 17h.01',
  scan: 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5 M3 12h18',
  warehouse: 'm2 9 10-6 10 6v12H2z M6 21V10h12v11 M7 14h10 M7 17h10',
  car: 'M3 17V4h3v13m12 0V4h3v13 M2 17h20v3H2z M8.5 14V8h7v6z M6 15h12M5 20v1m14-1v1',
  in: 'M3 13v7h18v-7M12 3v12m-5-5 5 5 5-5',
  out: 'M3 13v7h18v-7M12 15V3M7 8l5-5 5 5',
  focus: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4v16l13-8z',
  reset: 'M3 9a9 9 0 1 1 1 9M3 3v6h6',
  wide: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  narrow: 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
  chevron: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  right: 'M3 12h17m-6-6 6 6-6 6',
  left: 'M21 12H4m6-6-6 6 6 6',
  check: 'm4 13 5 5L20 6',
  close: 'm5 5 14 14M19 5 5 19',
  plus: 'M12 4v16M4 12h16',
  pin: 'M5 10a7 7 0 1 1 14 0c0 5-7 12-7 12S5 15 5 10 M9.5 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  swap: 'M3 7h17l-4-4M21 17H4l4 4',
  send: 'M21 3 3 10l8 3 3 8z M11 13 21 3',
  list: 'M9 5h12M9 12h12M9 19h12 M3 5h1M3 12h1M3 19h1',
  search: 'M16.5 16.5 22 22 M2 10.5a8.5 8.5 0 1 0 17 0 8.5 8.5 0 1 0-17 0',
  refresh: 'M20 11a8 8 0 0 0-14-5l-2 3m0-5v5h5m-5 4a8 8 0 0 0 14 5l2-3m0 5v-5h-5',
  monitor: 'M2 4h20v13H2z M12 17v4M7 21h10 M5 11h3l2-4 3 7 2-4h4',
  activity: 'M2 12h5l3-9 4 18 3-9h5',
  info: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M12 11v6 M12 7h.01',
  ticket: 'M5 5h14v16H5zM9 3h6v4H9zM9 11h6M9 15h5'
};
export function icon(name, size = 18) {
  return `<svg class="icon i-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
export function esc(value) {
  return String(value).replace(/[&<>"']/g, k => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[k]);
}
export const time = value => new Date(value).toTimeString().slice(0, 8);
export const date = value => {
  const d = new Date(value);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('.');
};
export function action(id, symbol, title, cls = 'square') {
  return `<button type="button" class="${cls}" data-act="${id}" aria-label="${title}" title="${title}">${icon(symbol)}</button>`;
}
export function status(text, tone = '') {
  return `<span class="badge ${tone}"><i></i>${esc(text)}</span>`;
}
export function choice(value, label, selected) {
  return `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
}
export function options(items, selected) {
  return items.map(([v,s]) => choice(v,s,selected)).join('');
}
let toastTimer;
export function notify(text, fail = false) {
  const el = document.querySelector('#toast');
  el.classList.toggle('error', fail);
  el.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.textContent = ''; }, 3300);
}
export function modal(title, content, confirm, onConfirm) {
  const dialog = document.querySelector('dialog');
  dialog.innerHTML = `<header><h2 id="dialog-title">${esc(title)}</h2>${action('close','close','닫기')}</header>
    <div class="dialog-text">${content}</div>${confirm ? `<footer><button data-act="close" class="quiet">취소</button><button class="primary" data-act="accept">${confirm}</button></footer>` : ''}`;
  dialog.onclick = e => {
    const act = e.target.closest('button')?.dataset.act;
    if (act === 'accept') { dialog.close(); onConfirm(); }
    if (act === 'close' || (e.target === dialog && !dialog.matches(':hover'))) dialog.close();
  };
  dialog.showModal();
}
