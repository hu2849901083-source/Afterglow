function el(p, t, c = '', v = '') {
  let a = document.createElement(t);
  a.className = c;
  if (t === 'option') a.value = v;
  a.textContent = v;
  p.append(a);
  return a;
}
const icons = {
  copyTitle: 'M8 7h11v14H8zM5 17H3V3h11v2',
  viewerWindow: 'M3 4h18v16H3zM3 9h18M6 6.5h.1M9 6.5h.1M10 12l5 3-5 3z',
  browserGlobe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  catalogList: 'M3 5h3v3H3zM10 6.5h11M3 11h3v3H3zM10 12.5h11M3 17h3v3H3zM10 18.5h11',
  catalogTag: 'M3 4h9l9 9-8 8-10-10zM7.5 7.5a1.3 1.3 0 1 0 .01 0',
  catalogOrder: 'M4 6h10M4 12h7M4 18h4M18 4v16m-4-4 4 4 4-4',
  ratingStar: 'M12 2.5l2.96 6.08 6.7.94-4.86 4.71 1.18 6.67L12 17.73 6.02 20.9l1.18-6.67-4.86-4.71 6.7-.94Z',
  manualOrder: 'M5 6h14M5 12h14M5 18h14',
  nameOrder: 'M3 17 8 5l5 12M5 13h6M15 7h6l-6 10h6',
  frameImport: 'M3 7h11v14H3zM6 7v14M11 7v14M3 11h3m-3 6h3m5-6h3m-3 6h3M15 5h7m-3.5-3.5v7',
  frameRestore: 'M9 3h11v18H9M12 6h5v9h-5zM6 6 2 10l4 4M2 10h3a4 4 0 0 1 0 8H3',
  frameApply: 'M3 10h18v11H3zM3 10 2 6l18-4 1 4zM6 5l3 3m3-5 3 3M8 15l3 3 5-5',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  silent: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6M22 9l-6 6',
  session: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM7 3v4m10-4v4M3 10h18M10 13v5l5-2.5z',
  confirmDay: 'M5 12l4 4L19 6',
  ticket: 'M3 5H21V9C18 9 18 15 21 15V19H3V15C6 15 6 9 3 9V5ZM15 6V8M15 11V13M15 16V18',
  clap: 'M3 10h18v10H3zM3 10 2 6l18-4 1 4zM6 5l3 3M12 4l3 3',
  box: 'M4 4h16v16H4zM4 8h16M9 12h6',
  watched: 'M4 3h16v18H4zM8 3v4h8V3M8 13l3 3 6-6',
  favoriteOutline: 'M12 2 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z',
  star: 'M12 2 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z',
  bean: 'M19 4C10 1 2 7 4 15c2 7 12 7 16 0 2-4 2-8-1-11ZM8 17c0-5 7-5 8-10',
  adjust: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 7.5v.1',
  film: 'M3 3h18v18H3z M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M7 12h10',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  heart: 'M12 21 3 12C-2 5 7-1 12 6 17-1 26 5 21 12Z',
  plus: 'M12 4v16M4 12h16',
  more: 'M4 12h.1M12 12h.1M20 12h.1',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M9 14h.1M14 14h.1M9 17h.1',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  shuffle: 'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
  play: 'M6 4l14 8-14 8z',
  edit: 'M15 5l4 4M4 20l5-1L21 7l-4-4L5 15z',
  reel: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 21h10M12 6a1.6 1.6 0 1 0 .01 0M12 15a1.6 1.6 0 1 0 .01 0M7.5 10.5a1.6 1.6 0 1 0 .01 0M16.5 10.5a1.6 1.6 0 1 0 .01 0',
};
function icon(p, key) {
  if (key === 'star') {
    const mark = el(p, 'span', 'glyph star emojiStar', '⭐️');
    mark.setAttribute('aria-hidden', 'true');
    p.prepend(mark);
    return;
  }
  let svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'glyph ' + key);
  path.setAttribute('d', icons[key]);
  svg.append(path);
  p.prepend(svg);
}
function settingsCard(d, symbol) {
  d.classList.add('projectionPrefs');
  const head = d.querySelector('h2');
  icon(head, symbol);
  const body = el(d, 'div', 'prefBody');
  const foot = el(d, 'div', 'prefFoot');
  const message = el(foot, 'div', 'prefMessage');
  message.setAttribute('role','status');
  const actions = el(foot, 'div', 'prefActions');
  function section(name, key) {
    const block = el(body, 'section', 'prefBlock');
    const title = el(block, 'div', 'prefHeading');
    if (key) icon(title, key);
    el(title, 'strong', '', name);
    return block;
  }
  return {body, actions, message, section};
}
function prefSwitch(parent, name, value) {
  const toggle = el(parent, 'input', 'prefSwitch');
  toggle.type = 'checkbox';
  toggle.checked = value;
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-label', name);
  return toggle;
}

module.exports = { el, settingsCard, prefSwitch, icon };
