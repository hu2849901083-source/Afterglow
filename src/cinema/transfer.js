const { settingsCard, el, icon } = require('../ui/elements');
const { today, orderedFilm, viewingDays, withViewings } = require('../domain/viewings');

function createTransfer(cinemaView) {
  function transfer(importOnly = false, firstMode = 'menu') {
    let writing = false, stage = null, loadingFile = false;
    const d = cinemaView.dialog(importOnly ? '从备份导入' : '资料管理', () => !writing);
    const {body, actions, message, section} = settingsCard(d, 'box');
    const menu = el(body,'div','transferMenu');
    function choice(mode, key, title, hint) {
      const row = cinemaView.btn(menu,'',()=>switchMode(mode),'transferChoice');
      row.dataset.mode = mode;
      icon(row,key);
      const label = el(row,'span');
      el(label,'strong','',title);
      el(label,'small','',hint);
      icon(el(row,'span','transferArrow'),'right');
    }
    choice('export','box','备份当前片库','把片库里的 ' + cinemaView.realRows.length + ' 部影片和观影记录保存到电脑。');
    choice('file','frameRestore','从备份导入影片','换电脑或找回记录时，把旧备份里的影片加到当前片库。');
    choice('paste','film','从 Excel 或 WPS 导入','已有观影表格时使用。同步豆瓣账号请去「豆瓣影仓」。');
    const fileMode = section('从备份导入影片', 'frameRestore');
    el(fileMode,'small','','选择之前保存的备份。已有影片会合并观影日期，保留当前评分和短评。');
    const file = el(fileMode,'input','archiveSource');
    file.type = 'file';
    file.hidden = true;
    file.accept = '.json,application/json';
    const chooser = cinemaView.btn(fileMode,'', () => file.click(), 'prefFile');
    const fileName = el(chooser,'span','','选择备份文件');
    icon(chooser, 'box');
    el(fileMode,'small','','可选 Afterglow 导出的 .json 备份、影库.json 或插件的 data.json。');
    const sheet = section('从 Excel 或 WPS 导入', 'film');
    el(sheet,'small','','在表格里按下面的顺序复制这 5 列，粘贴到下方。每行一部，前两列必填。');
    const columns = el(sheet,'div','importColumns');
    for (const [name,example] of [['豆瓣 ID','1234567'],['片名','示例片名'],['观影日期','2024-12-01'],['星数','5'],['短评','值得重看']]) {
      const cell = el(columns,'span','',name);
      el(cell,'small','',example);
    }
    const paste = el(sheet,'textarea','sheetPaste');
    paste.setAttribute('aria-label','豆瓣观影表格');
    paste.placeholder = '在这里粘贴表格内容';
    paste.setAttribute('aria-description','每行一部，按豆瓣 ID、片名、观影日期、星数、短评的顺序粘贴。');
    el(sheet,'small','','第一列可直接粘贴豆瓣电影链接。星数填 1 到 5。新影片会标为「看过」，已有影片会更新豆瓣短评。');
    const backup = section('备份当前片库','box');
    el(backup,'strong','backupCount',cinemaView.realRows.length + ' 部影片');
    el(backup,'small','','包含影片资料、评分、观影日期和影评。单独保存在仓库里的海报文件请随仓库备份。');
    const filename = 'afterglow-' + today() + '.json';
    el(backup,'span','backupName',filename);
    const preview = el(body,'div','prefPreview');
    preview.hidden = true;
    const back = cinemaView.btn(actions,'返回',()=>switchMode('menu'),'transferBack');
    icon(back,'left');
    const download = cinemaView.btn(actions,'保存备份到电脑',()=>{
      const a = document.createElement('a');
      a.download = filename;
      const url = URL.createObjectURL(new Blob([JSON.stringify(cinemaView.realRows)],{type:'application/json;charset=utf-8'}));
      a.href = url;
      d.append(a);
      try { a.click(); }
      finally { a.remove(); setTimeout(()=>URL.revokeObjectURL(url),5000); }
      message.textContent = '已发起下载，请在下载位置查看 ' + filename;
    }, 'archiveExport gold');
    const primary = cinemaView.btn(actions,'查看导入预览',async()=>{
      if (writing || loadingFile || cinemaView.busy) return;
      message.textContent = '';
      try {
        if (!stage) {
          let incoming;
          if (source === 'file') {
            const chosen = file.files?.[0];
            if (!chosen) throw Error('请先选择之前保存的备份文件');
            loadingFile = true;
            primary.disabled = true;
            let parsed;
            try { parsed = JSON.parse((await chosen.text()).replace(/^\uFEFF/,'')); }
            catch { throw Error('无法读取 JSON，请检查文件内容。'); }
            finally { loadingFile = false; updatePreviewButton(); }
            if (!d.open || chosen !== file.files[0] || source !== 'file') return;
            if (JSON.stringify(parsed).includes('"afterglowAsset"'))
              throw Error('请同步整个资料目录，再用插件设置中的「重新读取」打开片库。');
            incoming = Array.isArray(parsed) ? parsed : parsed?.rows;
          } else incoming = tableRecords(paste.value);
          stage = previewMerge(incoming, source === 'paste');
          if (!d.open) return;
          preview.replaceChildren();
          const stats = el(preview,'div','prefTotals');
          for (const [name,value] of [['新增',stage.added], ['补充',stage.updated], ['跳过',stage.skipped]]) {
            const stat = el(stats,'div');
            el(stat,'b','',value);
            el(stat,'small','',name);
          }
          if (stage.notes.length) {
            const details = el(preview,'details');
            el(details,'summary','', '查看保留与跳过的记录');
            for (const note of stage.notes) el(details,'div','',note);
          }
          preview.hidden = false;
          primary.disabled = !stage.added && !stage.updated;
          primary.textContent = '确认导入';
          message.textContent = primary.disabled ? '没有需要写入的内容。' : '确认后才会把以上变化保存到片库。';
          preview.scrollIntoView({block:'nearest'});
          return;
        }
        writing = true;
        for (const control of d.querySelectorAll('button,textarea,input')) control.disabled = true;
        const plan = stage;
        const wasEmpty = cinemaView.realRows.length === 0;
        await cinemaView.commit(plan.list, cinemaView.selected?.id, () => {
          if (wasEmpty) {
            cinemaView.month = plan.list.flatMap(cinemaView.datesOf).sort().at(-1)?.slice(0, 7) || cinemaView.month;
            cinemaView.page = '放映厅';
          }
        });
        cinemaView.toast('已新增 ' + plan.added + ' 部，补充 ' + plan.updated + ' 部');
      } catch (error) {
        message.textContent = error.message;
      } finally {
        writing = false;
        if (d.open && stage) {
          for (const control of d.querySelectorAll('button,textarea,input')) control.disabled = false;
          primary.disabled = !stage.added && !stage.updated;
        }
      }
    }, 'gold');
    function reset() {
      stage = null;
      preview.replaceChildren();
      preview.hidden = true;
      updatePreviewButton();
      primary.textContent = '查看导入预览';
      message.textContent = '';
    }
    function updatePreviewButton() {
      primary.disabled = loadingFile || (source === 'paste' ? !paste.value.trim() : !file.files.length);
    }
    function switchMode(sourceName) {
      const previous = source;
      source = sourceName;
      menu.hidden = source !== 'menu';
      fileMode.hidden = source !== 'file';
      sheet.hidden = source !== 'paste';
      backup.hidden = source !== 'export';
      actions.parentElement.hidden = !menu.hidden;
      back.hidden = importOnly;
      download.hidden = backup.hidden;
      primary.hidden = fileMode.hidden && sheet.hidden;
      reset();
      body.scrollTop = 0;
      const target = !menu.hidden ? menu.querySelector('[data-mode="'+previous+'"]') || menu.firstElementChild
        : !sheet.hidden ? paste : !fileMode.hidden ? chooser : download;
      target.focus({preventScroll:true});
    }
    file.onchange = () => {
      reset();
      fileName.textContent = file.files[0]?.name || '选择备份文件';
    };
    paste.oninput = reset;
    let source;
    switchMode(importOnly ? 'file' : firstMode);
    function tableRecords(text) {
      const input = text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
      const incoming = [];
      for (const [i,line] of input.entries()) {
        if (!line.trim()) continue;
        const [raw,title,date='',rating='',doubanReview='',...extra] = line.split('\t').map(v=>v.trim());
        if (!incoming.length && /^豆瓣\s*ID$/i.test(raw) && title==='片名') continue;
        const douban = raw.match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
        if (!douban || !title || extra.length || (date && (!cinemaView.validDate(date) || date > today())) || (rating && !/^[1-5]$/.test(rating)))
          throw Error('第 ' + (i+1) + ' 行有误，请核对编号、片名、日期、星数和列数。');
        incoming.push({id:'db-'+douban, douban,title,date,stars:Number(rating),doubanReview,status:'看过'});
      }
      return incoming;
    }
    function previewMerge(incoming, fromSheet) {
      if (!Array.isArray(incoming) || !incoming.length) throw Error('请提供包含影片记录的表格或影库文件。');
      const ids = new Set(), numbers = new Set();
      const clean = incoming.map((input,i) => {
        const bad = reason => { throw Error('第 ' + (i+1) + ' 条：' + reason); };
        if (!input || typeof input.id!=='string' || !input.id.trim() ||
            typeof input.title!=='string' || !input.title.trim()) bad('缺少片名或影片 ID');
        const x = {...input, id:input.id.trim(), title:input.title.trim()};
        if (['__proto__','prototype','constructor'].some(k=>Object.hasOwn(x,k))) bad('含无效字段');
        if (x.douban != null && x.douban !== '') {
          x.douban = String(x.douban).trim().match(/^(?:https:\/\/movie\.douban\.com\/subject\/)?(\d+)(?:\/.*)?$/)?.[1];
          if (!x.douban) bad('豆瓣编号无效');
        }
        if (ids.has(x.id) || (x.douban && numbers.has(x.douban))) bad('文件内影片编号重复，请合并重复行后重试');
        ids.add(x.id);
        if (x.douban) numbers.add(x.douban);
        if ((x.date && !cinemaView.validDate(x.date)) || (x.replays != null && (!Array.isArray(x.replays) || !x.replays.every(cinemaView.validDate)))) bad('观影日期无效');
        if (x.stars != null && ![0,1,2,3,4,5].includes(x.stars)) bad('评分应为 0–5 星');
        if (x.fav != null && typeof x.fav !== 'boolean') bad('收藏标记无效');
        for (const key of ['director','cast']) {
          if (x[key] != null && typeof x[key] !== 'string' &&
              !(Array.isArray(x[key]) && x[key].every(n => typeof n === 'string'))) bad('演职员格式错误');
        }
        for (const k of ['poster','wide','tags','summary','review','doubanReview','status','date'])
          if (x[k]!=null && typeof x[k]!=='string') bad('资料类型不正确 · ' + k);
        return x;
      });
      const list = cinemaView.realRows.slice(), notes = [];
      const byId = new Map(), byDb = new Map(), byTitle = new Map();
      function register(row,index) {
        byId.set(row.id,index);
        if (row.douban) byDb.set(String(row.douban),index);
        if (!byTitle.has(row.title)) byTitle.set(row.title,[]);
        byTitle.get(row.title).push(index);
      }
      list.forEach(register);
      let added=0,updated=0,skipped=0;
      for (const x of clean) {
        const idIndex = byId.get(x.id);
        const dbIndex = x.douban ? byDb.get(x.douban) : undefined;
        const same = byTitle.get(x.title) || [];
        let index = dbIndex ?? idIndex;
        const skip = reason => { skipped++; notes.push('《'+x.title+'》 · '+reason); };
        if (idIndex != null && dbIndex != null && idIndex !== dbIndex) { skip('两个编号指向不同影片'); continue; }
        if (index != null && list[index].douban && x.douban && String(list[index].douban) !== x.douban) {
          skip('豆瓣编号冲突'); continue;
        }
        if (index == null && same.length) {
          if (fromSheet && same.length===1 && !list[same[0]].douban &&
              confirm(cinemaView.uiText('《'+x.title+'》与片库同名。关联豆瓣条目 '+x.douban+'？'))) index=same[0];
          else { skip('同名作品，已跳过'); continue; }
        }
        if (index == null) {
          register(x,list.length);
          list.push(orderedFilm(x));
          added++;
          continue;
        }
        const original = list[index];
        const merged = {...original};
        let changed = false;
        for (const [key,value] of Object.entries(x)) {
          if (['id','date','replays'].includes(key) || value == null || value==='') continue;
          if (original[key] == null || original[key] === '' || (key==='stars' && !original.stars && value) ||
              fromSheet && key==='doubanReview' && original[key]!==value) {
            merged[key] = value;
            changed = true;
          } else if (['status','review','stars','doubanReview'].includes(key) && original[key]!==value && value) {
            notes.push('《'+x.title+'》 · 保留片库'+({status:'状态',review:'短评',stars:'评分',doubanReview:'豆瓣短评'}[key]));
          }
        }
        const oldDays = viewingDays(original), dates = [...new Set([...oldDays,...viewingDays(x)])].sort();
        if (dates.length > oldDays.length) changed = true;
        if (changed) {
          list[index] = withViewings(merged, dates);
          if (merged.douban) byDb.set(String(merged.douban),index);
          updated++;
        } else skip('保留原记录');
      }
      return {list,notes,added,updated,skipped};
    }
  }

  return { transfer };
}

module.exports = { createTransfer };
