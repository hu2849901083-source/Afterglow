const { el, icon } = require('../ui/elements');
const { imageData } = require('../vault/notes');

function createFrames(cinemaView) {
  function framePicker(row, ticket = null) {
    const d = cinemaView.dialog('换一帧');
    d.classList.add('framePicker');
    let hero = el(d, 'div', 'frameHero');
    const picture = el(hero, 'div', 'projected');
    el(hero, 'strong', '', row.title).classList.add('agUserText');
    let hint = el(d, 'p', 'frameHint', '正在读取观影笔记中的剧照…');
    const tray = el(d, 'div', 'choices'),
      action = el(d, 'div', 'ops frameConsole');
    const consoleMark = el(action, 'div', 'frameConsoleMark');
    consoleMark.setAttribute('aria-hidden', 'true');
    el(consoleMark, 'span', '', '35');
    el(consoleMark, 'small', '', 'FRAME SELECT');
    const controls = el(action, 'div', 'frameControls');
    function frameAction(button, symbol, caption) {
      button.classList.add('frameAction');
      button.setAttribute('aria-label', button.textContent);
      const label = button.textContent;
      button.textContent = '';
      const print = el(button, 'span', 'frameActionPrint');
      el(print, 'span', 'frameActionLabel', label);
      const code = el(print, 'small', '', caption);
      code.setAttribute('aria-hidden', 'true');
      icon(button, symbol);
      return button;
    }
    const cards = new Map();
    let chosen = ticket ? ticket.source : row.wide;
    function preview(src) {
      chosen = src;
      picture.replaceChildren();
      cinemaView.photo(picture, src || row.poster);
      for (let [url, b] of cards) b.setAttribute('aria-pressed', String(src === url));
      apply.disabled = !chosen || (!ticket && chosen === row.wide);
    }
    const local = el(action, 'input');
    local.type = 'file';
    local.accept = 'image/jpeg,image/png,image/webp';
    local.hidden = true;
    frameAction(cinemaView.btn(controls, '从电脑选择', () => local.click(), 'frameImport'), 'frameImport', 'LOCAL FRAME');
    const restore = cinemaView.btn(controls, '恢复海报卡片', async () => {
      await cinemaView.commit(cinemaView.rows.map(y => y === row ? { ...y, wide: '', originalWide: y.originalWide || y.wide } : y), row.id);
      cinemaView.toast('已恢复海报卡片');
    }, 'frameRestore');
    frameAction(restore, 'frameRestore', 'POSTER CARD');
    restore.disabled = !row.wide;
    if (ticket) restore.remove();
    const apply = cinemaView.btn(
      controls,
      ticket ? '用于票根' : '设为主画面',
      async () => {
        if (!chosen) return;
        if (ticket) {
          const image = await cinemaView.ticketPoster(chosen);
          if (!image) throw Error('画面读取失败，请重新选择');
          if (d.open) {
            ticket.use(chosen, image);
            await cinemaView.closePanel(d);
          }
          return;
        }
        const changed = { ...row, wide: chosen, originalWide: row.originalWide || row.wide };
        await cinemaView.commit(
          cinemaView.rows.map((y) => (y === row ? changed : y)),
          row.id,
        );
        cinemaView.toast('已更换《' + row.title + '》的主画面');
      },
      'gold frameApply',
    );
    frameAction(apply, 'frameApply', ticket ? 'TICKET FRAME' : 'MAIN FRAME');
    function add(src, label, select = false) {
      if (!src) return;
      if (cards.has(src)) {
        if (select) preview(src);
        return;
      }
      let b = cinemaView.btn(tray, '', () => preview(src));
      b.title = label;
      b.setAttribute('aria-label', label);
      if (!cinemaView.photo(b, src)) {
        b.remove();
        return;
      }
      b.setAttribute('aria-pressed', String(src === chosen));
      cards.set(src, b);
      if (select) {
        preview(src);
        b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    if (ticket) add(chosen, '当前票根');
    add(row.wide, '当前主画面');
    add(row.originalWide, '初始主画面');
    preview(chosen);
    local.onchange = async () => {
      let file = local.files[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024 || !/^image\/(webp|png|jpeg)$/.test(file.type)) {
        hint.textContent = '请选用 8 MB 以内的 JPG、PNG 或 WebP 图片。';
        return;
      }
      try {
        let source = await imageData(file);
        if (!(await landscape(source))) throw Error();
        add(source, '新上传', true);
        hint.textContent = ticket ? '点击「用于票根」后，可拖动取景。' : '预览已更新，点击「设为主画面」保存。';
      } catch {
        hint.textContent = ticket ? '请选择可正常打开的图片。' : '请选择可正常打开的横版图片。';
      }
    };
    tray.onwheel = (e) => {
      if (e.deltaY && tray.scrollWidth > tray.clientWidth) {
        tray.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    };
    async function landscape(src) {
      const pic = new Image();
      pic.src = src;
      await pic.decode();
      return ticket || pic.naturalWidth >= pic.naturalHeight * 1.25;
    }
    async function load() {
      let sources = cinemaView.stills ? await cinemaView.stills(row) : [];
      let cursor = 0;
      async function run() {
        while (d.open && cursor < sources.length) {
          const index = cursor++;
          try {
            const src = await sources[index]();
            if (!d.open) return;
            if (!cards.has(src) && (await landscape(src))) add(src, '剧照 ' + (index + 1));
          } catch {
            /* A missing attachment must not interrupt the rest of the tray. */
          }
        }
      }
      await Promise.all([run(), run(), run()]);
      if (d.open)
        hint.textContent =
          cards.size > 1
            ? cards.size + ' 张画面 · 滚轮横向浏览，点选预览。'
            : ticket ? '可从电脑选择图片，应用后拖动取景。' : '还没有其他剧照，可从电脑选择一张横版图片。';
    }
    load().catch(() => {
      hint.textContent = '无法加载本地剧照，可从电脑选择图片。';
    });
  }

  return { framePicker };
}

module.exports = { createFrames };
