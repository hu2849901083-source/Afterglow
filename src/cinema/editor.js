const { el, icon } = require('../ui/elements');
const { formatDate, viewingLabel, labels } = require('../domain/labels');
const { today, withViewings } = require('../domain/viewings');

function createEditor(cinemaView) {
  function edit(x) {
    if (x?.demo) x = undefined;
    const returnPage = cinemaView.page,
      originTop = cinemaView.root.scrollTop,
      colors = { ...cinemaView.prefs.colors };
    let changed = false;
    const canDiscard = () => !changed || confirm(cinemaView.uiText('放弃未保存的修改？'));
    let d = cinemaView.dialog(x ? '编辑记录' : '添加影片', canDiscard),
      z = x ? { ...x } : { id: crypto.randomUUID(), status: '想看' },
      fields = {};
    d.classList.add('editor', 'sheet');
    d.setAttribute('aria-label', '影片属性');
    const backdrop = el(d, 'div', 'sheetBackdrop');
    backdrop.setAttribute('aria-hidden', 'true');
    let body = el(d, 'div', 'formbody');
    function field(p, k, label, type = 'text') {
      let l = el(p, 'label', '', label),
        a = (fields[k] = el(l, type === 'area' ? 'textarea' : type === 'select' ? 'select' : 'input'));
      if (type === 'select') for (let v of ['想看', '在看', '看过', '未分类']) el(a, 'option', '', v);
      else if (type !== 'area') a.type = type;
      a.value = z[k] ?? '';
      return a;
    }
    let banner = el(body, 'div', 'pageCover');
    let top = el(body, 'div', 'formtop');
    let pic = el(top, 'div', 'formpic');
    let basics = el(top, 'div', 'formbasics');
    let title = field(basics, 'title', '片名');
    title.placeholder = '未命名影片';
    title.parentNode.classList.add('pageTitle');
    let inline = el(basics, 'div', 'formrow');
    let progress = field(inline, 'status', '状态', 'select');
    const watchLabel = el(inline, 'div', 'watchField', '观影日期');
    const finish = el(watchLabel, x ? 'button' : 'input', x ? 'watchDates' : 'firstWatchDate');
    finish.max = today();
    if (x) {
      const days = new Set(cinemaView.datesOf(x));
      finish.type = 'button';
      finish.setAttribute('aria-haspopup', 'dialog');
      finish.watchDays = days;
      function displayViewing(date) {
        finish.value = date;
        finish.textContent = date ? formatDate(date) + ' · ' + viewingLabel(z, date) : '暂无记录';
        finish.setAttribute('aria-label', '观影日期 · ' + finish.textContent);
      }
      finish.toggleViewing = value => {
        const adding = !days.has(value);
        if (adding) {
          if (!cinemaView.validDate(value) || value > today()) return;
          if (!days.size) progress.value = '看过';
          days.add(value);
        } else {
          days.delete(value);
        }
        changed = true;
        Object.assign(z, withViewings(z, days));
        const fallback = days.has(finish.value) ? finish.value : z.replays.at(-1) || z.date;
        displayViewing(adding ? value : fallback);
      };
      finish.selectViewing = value => {
        if (!changed) cinemaView.selectViewing(x, value);
        displayViewing(value);
      };
      displayViewing(cinemaView.currentViewing(x));
    } else {
      finish.type = 'date';
      finish.value = '';
      finish.setAttribute('aria-label', '补充观影日期');
      if (cinemaView.uiLanguage==='en') {
        const holder = el(watchLabel,'span','englishDate');
        holder.append(finish);
        const caption = el(holder,'span','dateCaption','YYYY-MM-DD');
        finish.addEventListener('input',()=>{caption.textContent=finish.value || 'YYYY-MM-DD';});
      }
      finish.oninput = () => {
        if (finish.value) progress.value = '看过';
      };
    }
    let rating = el(basics, 'div', 'stars');
    let stars = z.stars || 0;
    function paint(n) {
      Array.from(rating.children).forEach((b, i) => b.classList.toggle('lit', i < n));
    }
    for (let i = 1; i <= 5; i++) {
      let s = cinemaView.btn(rating, '⭐️', () => {
        stars = stars === i ? 0 : i;
        paint(stars);
      });
      s.title = i + ' 星 · 再点清除';
      s.onmouseenter = () => paint(i);
    }
    paint(stars);
    rating.onmouseleave = () => paint(stars);
    let heart = cinemaView.btn(
      basics,
      '',
      () => {
        z.fav = !z.fav;
        heart.setAttribute('aria-pressed', String(z.fav));
        cinemaView.favoriteFeedback(heart, z.fav);
        heart.setAttribute('aria-label', z.fav ? '取消收藏' : '收藏');
      },
      'favor',
    );
    heart.setAttribute('aria-pressed', String(!!z.fav));
    heart.setAttribute('aria-label', z.fav ? '取消收藏' : '收藏');
    icon(heart, 'heart');
    const reference = el(body, 'div', 'lookup');
    const link = field(reference, 'douban', '豆瓣电影');
    link.placeholder = '粘贴条目链接或数字 ID';
    let loading = false;
    const lookup = cinemaView.btn(reference, '补全资料', async () => {
      const originalLink = link.value.trim();
      const id = originalLink
        .match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
      if (!id) throw Error('请粘贴豆瓣电影条目地址');
      if (!cinemaView.request) throw Error('离线预览无法读取豆瓣，请在插件内使用');
      if (loading) return;
      loading = true;
      lookup.disabled = true;
      lookup.textContent = '';
      lookup.setAttribute('aria-busy', 'true');
      lookup.title = '正在检索豆瓣…';
      lookupStatus.textContent = '正在检索豆瓣资料，请稍候…';
      lookupStatus.hidden = false;
      icon(lookup, 'search');
      try {
        const controller = new AbortController();
        const cancel = () => controller.abort();
        d.addEventListener('close', cancel, {once:true});
        let m;
        try { m = await cinemaView.readSubject(id, {signal:controller.signal}); }
        finally {
          d.removeEventListener('close', cancel);
          controller.abort();
        }
        if (!m || link.value.trim() !== originalLink) return;
        if (!d.open || !confirm(cinemaView.uiText('匹配到《' + (m.name || fields.title.value) + '》，只补齐空白字段？'))) return;
        link.value = id;
        fields.title.value ||= m.name || '';
        fields.summary.value ||= m.summary || '';
        getTags(m.genre);
        changed = true;
        if (!fields.cast.value.trim()) z.cast = m.castText;
        if (!fields.director.value.trim()) z.director = m.directorText;
        fields.cast.value ||= labels(z.cast);
        fields.director.value ||= labels(z.director);
        fields.cast.refreshChips?.(); fields.director.refreshChips?.(); refreshNote();
        if ((!z.poster || /^https:/.test(z.poster)) && /^https:\/\/[\w.-]+\.doubanio\.com\//.test(m.image)) {
          z.poster = m.image;
          try {
            let a = await cinemaView.request(m.image);
            const b = new Uint8Array(a.arrayBuffer);
            if (b.length < 3000000 && b[0] === 255) {
              let encoded;
              if (typeof Buffer !== 'undefined') encoded = Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString('base64');
              else {
                let binary = '';
                for (let offset = 0; offset < b.length; offset += 16384)
                  binary += String.fromCharCode(...b.subarray(offset, offset + 16384));
                encoded = btoa(binary);
              }
              z.poster = 'data:image/jpeg;base64,' + encoded;
            }
          } catch {}
        }
        preview();
      } catch (error) {
        if (d.open) alert(cinemaView.uiText(error.message));
      } finally {
        loading = false;
        lookup.disabled = false;
        lookup.removeAttribute('aria-busy');
        lookup.title = '从豆瓣补全资料';
        lookupStatus.textContent = '';
        lookupStatus.hidden = true;
        lookup.textContent = '';
        icon(lookup, 'search');
      }
    });
    const lookupField = el(link.parentElement, 'div', 'lookupField');
    lookupField.append(link, lookup);
    const lookupStatus = el(link.parentElement.parentElement,'div','lookupStatus');
    lookupStatus.setAttribute('role','status');
    lookupStatus.setAttribute('aria-live','polite');
    lookupStatus.hidden = true;
    lookup.classList.add('lookupGraphic');
    lookup.title = '从豆瓣补全资料';
    lookup.setAttribute('aria-label', '补全资料');
    lookup.textContent = '';
    icon(lookup, 'search');
    const creditRow = el(basics, 'div', 'creditRow');
    creditRow.append(rating, heart);
    let prop = el(body, 'div', 'tagProp');
    el(prop, 'span', '', '标签');
    let getTags = cinemaView.tagEditor(prop, z, colors);
    function people(key, caption) {
      const hidden = field(body, key, caption);
      hidden.hidden = true;
      hidden.parentNode.classList.add('peopleRow');
      const host = el(hidden.parentNode, 'div', 'peopleField');
      const chips = el(host, 'div', 'peopleChips');
      const input = el(host, 'input', 'peopleInput');
      input.placeholder = '';
      input.setAttribute('aria-label', caption + '姓名');
      function render() {
        chips.replaceChildren();
        for (const name of [...new Set(hidden.value.split(/[、,，;；\n]+/).map(v => v.trim()).filter(Boolean))]) {
          const chip = cinemaView.btn(chips, name + ' ×', () => {
            hidden.value = hidden.value.split('、').filter(v => v !== name).join('、'); render();
          }, 'personChip');
          chip.setAttribute('aria-label', '移除' + name);
        }
      }
      function commit() {
        if (!input.value.trim()) return;
        const names = [...new Set((hidden.value + '、' + input.value).split(/[、,，;；\n]+/).map(v => v.trim()).filter(Boolean))];
        hidden.value = names.join('、'); input.value = ''; render();
      }
      hidden.refreshChips = render;
      input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); commit(); } };
      input.onblur = commit;
      render();
    }
    people('director', '导演 / 编剧'); fields.director.value = labels(z.director); fields.director.refreshChips();
    people('cast', '主演'); fields.cast.value = labels(z.cast); fields.cast.refreshChips();
    const notes = el(body, 'section', 'linkedNotes');
    el(notes, 'small', 'noteEyebrow', 'VIEWING JOURNAL');
    el(notes, 'h3', '', '观影笔记');
    const noteSlot = el(notes, 'div', 'noteSlot', '正在查找关联笔记…');
    let noteScan = 0;
    async function refreshNote() {
      const scan = ++noteScan;
      try {
        const found = await cinemaView.note?.({ ...z, title: fields.title.value, douban: fields.douban.value }, 'find');
        if (scan !== noteScan || !d.open) return;
        noteSlot.replaceChildren();
        if (found) {
          const open = cinemaView.btn(noteSlot, '', async () => { await cinemaView.note({ ...z, title: fields.title.value, douban: fields.douban.value }); await cinemaView.closePanel(d); }, 'linkedNoteCard');
          icon(open, 'edit'); el(open, 'strong', '', found.basename); el(open, 'small', '', found.path); el(open, 'span', '', '打开笔记 ↗');
        } else noteSlot.replaceChildren();
      } catch (error) { noteSlot.textContent = error.message; }
    }
    fields.title.addEventListener('change', refreshNote);
    fields.douban.addEventListener('change', refreshNote);
    refreshNote();
    const media = el(body, 'details', 'media');
    el(media, 'summary', '', '剧情简介与封面');
    field(media, 'summary', '简介', 'area');
    const url = el(media, 'input');
    url.placeholder = '替换为豆瓣海报地址（可选）';
    url.onchange = () => {
      if (/^https:\/\/[\w.-]+\.doubanio\.com\//.test(url.value.trim())) {
        z.poster = url.value.trim();
        preview();
      }
    };
    const files = el(media, 'div', 'formrow');
    let uploads = 0;
    for (let k of ['poster', 'wide']) {
      let l = el(files, 'label', '', k === 'poster' ? '上传海报' : '上传宽银幕剧照'),
        f = el(l, 'input');
      f.hidden = true;
      const choose = el(l,'button','chooseArtwork',cinemaView.uiLanguage==='en'?'Choose image':'选择图片');
      choose.type = 'button';
      choose.onclick = event => { event.preventDefault(); f.click(); };
      const filename = el(l,'span','artworkFilename',cinemaView.uiLanguage==='en'?'No image selected':'未选择图片');
      f.type = 'file';
      f.accept = 'image/jpeg,image/png,image/webp';
      if (k === 'poster') pic.onclick = () => f.click();
      f.onchange = () => {
        let file = f.files[0];
        if (!file) return;
        filename.textContent = file.name;
        if (!/^image\/(jpeg|webp|png)$/.test(file.type) || file.size > 8 * 1024 * 1024) {
          alert(cinemaView.uiText('请选择 8 MB 以内的 JPG、PNG 或 WebP 图片'));
          return;
        }
        let r = new FileReader();
        uploads++;
        r.onload = () => {
          z[k] = r.result;
          preview();
        };
        r.onloadend = () => {
          uploads--;
        };
        r.readAsDataURL(file);
      };
    }
    body.insertBefore(media, notes);
    files.classList.add('uploadFields');
    pic.title = '点击更换海报';
    function preview() {
      banner.replaceChildren();
      backdrop.replaceChildren();
      cinemaView.photo(backdrop, z.wide || z.poster);
      banner.classList.toggle('flat', !z.wide);
      pic.replaceChildren();
      if (z.poster) cinemaView.photo(pic, z.poster, z.title);
      else el(pic, 'span', '', '＋ 海报');
    }
    preview();
    body.insertBefore(prop, reference);
    let foot = el(d, 'div', 'ops');
    if (x) {
      cinemaView.btn(foot, '删除电影', async () => {
        if (cinemaView.busy) return;
        const count = cinemaView.datesOf(x).length;
        if (!confirm(cinemaView.uiText('删除《' + x.title + '》及其 ' + count + ' 次观影记录？'))) return;
        const next = cinemaView.rows.filter(row => row.id !== x.id);
        const nextId = cinemaView.selected?.id === x.id ? next[0]?.id : cinemaView.selected?.id;
        await cinemaView.commit(next, nextId, () => cinemaView.viewingFocus.delete(x.id));
        cinemaView.toast('已删除《' + x.title + '》');
      }, 'deleteMovie');
    }
    d.addEventListener('input', () => (changed = true));
    d.addEventListener('click', (e) => {
      if (e.target.closest('.stars,.favor,.tagpanel,.lookup button')) changed = true;
    });
    cinemaView.btn(foot, '取消', () => {
      if (canDiscard()) return cinemaView.closePanel(d);
    });
    d.onkeydown = (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        d.querySelector('.ops .gold').click();
      }
    };
    cinemaView.btn(
      foot,
      '保存记录',
      async () => {
        if (loading || uploads) throw Error('请等待资料读取完成');
        if (url.value.trim() && !/^https:\/\/[\w.-]+\.doubanio\.com\//.test(url.value.trim()))
          throw Error('请填写豆瓣图片地址或上传本地图片');
        for (let k in fields) z[k] = fields[k].value.trim();
        z.stars = stars;
        z.tags = getTags();
        if (x && labels(x.cast) === z.cast) z.cast = x.cast;
        if (x && labels(x.director) === z.director) z.director = x.director;
        if (!z.title) throw Error('请填写片名');
        if (!x && finish.value) {
          if (!cinemaView.validDate(finish.value) || finish.value > today()) throw Error('请选择已发生的观影日期');
          z = withViewings(z, [finish.value]);
        }
        if (z.douban) {
          z.douban = z.douban.match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
          if (!z.douban || cinemaView.realRows.some((y) => y.id !== z.id && y.douban === z.douban))
            throw Error('豆瓣 ID 无效或重复');
        }
        if (
          !x &&
          cinemaView.realRows.some((y) => y.title === z.title) &&
          !confirm(cinemaView.uiText('影库中已有同名作品。仍然作为不同作品保存？'))
        )
          return;
        const within = x && returnPage !== '放映厅';
        const focusDay = finish.value;
        const focusCalendar = within && returnPage === '观影日历' && focusDay && focusDay !== cinemaView.day;
        if (!within) {
          cinemaView.activeDay = focusDay;
          if (cinemaView.activeDay) cinemaView.month = cinemaView.activeDay.slice(0, 7);
          cinemaView.day = cinemaView.query = cinemaView.filterTag = '';
          cinemaView.status = '全部';
          cinemaView.mode = '海报';
          cinemaView.page = '放映厅';
        }
        let before = cinemaView.prefs.colors;
        cinemaView.prefs.colors = colors;
        try {
          await cinemaView.commit(x ? cinemaView.rows.map((y) => (y === x ? z : y)) : [z, ...cinemaView.rows], within ? cinemaView.selected.id : z.id, () => {
            cinemaView.viewingFocus.set(z.id, focusDay);
            if (x === cinemaView.selected || !within) cinemaView.activeDay = focusDay;
            if (focusCalendar) {
              cinemaView.day = focusDay;
              cinemaView.month = cinemaView.day.slice(0, 7);
            }
          });
        } catch (e) {
          cinemaView.prefs.colors = before;
          throw e;
        }
        cinemaView.root.scrollTop = within ? originTop : 0;
        cinemaView.toast('已保存《' + z.title + '》');
      },
      'gold',
    );
    d.tabIndex = -1;
    d.focus({ preventScroll:true });
    body.scrollTop = 0;
  }

  return { edit };
}

module.exports = { createEditor };
