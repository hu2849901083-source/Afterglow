const { el, icon } = require('../ui/elements');
const { cinemaMenus } = require('../ui/menus');
const { attachHolo } = require('../ui/hologram');
const { formatDate, viewingLabel } = require('../domain/labels');
const { displayTags } = require('../domain/tags');

function createHall(cinemaView) {
  function favoriteFeedback(node, liked) {
    cinemaView.playFx('favorite', liked ? 1 : 0.62);
    node.classList.remove('filing', 'releasing');
    node.classList.add(liked ? 'filing' : 'releasing');
  }

  function draw() {
    drawPage();
    const shell = cinemaView.root.querySelector('.lobby');
    if (!shell || cinemaView.page === '观影日历') { cinemaView.root.classList.remove('fixedRegions'); return; }
    cinemaView.root.classList.add('fixedRegions');
    const main = shell.querySelector('main.library, main.dbPanel');
    let content;
    if (main) {
      main.classList.add('fixedPage');
      content = main.matches('.dbPanel') ? main.querySelector('.dbResults') : main.querySelector('.catalogFilterRow')?.nextElementSibling;
    }
    shell.style.setProperty('--fixed-mast-height', shell.querySelector('.mast').offsetHeight + 'px');
    const viewport = el(main || shell, 'div', 'pageViewport');
    const scroll = el(viewport, 'div', 'pageScroll');
    if (main && content) {
      const stopPage = cinemaView.transport(scroll, false, undefined, true);
      const previous = cinemaView.releaseMenus;
      cinemaView.releaseMenus = () => { stopPage(); previous(); };
    }
    scroll.tabIndex = 0;
    scroll.setAttribute('aria-label', cinemaView.page + '内容');
    if (main) { if (content) scroll.append(content); }
    else for (const child of Array.from(shell.children)) {
      if (!child.matches('.wall,.mast,.pageViewport')) scroll.append(child);
    }
    const update = () => viewport.classList.toggle('scrolled', scroll.scrollTop > 0);
    scroll.addEventListener('scroll', update, { passive: true });
    update();
  }

  function drawPage() {
    cinemaView.scheduleUiSave();
    cinemaView.root.afterglowCleanup();
    cinemaView.releaseMenus = cinemaMenus(cinemaView.root);
    cinemaView.root.replaceChildren();
    let x = cinemaView.selected,
      home = cinemaView.page === '放映厅';
    let shell = el(cinemaView.root, 'div', home ? 'lobby' : 'lobby archive');
    let wall = el(shell, 'div', 'wall' + (x?.wide ? '' : ' soft'));
    if (x) cinemaView.photo(wall, x.wide || x.poster);
    if (x && !x.wide) shell.classList.add('portraitMode');
    let nav = el(shell, 'header', 'mast'),
      brand = cinemaView.btn(nav, '', () => cinemaView.goPage('放映厅'), 'brand');
    brand.setAttribute('aria-label', 'AFTERGLOW · 返回放映厅');
    icon(brand, 'reel');
    el(brand, 'span', '', 'AFTERGLOW');
    let links = el(nav, 'div', 'links');
    const sections = ['放映厅', '我的片库', '豆瓣'];
    let active = Math.max(0, sections.indexOf(cinemaView.page));
    for (let [i, v] of sections.entries()) {
      let button = cinemaView.btn(
        links,
        v,
        () => cinemaView.goPage(v, v === '收藏' ? '收藏' : '全部'),
        cinemaView.page === v ? 'current' : '',
      );
      icon(button, ['reel', 'film', 'bean'][i]);
      button.title = v;
    }
    let lens = el(links, 'i', 'lens');
    lens.style.setProperty('--idx', active);
    if (
      cinemaView.recentDock !== null &&
      cinemaView.recentDock !== active &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      lens.animate(
        [
          { transform: 'translateX(' + cinemaView.recentDock * 100 + '%)' },
          { transform: 'translateX(' + ((active + cinemaView.recentDock) / 2) * 100 + '%) scale(1.24,.90)' },
          { transform: 'translateX(' + active * 100 + '%)' },
        ],
        { duration: 390, easing: 'cubic-bezier(.2,.75,.23,1)' },
      );
    cinemaView.recentDock = active;
    links.onpointermove = (e) => {
      let r = links.getBoundingClientRect();
      links.style.setProperty('--shine', e.clientX - r.left + 'px');
    };
    const tools = el(nav, 'div', 'tools');
    function action(label, key, handler, className) {
      const button = cinemaView.btn(tools, '', handler, 'mastAction ' + className);
      button.setAttribute('aria-label', label);
      icon(button, key);
      el(button, 'span', 'mastLabel', label);
    }
    if (home) cinemaView.hallSearch(tools);
    action('添加记录', 'plus', () => cinemaView.edit(), 'record');

    if (cinemaView.page === '豆瓣') {
      cinemaView.dbPanel(shell);
      return;
    }
    if (!x) {
      const welcome = el(shell,'section','welcome');
      el(welcome,'h1','','从下一部电影开始');
      cinemaView.btn(welcome,'添加影片',()=>cinemaView.edit(),'gold');
      cinemaView.btn(welcome,'导入片库',()=>cinemaView.transfer(true),'ticket');
      return;
    }
    let history = cinemaView.events();
    if (home) {
      shell.addEventListener('click', event => {
        if (event.target.closest('button,input,select,textarea,a,dialog,.mast,.rail,.spool,.reopen,.heroPortrait')) return;
        if (event.target === shell || event.target.closest('.wall,.stage')) cinemaView.edit(x);
      });
      if (x.wide) {
        wall.style.cursor = 'pointer';
        wall.setAttribute('role', 'button');
        wall.setAttribute('aria-label', '编辑' + x.title);
        wall.tabIndex = 0;
        wall.onkeydown = event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); cinemaView.edit(x); }
        };
      }
      if (!x.wide) {
        let portrait = el(shell, 'div', 'heroPortrait');
        cinemaView.photo(portrait, x.poster, x.title);
        portrait.style.cursor = 'pointer';
        portrait.setAttribute('role', 'button');
        portrait.setAttribute('aria-label', '编辑' + x.title);
        portrait.tabIndex = 0;
        portrait.onclick = () => cinemaView.edit(x);
        portrait.onkeydown = event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); cinemaView.edit(x); }
        };
        cinemaView.releaseHolo = attachHolo(portrait);
      }
      let stage = el(shell, 'section', 'stage' + (cinemaView.folded ? ' folded' : '')),
        info = el(stage, 'div', 'billing');
      if (cinemaView.returnState) {
        let backBtn = cinemaView.btn(
          info,
          '返回' + (cinemaView.returnState.day ? formatDate(cinemaView.returnState.day) : cinemaView.returnState.page),
          cinemaView.back,
          'back',
        );
        icon(backBtn, 'left');
      }
      el(info, 'h1', x.title.length > 6 ? 'long' : '', x.title).classList.add('agUserText');
      let meta = el(info, 'div', 'meta');
      if (x.stars) el(meta, 'span', 'rating', '⭐️'.repeat(x.stars));
      for (let tag of displayTags(x.tags).slice(0, 4))
        cinemaView.btn(
          meta,
          tag,
          () => {
            cinemaView.returnState = null;
            cinemaView.page = '我的片库';
            cinemaView.mode = '海报';
            cinemaView.day = cinemaView.query = '';
            cinemaView.status = '全部';
            cinemaView.filterTag = tag;
            draw();
            cinemaView.root.scrollTop = 0;
          },
          'genre',
        );
      meta.querySelectorAll('.genre').forEach((node) => cinemaView.tint(node, node.textContent));
      let details = el(info, 'div', 'credits');
      let cast = x.cast;
      try {
        if (typeof cast === 'string' && cast.startsWith('[')) cast = JSON.parse(cast).join('、');
      } catch {}
      const credit = el(details, 'span');
      el(credit, 'span', 'activeViewing', cinemaView.activeDay ? formatDate(cinemaView.activeDay) + '  ' + viewingLabel(x, cinemaView.activeDay) : x.status);
      if (cast) credit.append((cinemaView.uiLanguage==='en'?'   ·   Cast  ':'   ·   主演  ') + String(cast).split('、').slice(0, 3).join('、'));
      let desc = x.review || x.doubanReview || x.summary;
      if (desc) el(info, 'div', 'summary', desc);
      let actions = el(info, 'div', 'actions');
      let ticket = cinemaView.btn(actions, '', cinemaView.gaze, 'pass');
      ticket.title = '打开 GAZE 放映厅';
      icon(ticket, 'play');
      let stamp = el(ticket, 'div', 'stamp', '进入放映厅');
      el(stamp, 'small', '', 'GAZE  ·  ADMIT ONE');
      el(ticket, 'span', 'barcode');
      const detail = cinemaView.btn(actions, '', () => cinemaView.stub(x), 'moreInfo');
      detail.setAttribute('aria-label', '观影票根');
      icon(detail, 'ticket');
      detail.querySelector('svg').classList.replace('ticket', 'stubIcon');
      const imprint = el(detail, 'span', 'stubPrint', '观影票根');
      el(imprint, 'small', '', 'FILM STUB');
      const holder = el(actions, 'span', 'saveCue');
      const mark = cinemaView.ib(
        holder,
        'heart',
        x.fav ? '取消收藏' : '加入收藏',
        async () => {
          if (cinemaView.busy) return;
          const keyboard = mark.matches(':focus-visible');
          const liked = !x.fav;
          await cinemaView.commit(cinemaView.rows.map(y => y === x ? { ...x, fav: liked } : y), x.id);
          const cue = cinemaView.root.querySelector('.actions .saveCue');
          if (cue && cinemaView.selected?.id === x.id) favoriteFeedback(cue, liked);
          if (keyboard) cue?.querySelector('button')?.focus({preventScroll:true});
        },
        x.fav ? 'filmMark liked' : 'filmMark',
      );
      mark.setAttribute('aria-pressed', String(!!x.fav));
      if (x.fav && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (let angle of [-63, -32, 0, 32, 63, 110, 250]) {
          const ray = el(holder, 'i', 'stampRay');
          ray.style.setProperty('--ray', angle + 'deg');
          ray.setAttribute('aria-hidden', 'true');
        }
      }
      cinemaView.chronology(stage, history, x);
      cinemaView.projector(shell, x);
      let below = el(shell, 'div', 'below'),
        shelf = el(below, 'section', 'shelf');

      let counts = el(shelf, 'div', 'counts');
      const priority = ['收藏','在看','想看','看过'];
      const groups = new Map(priority.map(key => [key, []]));
      for (const row of cinemaView.rows) {
        groups.get(row.status)?.push(row);
        if (row.fav && row.status !== '收藏') groups.get('收藏').push(row);
      }
      for (const filter of priority) {
        const items = groups.get(filter);
        let b = cinemaView.btn(counts, '', () => showShelf(filter));
        b.dataset.filter = filter;
        let stamp = el(b, 'i', 'medallion');
        icon(stamp, { 在看: 'clap', 想看: 'ticket', 看过: 'watched', 收藏: 'favoriteOutline' }[filter]);
        let print = el(b, 'div', 'coupon');
        el(print, 'span', '', filter === '看过' ? '已看' : filter);
        el(
          print,
          'small',
          '',
          { 在看: 'ON AIR', 想看: 'ADMIT ONE', 看过: 'ARCHIVE', 收藏: 'FAVORITE' }[filter],
        );
        el(b, 'b', '', cinemaView.counter(items.length));
      }
      const strip = el(shelf, 'div', 'library hallShelf');
      const cards = el(strip, 'div', 'cards hallCards');
      cards.setAttribute('role','region');
      function showShelf(filter) {
        const viewport = cards.closest('.pageScroll');
        const top = viewport?.scrollTop || 0;
        // Reserve the current row before replacing it, even if the next category is empty.
        if (top) cards.style.minHeight = Math.ceil(cards.getBoundingClientRect().height) + 'px';
        else cards.style.removeProperty('min-height');
        cinemaView.hallFilter = filter;
        for (const ticket of counts.children) ticket.setAttribute('aria-pressed',String(ticket.dataset.filter === filter));
        const next = document.createDocumentFragment();
        cards.setAttribute('aria-label',filter + '影片');
        const films = cinemaView.orderFilms([...(groups.get(filter) || [])]);
        for (const row of films) {
          const card = cinemaView.btn(next, '', () => cinemaView.feature(row), cinemaView.selected === row ? 'picked' : '');
          card.title = row.title;
          card.setAttribute('aria-label','在大屏展示《' + row.title + '》');
          cinemaView.renderFilmCard(card, row, true, true);
        }
        if (!next.childElementCount) el(next, 'p', 'hallEmpty', '暂无「' + filter + '」影片');
        cards.replaceChildren(next);
        cards.scrollLeft = 0;
        stopCards();
        if (viewport && viewport.scrollTop !== top) viewport.scrollTop = top;
      }
      const stopCards = cinemaView.transport(cards, true, undefined, true);
      const previous = cinemaView.releaseMenus;
      cinemaView.releaseMenus = () => { stopCards(); previous(); };
      cards.onkeydown = event => {
        if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.stopPropagation();
        event.preventDefault();
        const card = event.target.closest('button');
        const next = event.key === 'ArrowRight' ? card?.nextElementSibling : card?.previousElementSibling;
        next?.focus({preventScroll:true});
        next?.scrollIntoView({block:'nearest',inline:'nearest'});
      };
      showShelf(cinemaView.hallFilter || priority.find(filter => groups.get(filter).length) || '收藏');

      return;
    }
    cinemaView.library(shell, history);
  }

  return { favoriteFeedback, draw };
}

module.exports = { createHall };
