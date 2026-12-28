const { doubanDetails, shelfMatcher, dbProfile, fetchShelf, dbTitle, dbCombine } = require('../douban/metadata');
const { el, icon } = require('../ui/elements');
const { formatDate } = require('../domain/labels');

function createDouban(cinemaView) {
  async function readSubject(id, batch) {
    if (!/^\d+$/.test(String(id))) throw Error('豆瓣电影编号无效');
    if (batch?.blocked) return null;
    let timer, response;
    try {
      response = await Promise.race([
        cinemaView.request('https://movie.douban.com/subject/' + id + '/', batch?.signal),
        new Promise((_, reject) => { timer = setTimeout(() => reject(Error('豆瓣资料读取超时')), 18000); }),
      ]);
    } finally { clearTimeout(timer); }
    const html = response.text || '';
    if (response.status === 429) {
      if (batch) batch.blocked = true;
      throw Error('豆瓣暂时限制访问（HTTP 429），请稍后再试。');
    }
    if (response.status === 401 || response.status === 403 || /<title>[^<]*登录豆瓣/.test(html)) {
      if (batch) batch.blocked = true;
      throw Error('豆瓣要求验证或暂时限制访问。请在影仓点击徽章检查当前仓库的豆瓣页面，完成验证后重试。');
    }
    if (response.status === 404) throw Error('豆瓣找不到条目（HTTP 404）' + id + '，请核对编号。');
    if (response.status && response.status !== 200) throw Error('豆瓣读取失败（HTTP ' + response.status + '），请稍后再试。');
    const info = doubanDetails(html);
    if (!info.name && !info.summary && !info.directorText && !info.castText) throw Error('未获取公开资料，请稍后再试或手动填写');
    return info;
  }

  async function fillImportSummary(movie, source, batch) {
    const keys = ['summary', 'director', 'cast'];
    const complete = () => keys.every(key => String(movie[key] || '').trim());
    if (complete()) return true;
    if (!cinemaView.request) return false;
    try {
      const info = await readSubject(source.douban, batch);
      if (!info) return false;
      for (const [key, value] of Object.entries({summary:info.summary, director:info.directorText, cast:info.castText})) {
        if (!String(movie[key] || '').trim() && value) movie[key] = value;
      }
      return complete();
    } catch (error) {
      if (batch?.blocked) batch.message = error.message;
      return false;
    }
  }

  function dbPanel(shell) {
    const main = el(shell, 'main', 'dbPanel');
    let items = cinemaView.snapshot?.items || [],
      match = shelfMatcher(cinemaView.realRows),
      linked = items.map(r => ({ ...match(r), r, searchText: [r.title, r.doubanReview].join(' ').toLowerCase() }));
    let intro = el(main, 'section', 'dbIntro');
    let title = el(intro, 'div', 'dbHeading');
    const seal = el(title, 'a', 'dbSeal dbCloverLink');
    const homepage = 'https://movie.douban.com/';
    seal.href = homepage;
    seal.onclick = async event => {
      event.preventDefault();
      try { await cinemaView.openDouban(homepage); } catch (error) { alert(cinemaView.uiText(error.message)); }
    };
    seal.rel = 'noopener noreferrer';
    seal.setAttribute('aria-label', '豆瓣电影（在 Obsidian 中打开）');
    seal.title = '点击打开豆瓣';

    const group = el(title, 'div');
    el(group, 'small', '', 'DOUBAN  ·  COLLECTION');
    el(group, 'h2', '', '豆瓣影仓');
    el(
      group,
      'p',
      '',
      cinemaView.snapshot?.profile
        ? '最近同步  ' + (typeof cinemaView.snapshot.updated === 'string' ? cinemaView.snapshot.updated.slice(0, 10) : '日期未知')
        : '接入公开观影记录',
    );

    let toolbar = el(intro, 'div', 'dbTools');
    const profile = el(toolbar, 'input');
    profile.placeholder = '个人主页或公开 ID';
    profile.value = cinemaView.snapshot?.profile || '';
    profile.setAttribute('aria-label','豆瓣账号');
    const account = cinemaView.ib(toolbar,'edit','编辑豆瓣账号',()=>toggleAccount(profile.hidden),'dbAccount');
    function toggleAccount(open) {
      profile.hidden = !open;
      account.setAttribute('aria-expanded',String(open));
      intro.classList.toggle('accountOpen',open);
      if (open) profile.focus({preventScroll:true});
      else { profile.value = cinemaView.snapshot?.profile || ''; account.focus({preventScroll:true}); }
    }
    account.hidden = !cinemaView.snapshot?.profile;
    profile.hidden = !!cinemaView.snapshot?.profile;
    account.setAttribute('aria-expanded',String(!profile.hidden));
    intro.classList.toggle('accountOpen',!profile.hidden);
    profile.onkeydown = e => {
      if(e.isComposing) return;
      if(e.key==='Escape' && cinemaView.snapshot?.profile){e.stopPropagation();e.preventDefault();toggleAccount(false)}
      if(e.key==='Enter'){e.preventDefault();refresh.click()}
    };
    let failureTimer;
    function syncFailure(message) {
      clearTimeout(failureTimer);
      info.textContent = message;
      failureTimer = setTimeout(() => { info.textContent = ''; }, 3000);
    }
    const refresh = cinemaView.btn(
      toolbar,
      '同步预览',
      async () => {
        if (cinemaView.dbBusy) {
          cinemaView.syncController?.abort();
          return;
        }
        if (cinemaView.repairController) return syncFailure('请等待海报修复完成');
        clearTimeout(failureTimer);
        info.textContent = '';
        if (!cinemaView.request) {
          syncFailure('当前环境无法联网同步，请在 Obsidian 中操作');
          return;
        }
        let id;
        try { id = dbProfile(profile.value); }
        catch { syncFailure('请输入有效的豆瓣主页或公开 ID'); return; }
        profile.value = id;
        cinemaView.dbBusy = true;
        const controller = new AbortController();
        cinemaView.syncController = controller;
        profile.disabled = account.disabled = true;
        refresh.textContent = '停止同步';
        const cancelled = () => controller.signal.aborted || !main.isConnected;
        try {
          const fresh = await Promise.race([fetchShelf(
            id,
            url => cinemaView.request(url, controller.signal),
            t => { if (!cancelled()) info.textContent = t; },
            cancelled,
          ), new Promise((_, reject) => controller.signal.addEventListener('abort',
            () => reject(Error('已停止同步')), {once:true}))]);
          if (cancelled()) return;
          const cachedPosters = new Map();
          for (const row of cinemaView.snapshot?.items || []) {
            if (row.poster?.startsWith('data:image/')) cachedPosters.set(String(row.douban), row);
          }
          for (const item of fresh.items) {
            item.posterSource = item.poster;
            const cached = cachedPosters.get(String(item.douban));
            if (cached) {
              if (cinemaView.prefs.posterAutoCache !== false && cinemaView.posterChanged(cached.posterSource,item.posterSource))
                cinemaView.stalePosters.set(item,cached.posterSource);
              else if (cinemaView.prefs.posterAutoCache === false) item.posterSource = cached.posterSource || item.posterSource;
              item.poster = cached.poster;
              item.posterFile = cached.posterFile;
              item.posterSize = cached.posterSize;
              item.posterMtime = cached.posterMtime;
              item.posterSource ||= cached.posterSource;
            }
          }
          cachedPosters.clear();
          const posterResult = cinemaView.prefs.posterAutoCache !== false
            ? await cinemaView.cacheShelfPosters(fresh, false, t => { if (!cancelled()) info.textContent = t; }, cancelled, controller.signal) : '';
          if (cancelled()) throw Error('已停止同步');
          refresh.disabled = true;
          refresh.textContent = '保存中…';
          await cinemaView.persistSnapshot(fresh);
          cinemaView.snapshot = fresh;
          cinemaView.dbSelected.clear();
          cinemaView.dbSearch = '';
          cinemaView.dbTab = '全部';
          cinemaView.draw();
          cinemaView.toast('已更新预览' + (posterResult ? ' · ' + posterResult : ''));
        } catch (e) {
          syncFailure(e.message || '同步失败，请稍后再试');
        } finally {
          controller.abort();
          cinemaView.dbBusy = false;
          profile.disabled = account.disabled = false;
          const currentButton = cinemaView.root.querySelector('.dbPanel .dbTools .gold');
          if (currentButton) currentButton.disabled = false;
          refresh.disabled = false;
          refresh.textContent = '同步预览';
          cinemaView.syncController = null;
        }
      },
      'gold',
    );
    refresh.disabled = cinemaView.dbBusy;
    let info = el(toolbar, 'div', 'dbHelp');
    info.setAttribute('role','status');
    let stats = el(main, 'div', 'dbStats');
    for (let [label, filter] of [
      ['看过', (v) => v.status === '看过'],
      ['在看', (v) => v.status === '在看'],
      ['想看', (v) => v.status === '想看'],
      ['短评', (v) => !!v.doubanReview],
    ]) {
      let b = cinemaView.btn(stats, '', () => {
        cinemaView.dbTab = label;
        cinemaView.dbSearch = '';
        search.value = '';
        list();
      });
      b.dataset.filter = label;
      el(b, 'span', '', label);
      el(b, 'b', '', cinemaView.counter(items.filter(filter).length));
    }
    const bar = el(main, 'div', 'dbTabs');
    const ribbon = el(bar, 'div', 'dbRibbon');
    ribbon.setAttribute('role', 'group');
    ribbon.setAttribute('aria-label', '入库状态');
    for (const name of ['全部', '未入库', '待核对', '已关联']) {
      const tab = cinemaView.btn(ribbon, name, () => {
        cinemaView.dbTab = name;
        list();
      });
      tab.dataset.name = name;
      el(tab, 'b', '', linked.filter(item => name === '全部' || item.kind === name).length);
    }
    const find = el(bar, 'label', 'dbFind');
    icon(find, 'search');
    const search = el(find, 'input');
    search.setAttribute('aria-label', '搜片名或豆瓣短评');
    search.type = 'search';
    search.placeholder = '搜片名或豆瓣短评';
    search.value = cinemaView.dbSearch;
    let frame;
    search.oninput = () => {
      cinemaView.dbSearch = search.value;
      if (!frame) frame = requestAnimationFrame(() => { if (main.isConnected) list(); });
    };
    const batch = el(main, 'div', 'dbBatch'),
      grid = el(main, 'div', 'dbResults');
    const posters = new WeakMap();
    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        const record = posters.get(target);
        if (!record || !target.isConnected) continue;
        if (isIntersecting && !target.childElementCount) {
          const image = cinemaView.photo(target, record.url, record.title);
          if (image) image.decoding = 'async';
        } else if (!isIntersecting && target.firstElementChild?.tagName === 'IMG') {
          const img = target.firstElementChild;
          img.onerror = null;
          img.removeAttribute('src');
          img.remove();
        }
      }
    }, {rootMargin:'420px 0px'}) : null;
    cinemaView.releaseShelf = () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      cinemaView.releaseShelf = () => {};
    };
    function list() {
      cancelAnimationFrame(frame);
      frame = 0;
      observer?.disconnect();
      grid.replaceChildren();
      batch.replaceChildren();
      for (const tab of ribbon.children) {
        const active = tab.dataset.name === cinemaView.dbTab;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-pressed', String(active));
      }
      for (let b of stats.children) b.classList.toggle('active', b.dataset.filter === cinemaView.dbTab);
      const needle = cinemaView.dbSearch.trim().toLowerCase();
      let visible = linked.filter(
        ({ r, kind, searchText }) =>
          (cinemaView.dbTab === '全部' ||
            cinemaView.dbTab === kind ||
            cinemaView.dbTab === r.status ||
            (cinemaView.dbTab === '短评' && r.doubanReview)) &&
          searchText.includes(needle),
      );
      let enabled = visible.filter((y) => y.kind !== '待核对');
      const checkboxes = new Map();
      function updateSelection() {
        for (const [id, box] of checkboxes) box.checked = cinemaView.dbSelected.has(id);
        selectionSummary();
      }
      const selectActions = el(batch, 'div', 'dbSelectionActions');
      const selectAll = cinemaView.btn(selectActions, '全部勾选', () => {
        for (const { r } of enabled) cinemaView.dbSelected.add(r.douban);
        updateSelection();
      });
      const clear = cinemaView.btn(selectActions, '取消勾选', () => {
        cinemaView.dbSelected.clear();
        updateSelection();
      });
      const summary = el(batch, 'div', 'dbSelectionSummary');
      summary.setAttribute('aria-live', 'polite');
      const run = cinemaView.btn(batch, '检查并导入', () => {
        const checked = linked.filter(y => cinemaView.dbSelected.has(y.r.douban) && y.kind !== '待核对');
        if (cinemaView.dbBusy) return syncFailure('请先完成或停止同步');
        if (!checked.length || cinemaView.busy) return;
        const fresh = checked.filter(y => !y.local).length;
        const update = checked.length - fresh;
        let importRunning = false;
        const review = cinemaView.dialog('导入我的片库', () => !cinemaView.busy && !importRunning);
        review.classList.add('dbImportReview');
        el(review, 'p', 'dbImportTotals', '新增 ' + fresh + ' 部 · 更新豆瓣资料 ' + update + ' 部');
        el(review, 'p', 'dbImportHint', '更新豆瓣资料并补齐空白简介、导演／编剧和主演，已有内容、本地观影记录与个人评分会保留。');
        const films = el(review, 'div', 'dbImportFilms');
        for (const entry of checked) {
          const line = el(films, 'div');
          el(line, 'strong', '', dbTitle(entry.r.title));
          el(line, 'small', '', entry.local ? '更新资料' : '新增影片');
        }
        const error = el(review, 'p', 'dbImportError');
        error.setAttribute('role', 'alert');
        const actions = el(review, 'div', 'dbImportActions');
        let importController;
        review.addEventListener('close', () => importController?.abort(), {once:true});
        const back = cinemaView.btn(actions, '返回选择', () => {
          if (importRunning) importController?.abort();
          else if (!cinemaView.busy) cinemaView.closePanel(review);
        });
        const apply = cinemaView.btn(actions, '确认导入', async () => {
          if (cinemaView.busy || importRunning) return;
          importRunning = true;
          importController = new AbortController();
          back.textContent = '停止导入';
          error.textContent = '';
          apply.disabled = true;
          let missingSummary = 0, processed = 0;
          try {
            const next = cinemaView.realRows.slice();
            const batch = { blocked: false, signal: importController.signal };
            for (const { r, local } of checked) {
              apply.textContent = "导入中 " + (++processed) + "/" + checked.length;
              if (!review.isConnected || !review.open) return;
              if (batch.signal.aborted) throw Error('已停止导入');
              const movie = dbCombine(local, r, false);
              if (!await fillImportSummary(movie, r, batch)) missingSummary++;
              if (local) next[next.indexOf(local)] = movie;
              else next.push(movie);
            }
            if (!review.isConnected || !review.open) return;
            if (batch.signal.aborted) throw Error('已停止导入');
            importController.abort();
            back.disabled = true;
            apply.textContent = '保存中…';
            await cinemaView.commit(next, cinemaView.selected?.id, () => cinemaView.dbSelected.clear());
            if (batch.message) alert(cinemaView.uiText(batch.message));
            cinemaView.toast('已新增 ' + fresh + ' 部，更新豆瓣资料 ' + update + ' 部' + (missingSummary ? ' · ' + missingSummary + ' 部资料未补齐，可稍后重试' : ''));
          } catch (e) {
            error.textContent = e.message === '已停止导入' ? '已停止导入，保留勾选。' : '导入失败，请重试。' + e.message;
          } finally {
            importController.abort();
            importRunning = false;
            back.disabled = false;
            back.textContent = '返回选择';
            apply.disabled = false;
            apply.textContent = "确认导入";
          }
        }, 'gold');
      }, 'gold dbImport');
      function selectionSummary() {
        const checked = linked.filter(y => cinemaView.dbSelected.has(y.r.douban) && y.kind !== '待核对');
        const hidden = checked.length - enabled.reduce((n, y) => n + Number(cinemaView.dbSelected.has(y.r.douban)), 0);
        summary.replaceChildren();
        el(summary, 'span', '', '已选');
        el(summary, 'b', '', checked.length);
        el(summary, 'span', '', '部');
        summary.title = hidden ? '包含其他筛选中已勾选的 ' + hidden + ' 部影片' : '已勾选的影片数量';
        run.disabled = !checked.length;
        clear.disabled = !cinemaView.dbSelected.size;
        selectAll.disabled = !enabled.length || enabled.every(y => cinemaView.dbSelected.has(y.r.douban));
      }
      selectionSummary();
      if (!visible.length)
        el(
          grid,
          'p',
          '',
          items.length
            ? '没有符合条件的记录。'
            : '填写个人主页并点击「同步预览」，或使用资料管理导入表格。',
        );
      for (let entry of visible) {
        const { r, kind, local } = entry;
        let cell = el(grid, 'article', 'dbRow');
        cell.dataset.match = kind === '待核对' ? 'review' : local ? 'linked' : 'new';
        if (kind !== '待核对') {
          let c = el(cell, 'input');
          c.type = 'checkbox';
          c.title = '勾选影片后导入我的片库';
          checkboxes.set(r.douban, c);
          c.checked = cinemaView.dbSelected.has(r.douban);
          c.setAttribute('aria-label', '选择 ' + dbTitle(r.title));
          c.onchange = () => {
            if (c.checked) cinemaView.dbSelected.add(r.douban);
            else cinemaView.dbSelected.delete(r.douban);
            selectionSummary();
          };
        } else {
          const review = el(cell, 'span', 'dbQuestion');
          icon(review, 'search');
          review.setAttribute('aria-label', '需手动核对');
        }
        let b = cinemaView.btn(cell, '', () => inspect(entry), 'dbOpen');
        let cover = el(b, 'div', 'dbCover');
        if (observer) {
          posters.set(cover, {url:r.poster || local?.poster, title:dbTitle(r.title)});
          observer.observe(cover);
        } else cinemaView.photo(cover, r.poster || local?.poster, dbTitle(r.title));
        let body = el(b, 'div', 'dbBody');
        el(body, 'strong', '', dbTitle(r.title));
        const mark = el(body, 'em', '', [r.status, r.marked].filter(Boolean).join('  ·  '));
        if (r.stars) el(mark, 'span', 'dbStars', '⭐️'.repeat(r.stars));
        if (r.doubanReview) el(body, 'p', '', r.doubanReview).classList.add('agUserText');
        el(b, 'span', 'dbBadge', kind);
      }
    }
    function inspect({ r, local, kind }) {
      if (cinemaView.dbBusy) return syncFailure('请先完成或停止同步');
      let saving = false;
      let d = cinemaView.dialog('核对豆瓣记录', () => !saving);
      d.classList.add('compare');
      const hero = el(d, 'div', 'dbCompareHero');
      cinemaView.photo(el(hero, 'div', 'dbComparePoster'), r.poster || local?.poster, dbTitle(r.title));
      const info = el(hero, 'div', 'dbCompareInfo');
      el(info, 'small', '', '豆瓣记录');
      el(info, 'h3', '', r.title);
      el(info, 'p', 'dbCompareMeta', [r.status, r.marked].filter(Boolean).join(' · '));
      if (r.stars) el(info, 'div', 'dbCompareStars', '⭐️'.repeat(r.stars));
      cinemaView.btn(info, '查看豆瓣条目 ↗', () =>
        cinemaView.openDouban('https://movie.douban.com/subject/' + r.douban + '/'), 'dbCompareLink');
      if (r.doubanReview) el(d, 'blockquote', 'dbCompareReview', r.doubanReview);
      const target = el(d, 'section', 'dbCompareTarget');
      let label = el(target, 'label', '', '关联到片库');
      let picker = el(label, 'select', 'dbLinkSelect');
      el(picker, 'option', '', '作为独立作品新增').value = '';
      for (let y of cinemaView.realRows.filter((x) => !x.douban || x === local))
        el(picker, 'option', '', y.title + '  ·  ' + (cinemaView.datesOf(y)[0] || y.status)).value = y.id;
      picker.value = local?.id || '';
      picker.disabled = kind === '已关联';
      const summary = el(target, 'div', 'dbDiff');
      const alt = el(target, 'label', 'adopt');
      let adopt = el(alt, 'input');
      adopt.type = 'checkbox';
      el(alt, 'span', '', '采用豆瓣的状态、非空评分和看过标记日');
      const update = () => {
        let prev = cinemaView.realRows.find((y) => y.id === picker.value);
        summary.replaceChildren();
        if (prev) {
          el(summary, 'small', '', '片库记录');
          el(summary, 'strong', '', prev.title).classList.add('agUserText');
          el(summary, 'p', '', [prev.status, cinemaView.datesOf(prev).map(formatDate).join('、'), '⭐️'.repeat(prev.stars || 0)].filter(Boolean).join(' · '));
          el(summary, 'small', '', '更新豆瓣资料，并补充缺失的海报');
        } else el(summary, 'small', '', '作为新影片入库，使用豆瓣评分及观影日期');
        alt.hidden = !prev;
        adopt.checked = false;
      };
      picker.onchange = update;
      update();
      const foot = el(d, 'div', 'dbCompareActions');

      const accept = cinemaView.btn(
        foot,
        '确认入库',
        async () => {
          let prev = cinemaView.realRows.find((y) => y.id === picker.value),
            next = dbCombine(prev, r, adopt.checked);
          if (
            prev &&
            adopt.checked &&
            r.date && !cinemaView.datesOf(prev).includes(r.date) &&
            !confirm(cinemaView.uiText('将 ' + r.date + ' 加入本地观影记录？'))
          ) return;
          if (saving || cinemaView.busy) return;
          saving = true;
          accept.disabled = picker.disabled = adopt.disabled = true;
          accept.textContent = '补全中…';
          const task = new AbortController();
          const batch = {signal:task.signal};
          try {
            const complete = await fillImportSummary(next, r, batch);
            if (!d.open || !d.isConnected) return;
            accept.textContent = '保存中…';
            await cinemaView.commit(
              prev ? cinemaView.realRows.map(y => y === prev ? next : y) : [...cinemaView.realRows, next],
              cinemaView.selected?.id || next.id,
              () => cinemaView.dbSelected.delete(r.douban),
            );
            if (batch.message) alert(cinemaView.uiText(batch.message));
            cinemaView.toast('已保存《' + next.title + '》' + (complete ? '' : ' · 部分资料可稍后补齐'));
          } finally {
            task.abort();
            saving = false;
            accept.disabled = adopt.disabled = false;
            picker.disabled = kind === '已关联';
            accept.textContent = '确认入库';
          }
        },
        'gold',
      );
    }
    list();
  }

  return { readSubject, dbPanel };
}

module.exports = { createDouban };
