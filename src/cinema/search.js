const { el, icon } = require('../ui/elements');
const { labels } = require('../domain/labels');

function createSearch(cinemaView) {
  function hallSearch(tools) {
    const box = el(tools, 'form', 'hallSearch');
    box.setAttribute('role', 'search');
    const input = el(box, 'input');
    input.type = 'search';
    input.placeholder = '搜索片库';
    input.setAttribute('aria-label', '搜索我的片库');
    input.autocomplete = 'off';
    const submit = el(box, 'button', 'hallConfirm');
    submit.type = 'submit';
    submit.title = '确认放映';
    submit.setAttribute('aria-label', submit.title);
    icon(submit, 'search');
    el(submit, 'i', 'hallCheck').setAttribute('aria-hidden','true');
    const menu = el(box, 'div', 'hallMatches');
    menu.hidden = true;
    menu.id = 'hall-' + crypto.randomUUID();
    menu.setAttribute('role','listbox');
    input.setAttribute('role','combobox');
    input.setAttribute('aria-controls',menu.id);
    input.setAttribute('aria-autocomplete','list');
    const normalize = value => String(value || '').normalize('NFKC').toLowerCase().trim();
    let matches = [], index = -1;
    function show(open) {
      menu.hidden = !open;
      input.setAttribute('aria-expanded', String(open));
      if (!open) input.removeAttribute('aria-activedescendant');
    }
    function choose(i) {
      menu.children[index]?.setAttribute('aria-selected','false');
      index = i;
      const option = menu.children[i];
      if (!option) return;
      option.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',option.id);
      if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
      if (option.offsetTop + option.offsetHeight > menu.scrollTop + menu.clientHeight)
        menu.scrollTop = option.offsetTop + option.offsetHeight - menu.clientHeight;
    }
    function find() {
      const term = normalize(input.value);
      menu.replaceChildren();
      index = -1;
      matches = [];
      show(!!term);
      if (!term) return;
      const groups = [[], [], [], []];
      for (const row of cinemaView.rows) {
        const title = normalize(row.title);
        if (title === term) groups[0].push(row);
        else if (title.startsWith(term)) groups[1].push(row);
        else if (title.includes(term)) groups[2].push(row);
        else if ([row.director,row.cast,row.tags,row.douban].some(value => normalize(value).includes(term)))
          groups[3].push(row);
      }
      matches = groups.flat();
      if (!matches.length) el(menu,'small','hallEmpty','片库里没有匹配的影片');
      matches.forEach((row,i) => {
        const option = el(menu,'div','hallOption');
        option.id = menu.id + '-' + i;
        option.setAttribute('role','option');
        el(option,'strong','',row.title).classList.add('agUserText');
        el(option,'small','',[row.status,cinemaView.datesOf(row)[0] || labels(row.director)].filter(Boolean).join(' · '));
        option.onmousedown = event => event.preventDefault();
        option.onclick = () => cinemaView.feature(row);
      });
      choose(matches.length ? 0 : -1);
    }
    input.oninput = find;
    input.onfocus = find;
    box.onfocusout = event => { if (!box.contains(event.relatedTarget)) show(false); };
    input.onkeydown = event => {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        input.value = '';
        show(false);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (menu.hidden) find();
        if (matches.length) choose((index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
      }
    };
    box.onsubmit = event => {
      event.preventDefault();
      if (menu.hidden) find();
      if (matches[index]) cinemaView.feature(matches[index]);
      else input.focus();
    };
    show(false);
  }

  return { hallSearch };
}

module.exports = { createSearch };
