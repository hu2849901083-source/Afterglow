const { resourceFolder } = require('../vault/library');
const { settingsCard, prefSwitch, el } = require('../ui/elements');

function createPosterSettings(cinemaView) {
  function syncSettings() {
    let writing = false, refreshShelf = false;
    const d = cinemaView.dialog('同步设置', () => !writing);
    const {actions, message, section} = settingsCard(d, 'bean');
    d.addEventListener('close', () => {
      if (refreshShelf && cinemaView.page === '豆瓣' && cinemaView.root.isConnected && !cinemaView.root.querySelector('dialog[open]')) cinemaView.draw();
    }, {once:true});
    const cache = section('自动缓存海报', 'film');
    const enabled = prefSwitch(cache.firstChild, '自动缓存海报', cinemaView.prefs.posterAutoCache !== false);
    const hint = el(cache, 'small');
    function explain() {
      hint.textContent = enabled.checked ? '同步时优先用本地海报，缺少时自动下载。' : '同步时保留已有海报，缺少时可手动修复。';
    }
    enabled.onchange = explain;
    explain();
    const location = section('资源保存位置', 'box');
    const folder = el(location, 'input', 'posterPath');
    folder.setAttribute('aria-label','图片与音效的统一保存位置');
    folder.value = resourceFolder;
    folder.readOnly = true;
    folder.defaultValue = folder.value;
    el(location, 'small', '', '图片与音效统一保存，相同内容只存一份；未引用资源会在保护期后自动移入系统回收站。');
    const panel = section('海报维护', 'frameRestore');
    const total = cinemaView.snapshot?.items?.length || 0;
    el(panel.firstChild, 'small', 'prefCount', total + ' 部');
    const progress = el(panel, 'progress', 'posterMeter');
    progress.hidden = true;
    progress.max = Math.max(total, 1);
    const state = el(panel, 'small', '', total ? '修复会刷新影仓海报，失败时保留原图。' : '请先在豆瓣影仓同步预览。');
    function draft() {
      return {...cinemaView.prefs, posterFolder:resourceFolder, posterAutoCache:enabled.checked};
    }
    function lock(flag) {
      folder.disabled = enabled.disabled = saveButton.disabled = visit.disabled = flag;
      repair.disabled = !total || !cinemaView.cachePoster || writing;
    }
    const visit = cinemaView.btn(actions, '前往豆瓣影仓', async () => {
      if (cinemaView.repairController || writing) return;
      if (enabled.checked !== (cinemaView.prefs.posterAutoCache !== false) && !confirm(cinemaView.uiText('设置尚未保存，放弃修改并前往豆瓣影仓？'))) return;
      refreshShelf = false;
      await cinemaView.closePanel(d);
      if (!cinemaView.root.contains(d)) await cinemaView.visitLibrary();
      cinemaView.goPage('豆瓣');
    });
    const repair = cinemaView.btn(actions, '修复全部海报', async () => {
      if (cinemaView.repairController) {
        cinemaView.repairController.abort();
        repair.disabled = true;
        repair.textContent = '停止中…';
        return;
      }
      if (cinemaView.dbBusy || writing) return;
      if (!total || !cinemaView.cachePoster) return;
      const controller = new AbortController();
      cinemaView.repairController = controller;
      const cancel = () => controller.abort();
      d.addEventListener('close', cancel, {once:true});
      try {
        lock(true);
        message.textContent = '';
        repair.textContent = '停止修复';
        progress.hidden = false;
        progress.value = 0;
        const fresh = {...cinemaView.snapshot,items:cinemaView.snapshot.items.map(item => ({...item}))};
        const result = await cacheShelfPosters(fresh, true, (text,n) => {
          state.textContent = text;
          progress.value = n;
        }, () => controller.signal.aborted, controller.signal, resourceFolder);
        if (controller.signal.aborted) return;
        writing = true;
        repair.disabled = true;
        await cinemaView.persistSnapshot(fresh);
        cinemaView.snapshot = fresh;
        state.textContent = result;
        progress.value = total;
        if (cinemaView.root.querySelector('.dbPanel')) refreshShelf = true;
        message.textContent = '';
      } catch (error) {
        progress.hidden = true;
        state.textContent = controller.signal.aborted ? '修复已停止，已完成的图片保留。' : error.message;
      } finally {
        writing = false;
        controller.abort();
        d.removeEventListener('close', cancel);
        cinemaView.repairController = null;
        repair.textContent = '修复全部海报';
        lock(false);
      }
    }, 'prefRepair');
    repair.title = '修复并重新缓存全部海报';
    const saveButton = cinemaView.btn(actions, '保存设置', async () => {
      if (writing || cinemaView.repairController || cinemaView.dbBusy) return;
      writing = true;
      lock(true);
      try {
        const next = draft();
        await cinemaView.savePreferences(next);
        await cinemaView.closePanel(d);
        cinemaView.toast('同步设置已保存');
      } catch (error) { message.textContent = error.message; }
      finally { writing = false; lock(false); }
    }, 'gold');
    lock(false);
    if (cinemaView.dbBusy || cinemaView.repairController) {
      lock(true);
      repair.disabled = true;
      message.textContent = '请先完成或停止同步，再修改设置。';
    }
  }

  function posterChanged(previous, next) {
    const id = url => typeof url==='string' && url.match(/\/(p\d+)\.[a-z]+(?:[?#]|$)/i)?.[1];
    const before=id(previous), after=id(next);
    return !!(before && after && before!==after);
  }

  async function cacheShelfPosters(shelf, force, progress, cancelled, signal, targetFolder) {
    if (!cinemaView.cachePoster) return '当前环境不支持本地缓存';
    let ok = 0, failed = 0, lastProgress = -Infinity;
    const folder = targetFolder || resourceFolder;
    for (const item of shelf.items) {
      if (cancelled?.()) throw Error('已停止同步');
      if (performance.now() - lastProgress >= 100 || ok + failed + 1 === shelf.items.length) {
        progress?.('缓存海报 ' + (ok + failed + 1) + ' / ' + shelf.items.length, ok + failed + 1);
        lastProgress = performance.now();
      }
      try {
        const image = await cinemaView.cachePoster(item, folder, force || cinemaView.stalePosters.has(item), signal);
        if (image) cinemaView.stalePosters.delete(item);
        if (image) { item.poster = image; ok++; } else failed++;
      } catch (error) {
        if (cancelled?.()) throw error;
        if (cinemaView.stalePosters.has(item)) {
          item.posterSource = cinemaView.stalePosters.get(item);
          cinemaView.stalePosters.delete(item);
        }
        if (force && item.poster?.startsWith('data:image/jpeg;base64,')) {
          try {
            const copy = await cinemaView.cachePoster(item, folder, 'offline', signal);
            if (copy) { item.poster = copy; ok++; continue; }
          } catch (retryError) {
            if (cancelled?.()) throw retryError;
          }
        }
        failed++;
      }
    }
    return '海报缓存完成 ' + ok + ' 张，失败 ' + failed + ' 张' + (failed ? '，可再次修复重试' : '');
  }

  return { syncSettings, posterChanged, cacheShelfPosters };
}

module.exports = { createPosterSettings };
