const { el, icon } = require('../ui/elements');
const { displayTags, tagName, isOrigin } = require('../domain/tags');

function createLibrary(cinemaView) {
  // Sort only filtered copies to preserve the manual order of the library.
  function orderFilms(result) {
    if (cinemaView.ordering === '最近观看') {
      const latest = new Map(result.map(row => [row, cinemaView.datesOf(row)[0] || '']));
      result.sort((a,b) => latest.get(b).localeCompare(latest.get(a)));
    }
    if (cinemaView.ordering === '评分最高') result.sort((a, b) => (b.stars || 0) - (a.stars || 0));
    if (cinemaView.ordering === '按片名') result.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
    return result;
  }

  function renderFilmCard(b, y, posters, lazy = false) {
    let cover = el(b, 'div', 'cover');
    const image = cinemaView.photo(cover, y.poster, y.title);
    if (image && lazy) {
      image.loading = 'lazy';
      image.decoding = 'async';
    }
    if (cinemaView.selected === y && posters) {
      const mark = el(cover, 'span', 'onScreenBookmark', '屏');
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', '正在放映厅大屏展示');
      b.removeAttribute('title');
    }
    el(b, 'strong', '', y.title).classList.add('agUserText');
    el(b, 'small', '', ('⭐️'.repeat(y.stars || 0) || y.status) + '  ' + (cinemaView.datesOf(y)[0] || ''));
    let group = el(b, 'em', 'tagLine');
    for (let label of displayTags(y.tags))
      cinemaView.tint(el(group, 'span', '', label), label);
  }

  function library(shell, history) {
    let main = el(shell, 'main', 'library');
    let title = el(main, 'div', 'cap');
    el(title, 'h2', '', cinemaView.page);
    if (cinemaView.page === '观影日历') {
      const back = cinemaView.btn(title, '返回放映厅', () => cinemaView.goPage('放映厅'), 'calendarBack');
      icon(back, 'left');
    }
    if (cinemaView.page === '观影日历') {
      cinemaView.calendar(main, history);
      return;
    }
    const tabs = el(main, 'div', 'catalogTools');
    const toggle = cinemaView.btn(tabs, '', () => {
      cinemaView.mode = cinemaView.mode === '列表' ? '海报' : '列表';
      syncView();
      grid();
    }, 'catalogView');
    function syncView() {
      const list = cinemaView.mode === '列表';
      toggle.textContent = list ? '海报' : '列表';
      icon(toggle, list ? 'film' : 'catalogList');
      toggle.title = '切换到' + toggle.textContent + '视图';
      toggle.setAttribute('aria-label', toggle.title);
    }
    syncView();
    function menu(key, label, build) {
      const trigger = cinemaView.btn(tabs, '', () => {
        if (panel.matches(':popover-open')) return panel.hidePopover();
        panel.replaceChildren();
        build(panel);
        panel.showPopover();
        const rect = trigger.getBoundingClientRect();
        const bounds = panel.getBoundingClientRect();
        panel.style.left = Math.max(8, Math.min(rect.left, innerWidth - bounds.width - 8)) + 'px';
        panel.style.top = Math.max(8, Math.min(rect.bottom + 7, innerHeight - bounds.height - 8)) + 'px';
        trigger.setAttribute('aria-expanded', 'true');
        panel.querySelector('input,button[aria-pressed=true],button')?.focus({preventScroll:true});
      }, 'catalogMenu');
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-expanded', 'false');
      const panel = el(main, 'div', 'catalogPanel ' + key);
      panel.popover = 'auto';
      panel.setAttribute('role','dialog');
      panel.setAttribute('aria-label', label);
      panel.ontoggle = () => trigger.setAttribute('aria-expanded', String(panel.matches(':popover-open')));
      return trigger;
    }
    const tagCounts = new Map();
    for (const row of cinemaView.rows)
      for (const tag of new Set((row.tags || '').split(/\s+/).filter(Boolean).map(tagName)))
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    cinemaView.filterTag = tagName(cinemaView.filterTag);
    if (!tagCounts.has(cinemaView.filterTag)) cinemaView.filterTag = '';
    const tagMenu = menu('catalogTags', '筛选标签', panel => {
      const find = el(panel, 'input');
      find.autofocus = true;
      find.type = 'search';
      find.placeholder = '搜索标签';
      find.setAttribute('aria-label', '搜索标签');
      const content = el(panel, 'div', 'catalogGroups');
      function option(parent, tag) {
        const b = cinemaView.btn(parent, '', () => {
          cinemaView.filterTag = cinemaView.filterTag === tag ? '' : tag;
          panel.hidePopover();
          syncMenus();
          grid();
          tagMenu.focus({preventScroll:true});
        });
        b.setAttribute('aria-pressed', String(tag === cinemaView.filterTag));
        cinemaView.tint(el(b, 'i'), tag);
        el(b, 'span', '', tag);
        el(b, 'small', '', tagCounts.get(tag));
      }
      function showTags() {
        content.replaceChildren();
        const needle = find.value.trim().toLowerCase();
        const keys = [...tagCounts.keys()].filter(t => t.toLowerCase().includes(needle));
        for (const [label, origin] of [['剧种', true], ['类型', false]]) {
          const group = keys.filter(tag => isOrigin(tag) === origin)
            .sort((a, b) => tagCounts.get(b) - tagCounts.get(a) || a.localeCompare(b, 'zh-CN'));
          if (!group.length) continue;
          el(content, 'small', 'catalogLabel', label);
          const area = el(content, 'div', 'catalogOptions');
          for (const tag of group) option(area, tag);
        }
        if (!keys.length) el(content, 'small', 'catalogLabel', '没有匹配的标签');
      }
      find.oninput = showTags;
      showTags();

    });
    const orders = ['手动排序','最近观看','评分最高','按片名'];
    const sortMenu = menu('catalogSort', '影片排序', panel => {
      for (const [i, name] of orders.entries()) {
        const b = cinemaView.btn(panel, name, () => {
          cinemaView.ordering = name;
          panel.hidePopover();
          syncMenus();
          grid();
          sortMenu.focus({preventScroll:true});
        });
        icon(b, ['manualOrder','clock','ratingStar','nameOrder'][i]);
        b.setAttribute('aria-pressed', String(name === cinemaView.ordering));
      }
    });
    function syncMenus() {
      tagMenu.replaceChildren();
      el(tagMenu, 'span', '', cinemaView.filterTag || '所有标签');
      tagMenu.title = cinemaView.filterTag || '所有标签';
      icon(tagMenu, 'catalogTag');
      sortMenu.textContent = cinemaView.ordering;
      icon(sortMenu, 'catalogOrder');
    }
    syncMenus();
    const search = el(tabs, 'input');
    search.type = 'search';
    search.placeholder = '片名、演员、标签、短评';
    search.setAttribute('aria-label', '搜索片库');
    search.value = cinemaView.query;
    search.oninput = () => {
      cinemaView.query = search.value;
      grid();
    };
    const filterRow = el(main, 'div', 'catalogFilterRow');
    const filters = el(filterRow, 'div', 'watchRadio');
    const count = el(filterRow, 'small', 'catalogCount');
    count.setAttribute('aria-live', 'polite');
    filters.setAttribute('role', 'radiogroup');
    filters.setAttribute('aria-label', '片库筛选');
    const states = ['全部', '收藏', '看过', '在看', '想看', '未分类'];
    if (!states.includes(cinemaView.status)) cinemaView.status = '全部';
    function chooseStatus(i, refresh = true) {
      cinemaView.status = states[i];
      for (const [j, chip] of Array.from(filters.children).entries()) {
        chip.tabIndex = i === j ? 0 : -1;
        chip.setAttribute('aria-checked', String(i === j));
      }
      if (refresh) grid();
    }
    states.forEach((label,i) => {
      const chip = cinemaView.btn(filters, label, () => chooseStatus(i));
      chip.setAttribute('role','radio');
      chip.onkeydown = e => {
        const step = {ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1}[e.key];
        if (!step && !['Home','End'].includes(e.key)) return;
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? states.length-1 : (i+step+states.length)%states.length;
        chooseStatus(next);
        filters.children[next].focus();
      };
    });
    chooseStatus(states.indexOf(cinemaView.status), false);
    let box = el(main, 'div');
    function grid() {
      cinemaView.scheduleUiSave();
      box.replaceChildren();
      let result = cinemaView.rows.filter(
        (y) =>
          (cinemaView.status === '全部' ||
            (cinemaView.status === '收藏' ? y.fav : y.status === cinemaView.status)) &&
          (!cinemaView.filterTag || (y.tags || '').split(/\s+/).some(tag => tagName(tag) === cinemaView.filterTag)) &&
          [y.title, y.tags, y.journal, y.review, y.doubanReview, y.cast, y.director]
            .join(' ')
            .toLowerCase()
            .includes(cinemaView.query.trim().toLowerCase()),
      );
      orderFilms(result);
      let manual = cinemaView.ordering === '手动排序';
      count.textContent = result.length + ' 部 / 点击编辑' + (manual ? ' · 拖动排序' : '');
      if (!result.length) {
        el(
          box,
          'p',
          '',
          cinemaView.page === '收藏' && !cinemaView.query && !cinemaView.filterTag
            ? '还没有收藏，点击放映厅的爱心来收藏影片。'
            : '没有匹配的影片。',
        );
        cinemaView.btn(box, '查看全部影片', () => cinemaView.goPage('我的片库'));
      }
      let cards = el(box, 'div', cinemaView.mode === '海报' ? 'cards' : 'list');
      for (let y of result) {
        let b = cinemaView.btn(cards, '', () => cinemaView.edit(y), cinemaView.selected === y ? 'picked' : '');
        b.draggable = manual;
        b.title = y.title;
        if (manual) {
          b.ondragstart = (e) => {
            cinemaView.drag = y;
            e.dataTransfer.setData('text/plain', y.id);
            b.classList.add('pulling');
          };
          b.ondragover = (e) => {
            if (cinemaView.drag && y !== cinemaView.drag) {
              e.preventDefault();
              b.classList.add('target');
            }
          };
          b.ondragleave = () => b.classList.remove('target');
          b.ondrop = async (e) => {
            e.preventDefault();
            b.classList.remove('target');
            if (!cinemaView.drag || cinemaView.drag === y) return;
            let reordered = result.filter((t) => t !== cinemaView.drag);
            reordered.splice(result.indexOf(y), 0, cinemaView.drag);
            let pos = 0;
            let visible = new Set(result);
            let next = cinemaView.rows.map((t) => (visible.has(t) ? reordered[pos++] : t));
            cinemaView.drag = null;
            try {
              await cinemaView.commit(next, cinemaView.selected.id);
            } catch (err) {
              alert(cinemaView.uiText(err.message));
            }
          };
          b.ondragend = () => {
            cinemaView.drag = null;
            b.classList.remove('pulling');
            cards.querySelectorAll('.target').forEach((t) => t.classList.remove('target'));
          };
        }
        renderFilmCard(b, y, cinemaView.mode === '海报');
      }
    }
    grid();
  }

  return { orderFilms, renderFilmCard, library };
}

module.exports = { createLibrary };
