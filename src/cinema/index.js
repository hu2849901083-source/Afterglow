const { demoFilms } = require('./demo');
const { createTags } = require('./tags');
const { createPosterSettings } = require('./poster-settings');
const { createTransport } = require('./transport');
const { createTimeline } = require('./timeline');
const { createDouban } = require('./douban');
const { createFrames } = require('./frames');
const { createTickets } = require('./tickets');
const { createEditor } = require('./editor');
const { createTransfer } = require('./transfer');
const { createRoutes } = require('./routes');
const { createProjector } = require('./projector');
const { createCalendar } = require('./calendar');
const { createLibrary } = require('./library');
const { createSearch } = require('./search');
const { createHall } = require('./hall');
const { audioControls } = require('../audio/controls');
const { filmLanguageKey, localizeLabel, translatePanel, prefsLanguageKey } = require('../ui/language');
const { orderedFilm, today, viewingDays } = require('../domain/viewings');
const { el, icon } = require('../ui/elements');
const { formatDate, viewingLabel } = require('../domain/labels');
const { cinemaMenus } = require('../ui/menus');
const { watchCinemaScroll } = require('../ui/scroll');

function cinema(
  root,
  initial,
  save,
  request,
  note,
  stills,
  settings = {},
  snapshot = null,
  persistSnapshot = async () => {},
  soundFile,
  saveUi,
  cachePoster,
  openDouban = () => { throw Error('请在 Obsidian 内置网页浏览器中打开豆瓣'); },
  openWebsite = async () => { throw Error('请在 Obsidian 中打开'); },
  openExternalWebsite = async () => { throw Error('请在 Obsidian 中打开'); },
  visitLibrary = async () => {},
) {
  let demoRetired = !!settings.demoRetired || initial.some(row=>!row.demo);
  const persist = save;
  save = async (next, preferences) => {
    const real = next.filter(row=>!row.demo);
    const retired = demoRetired || real.length>0;
    await persist(real, {...preferences, ...(retired?{demoRetired:true}:{})});
    if (retired) {
      demoRetired = true;
      settings.demoRetired = true;
      prefs.demoRetired = true;
      root.dispatchEvent(new Event('afterglow-demo-retired',{bubbles:true}));
    }
  };
  // The page modules share only this leaf’s mutable state and explicit callbacks.
  const cinemaView = {
    get prefs() { return prefs; },
    set prefs(value) { prefs = value; },
    get rows() { return rows; },
    get realRows() { return rows.filter(row=>!row.demo); },
    set rows(value) { rows = value; },
    get page() { return page; },
    set page(value) { page = value; },
    get repairController() { return repairController; },
    set repairController(value) { repairController = value; },
    get dbBusy() { return dbBusy; },
    set dbBusy(value) { dbBusy = value; },
    get folded() { return folded; },
    set folded(value) { folded = value; },
    get activeDay() { return activeDay; },
    set activeDay(value) { activeDay = value; },
    get syncController() { return syncController; },
    set syncController(value) { syncController = value; },
    get dbSelected() { return dbSelected; },
    set dbSelected(value) { dbSelected = value; },
    get dbSearch() { return dbSearch; },
    set dbSearch(value) { dbSearch = value; },
    get dbTab() { return dbTab; },
    set dbTab(value) { dbTab = value; },
    get releaseShelf() { return releaseShelf; },
    set releaseShelf(value) { releaseShelf = value; },
    get busy() { return busy; },
    set busy(value) { busy = value; },
    get selected() { return selected; },
    set selected(value) { selected = value; },
    get day() { return day; },
    set day(value) { day = value; },
    get month() { return month; },
    set month(value) { month = value; },
    get query() { return query; },
    set query(value) { query = value; },
    get filterTag() { return filterTag; },
    set filterTag(value) { filterTag = value; },
    get status() { return status; },
    set status(value) { status = value; },
    get mode() { return mode; },
    set mode(value) { mode = value; },
    get releaseCalendar() { return releaseCalendar; },
    set releaseCalendar(value) { releaseCalendar = value; },
    get ordering() { return ordering; },
    set ordering(value) { ordering = value; },
    get drag() { return drag; },
    set drag(value) { drag = value; },
    get releaseMenus() { return releaseMenus; },
    set releaseMenus(value) { releaseMenus = value; },
    get recentDock() { return recentDock; },
    set recentDock(value) { recentDock = value; },
    get releaseHolo() { return releaseHolo; },
    set releaseHolo(value) { releaseHolo = value; },
    get returnState() { return returnState; },
    set returnState(value) { returnState = value; },
    get hallFilter() { return hallFilter; },
    set hallFilter(value) { hallFilter = value; },
  };
  // Factories define handlers. Connect cross-page callbacks just before the first draw.
  const { colorFor, tint, tagEditor } = createTags(cinemaView);
  const { syncSettings, posterChanged, cacheShelfPosters } = createPosterSettings(cinemaView);
  const { transport } = createTransport(cinemaView);
  const { chronology } = createTimeline(cinemaView);
  const { readSubject, dbPanel } = createDouban(cinemaView);
  const { framePicker } = createFrames(cinemaView);
  const { ticketPoster, stub } = createTickets(cinemaView);
  const { edit } = createEditor(cinemaView);
  const { transfer } = createTransfer(cinemaView);
  const { gaze } = createRoutes(cinemaView);
  const { projector } = createProjector(cinemaView);
  const { calendar } = createCalendar(cinemaView);
  const { orderFilms, renderFilmCard, library } = createLibrary(cinemaView);
  const { hallSearch } = createSearch(cinemaView);
  const { favoriteFeedback, draw } = createHall(cinemaView);

  let prefs = { mute: false, volume: 0.36, colors: {}, ...settings };
  const savedUi = settings.ui && typeof settings.ui === 'object' && !Array.isArray(settings.ui) ? settings.ui : {};
  let recentDock = null;
  const colorSet = ['#d99575', '#dfb66e', '#9ebd97', '#88bec6', '#91a8d8', '#bba1cc', '#d48ca2', '#c1b2a5'];

  async function savePreferences(next) {
    if (busy) throw Error('正在保存，请稍后重试');
    busy = true;
    try {
      await save(rows, next);
      prefs = {...next, ...(demoRetired?{demoRetired:true}:{})};
    } finally { busy = false; }
  }
  const {playFx,soundSettings,nativeSettings,dispose} = audioControls({
    getPrefs: () => prefs,
    saveSound: async changes => {
      const next = {...prefs,...changes};
      await savePreferences(next);
    },
    soundFile,root,dialog,closePanel,draw,toast,
  });

  const stalePosters = new WeakMap();

  let dbTab = ['全部','未入库','待核对','已关联','看过','在看','想看','短评'].includes(savedUi.dbTab) ? savedUi.dbTab : '全部',
    dbSearch = typeof savedUi.dbSearch === 'string' ? savedUi.dbSearch : '',
    dbSelected = new Set(),
    dbBusy = false,
    repairController = null,
    syncController = null,
    releaseShelf = () => {};

  root.classList.add('ag');
  const uiLanguage = localStorage.getItem(filmLanguageKey) || 'zh-CN';
  const uiText = value => uiLanguage === 'en' ? localizeLabel(value) : value;
  const realInitial = initial.filter(row=>!row.demo);
  let rows = (realInitial.length ? realInitial : demoRetired ? [] : demoFilms()).map(orderedFilm),
    selected = rows.find((x) => x.id === savedUi.selectedId) || rows[0],
    month = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(savedUi.month) ? savedUi.month : datesOf(selected || {})[0]?.slice(0, 7) || today().slice(0, 7),
    day = typeof savedUi.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(savedUi.day) ? savedUi.day : '',
    mode = ['海报','列表','日历'].includes(savedUi.mode) ? savedUi.mode : '海报',
    status = ['全部','看过','在看','想看','收藏','未分类'].includes(savedUi.status) ? savedUi.status : '全部',
    query = typeof savedUi.query === 'string' ? savedUi.query : '',
    drag,
    busy = false;
  function btn(p, v, fn, c = '') {
    let b = el(p, 'button', c, v);
    b.onclick = async () => {
      try {
        if (!b.closest('.soundEditor') && !b.matches('.screen,.pickFrame,.frames button,.close,.dateDial,.filmMark,.favor'))
          playFx(b.matches('.pass,.moreInfo,.counts button') ? 'paper' : 'latch', 0.8);
        await fn();
      } catch (e) {
        alert(uiText(e.message));
      }
    };
    return b;
  }
  function photo(p, url, label = '') {
    function missing() {
      if (!label) return;
      p.classList.add('unprinted');
      const face = p.querySelector(':scope > .posterTiltFace') || p;
      if (face.querySelector(':scope > .letterpress')) return;
      let panel = el(face, 'div', 'letterpress');
      panel.style.setProperty('--paper-tone', colorFor(label));
      el(panel, 'b', '', Array.from(label)[0] || '影');
      el(panel, 'i', '', label);
    }
    if (!/^(data:image\/(jpeg|png|webp|gif);base64,|https:\/\/[\w.-]+\.doubanio\.com\/)/i.test(url)) {
      missing();
      return;
    }
    let i = el(p, 'img');
    i.referrerPolicy = 'no-referrer';
    i.alt = '';
    i.onerror = () => {
      i.remove();
      missing();
    };
    if (url.startsWith('https:') && !p.classList.contains('heroPortrait')) i.loading = 'lazy';
    i.src = url;
    return i;
  }
  async function commit(next, id, onSaved) {
    if (busy) throw Error('正在保存');
    const panel = settingsDialog?.open ? settingsDialog : root.querySelector('dialog[open]');
    busy = true;
    try {
      await save(next, prefs);
      if (panel?.open) await closePanel(panel);
      const real = next.filter(row=>!row.demo);
      if (rows.some(row=>row.demo) && real.length) {
        hallFilter = query = filterTag = day = activeDay = '';
        status = '全部';
        returnState = null;
      }
      rows = real.length ? real : demoRetired ? [] : next.length ? next : demoFilms();
      onSaved?.();
      selected = rows.find((x) => x.id === id) || rows[0];
      if (selected && !datesOf(selected).includes(activeDay)) activeDay = datesOf(selected)[0] || '';
      draw();
    } finally {
      busy = false;
    }
  }
  function closePanel(d) {
    if (d.open) d.close();
    return Promise.resolve();
  }
  let settingsHost, settingsDialog;
  function dialog(title, canDismiss = () => true) {
    const d = el(settingsHost || root, 'dialog');
    if (settingsHost) {
      const events = new AbortController();
      translatePanel(d,localStorage.getItem(prefsLanguageKey) || 'en',events.signal);
      d.addEventListener('close',()=>events.abort(),{once:true});
    }
    if (settingsHost) settingsDialog = d;
    const dismiss = () => {
      if (d.open && canDismiss()) return closePanel(d);
    };
    d.setAttribute('aria-label', title);
    function outside(event) {
      if (event.target !== d) return false;
      const box = d.getBoundingClientRect();
      return event.clientX < box.left || event.clientX >= box.right ||
        event.clientY < box.top || event.clientY >= box.bottom;
    }
    let backdropStart = false;
    d.addEventListener('pointerdown', event => {
      backdropStart = event.button === 0 && event.isPrimary && outside(event);
    });
    d.addEventListener('pointercancel', () => { backdropStart = false; });
    d.addEventListener('click', event => {
      const shouldClose = backdropStart && outside(event);
      backdropStart = false;
      if (shouldClose) dismiss();
    });
    d.addEventListener('cancel', event => {
      event.preventDefault();
      dismiss();
    });
    d.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing && !d.querySelector(':popover-open')) {
        event.stopPropagation();
        event.preventDefault();
        dismiss();
      }
    });
    el(d, 'h2', '', title);
    d.onclose = () => d.remove();
    d.showModal();
    return d;
  }
  let activeDay = selected && datesOf(selected).includes(savedUi.activeDay) ? savedUi.activeDay : selected ? datesOf(selected)[0] || '' : '',
    returnState = null,
    filterTag = typeof savedUi.filterTag === 'string' ? savedUi.filterTag : '',
    ordering = ['手动排序','最近观看','评分最高','按片名'].includes(savedUi.ordering) ? savedUi.ordering : '手动排序';

  const viewingFocus = new Map();
  function currentViewing(row) {
    const days = datesOf(row);
    const date = row.id === selected?.id ? activeDay : viewingFocus.get(row.id);
    return days.includes(date) ? date : days[0] || '';
  }
  function selectViewing(row, value) {
    if (!datesOf(row).includes(value)) return;
    viewingFocus.set(row.id, value);
    if (row.id !== selected?.id || activeDay === value) return;
    activeDay = value;
    if (page === '放映厅') month = value.slice(0, 7);
    for (const tile of root.querySelectorAll('.screen[data-viewing]'))
      tile.classList.toggle('currentFilm', tile.dataset.viewing === value && tile.dataset.filmId === String(row.id));
    for (const group of root.querySelectorAll('.groupday[data-viewing]'))
      group.classList.toggle('chosen', group.dataset.viewing === value);
    const current = root.querySelector('.screen.currentFilm');
    if (current) current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const details = root.querySelector('.activeViewing');
    if (details) details.textContent = formatDate(value) + '  ' + viewingLabel(row, value);
    scheduleUiSave();
  }
  function datesOf(row) {
    return viewingDays(row).reverse();
  }
  function events() {
    return rows
      .flatMap((row) => datesOf(row).map((date) => ({ row, date })))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  function validDate(date) {
    return (
      typeof date === 'string' &&
      /^[1-9]\d{3}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date
    );
  }
  function toast(message, duration = 2800) {
    root.querySelector('.agtoast')?.remove();
    let t = el(root, 'div', 'agtoast', message);
    t.role = 'status';
    setTimeout(() => t.remove(), duration);
    return t;
  }
  function updateMonth(shift) {
    let [yr, m] = month.split('-').map(Number);
    month = new Date(Date.UTC(yr, m - 1 + shift, 1)).toISOString().slice(0, 7);
  }
  function feature(row, date = currentViewing(row)) {
    if (page !== '放映厅')
      returnState = { page, month, day, mode, status, query, filterTag, ordering, top: root.scrollTop };
    activeDay = date;
    viewingFocus.set(row.id, date);
    page = '放映厅';
    day = query = filterTag = '';
    status = '全部';
    selected = row;
    if (date) month = date.slice(0, 7);
    draw();
    root.scrollTop = 0;
    root.focus({ preventScroll: true });
  }
  function back() {
    if (!returnState) return;
    let top = returnState.top;
    ({ page, month, day, mode, status, query, filterTag, ordering } = returnState);
    returnState = null;
    draw();
    root.scrollTop = top;
  }
  function viewDay(date) {
    month = date.slice(0, 7);
    day = date;
    query = filterTag = '';
    status = '全部';
    mode = '日历';
    page = '观影日历';
    draw();
    root.scrollTop = 0;
  }
  function chooseFrame(dir) {
    let n = rows.indexOf(selected);
    feature(rows[(n + dir + rows.length) % rows.length]);
  }

  root.tabIndex = 0;
  root.onkeydown = (e) => {
    if (
      e.isComposing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      root.querySelector('dialog[open]') ||
      e.target.matches('input,textarea,select')
    )
      return;
    if (page !== '放映厅' || !selected) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      chooseFrame(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };

  let page = ['放映厅', '我的片库', '豆瓣', '观影日历'].includes(savedUi.page) ? savedUi.page : '放映厅',
    folded = savedUi.folded === true;
  function ib(p, key, label, fn, c = '') {
    let b = btn(p, '', fn, 'orb ' + c);
    b.title = label;
    b.setAttribute('aria-label', label);
    icon(b, key);
    return b;
  }
  function goPage(name, filter = '全部') {
    returnState = null;
    filterTag = '';
    if (name === '放映厅') hallFilter = '';
    page = name === '收藏' ? '我的片库' : name;
    if (name === '收藏') filter = '收藏';
    query = day = '';
    status = filter;
    mode = name === '观影日历' ? '日历' : '海报';
    draw();
    root.scrollTop = 0;
  }

  let hallFilter = '';

  function counter(n) {
    return String(n).padStart(2, '0');
  }
  let releaseHolo = () => {};
  let releaseCalendar = () => {};
  let releaseMenus = cinemaMenus(root);
  function uiState() {
    return {
      selectedId:selected?.id || '', page, mode, status, ordering, filterTag, query,
      month, day, activeDay, folded, dbTab, dbSearch,
    };
  }
  let lastUiJson = JSON.stringify(uiState());
  let pendingUi = null;
  let uiTimer = 0;
  let uiWrite = Promise.resolve();
  function flushUi() {
    clearTimeout(uiTimer);
    if (!pendingUi || typeof saveUi !== 'function') return uiWrite;
    const state = pendingUi;
    pendingUi = null;
    const json =  JSON.stringify(state);
    if (json === lastUiJson) return uiWrite;
    lastUiJson = json;
    uiWrite = uiWrite.catch(() => {}).then(() => saveUi(state)).catch(error => {
      if (lastUiJson === json) lastUiJson = '';
      throw error;
    });
    return uiWrite;
  }
  function scheduleUiSave() {
    if (typeof saveUi !== 'function') return;
    const state = uiState();
    if (JSON.stringify(state) === lastUiJson && !pendingUi) return;
    pendingUi = state;
    clearTimeout(uiTimer);
    uiTimer = setTimeout(() => { flushUi().catch(error => console.error('Afterglow 界面状态保存失败', error)); }, 800);
  }
  const uiEvents = new AbortController();
  translatePanel(root,uiLanguage,uiEvents.signal);
  watchCinemaScroll(root, uiEvents.signal);
  for (const name of ['click','input','change'])
    root.addEventListener(name, () => queueMicrotask(scheduleUiSave), { signal:uiEvents.signal });
  root.afterglowSettings = {
    show(host, handler) {
      settingsHost = host;
      try { return handler(this); }
      finally { settingsHost = null; }
    },
    sync: syncSettings,
    transfer,
    sound: soundSettings,
    nativeSound: nativeSettings,
    douban: () => goPage('豆瓣'),
  };
  root.afterglowFlushUi = flushUi;
  root.afterglowStopUi = () => { root.removeAttribute('lang'); dispose(); clearTimeout(uiTimer); uiEvents.abort(); };
  root.afterglowCleanup = () => {
    if (settingsDialog?.open) settingsDialog.close();
    syncController?.abort();
    repairController?.abort();
    releaseShelf();
    releaseHolo();
    releaseMenus();
    releaseCalendar();
    releaseCalendar = () => {};
  };

  Object.assign(cinemaView, {
    playFx, colorSet, btn, dialog, root, draw,
    snapshot, cachePoster, uiText, closePanel, visitLibrary, goPage,
    persistSnapshot, savePreferences, toast, stalePosters, ib, viewDay,
    feature, photo, transport, request, openDouban, posterChanged,
    cacheShelfPosters, counter, commit, datesOf, ticketPoster, stills,
    framePicker, uiLanguage, currentViewing, selectViewing, note, favoriteFeedback,
    readSubject, tagEditor, viewingFocus, validDate, openWebsite, openExternalWebsite,
    chooseFrame, updateMonth, edit, tint, calendar, scheduleUiSave,
    hallSearch, dbPanel, transfer, events, back, gaze,
    stub, chronology, projector, orderFilms, renderFilmCard, library,
  });
  draw();
  if (!realInitial.length && !demoRetired && !prefs.welcomeSeen) {
    const welcome = dialog('欢迎，把故事留在余映里');
    welcome.classList.add('firstWelcome');
    el(welcome,'p','','银幕会暗下去，故事可以留下来。');
    el(welcome,'p','welcomePrompt','要从你的第一部电影开始吗？');
    const actions = el(welcome,'div','welcomeActions');
    const finish = async add => {
      await savePreferences({...prefs,welcomeSeen:true});
      await closePanel(welcome);
      if (add) edit();
    };
    welcome.addEventListener('close',()=>{
      if (!prefs.welcomeSeen) savePreferences({...prefs,welcomeSeen:true}).catch(()=>{});
    },{once:true});
    btn(actions,'先逛逛',()=>finish(false),'welcomeLater');
    btn(actions,'添加第一部电影',()=>finish(true),'gold');
  }
}

module.exports = { cinema };

