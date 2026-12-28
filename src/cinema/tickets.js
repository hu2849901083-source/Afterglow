const { el, icon } = require('../ui/elements');
const { filmWindow, printTicket } = require('../ticket/print');
const { formatDate, viewingLabel, labels } = require('../domain/labels');

function createTickets(cinemaView) {
  async function ticketPoster(url) {
    if (!/^(data:image\/(jpeg|png|webp|gif);base64,|https:\/\/[\w.-]+\.doubanio\.com\/)/i.test(url)) return;
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    let objectUrl;
    try {
      if (url.startsWith('https:')) {
        if (typeof require === 'function') {
          const response = await require('obsidian').requestUrl({
            url, headers: { Referer: 'https://movie.douban.com/' },
          });
          objectUrl = URL.createObjectURL(new Blob([response.arrayBuffer]));
        } else image.crossOrigin = 'anonymous';
      }
      image.src = objectUrl || url;
      await image.decode();
      return image;
    } catch {
      return null;
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }

  async function ticketPicker(row, index, times, initialDay, onDay) {
    const panel = cinemaView.dialog('下载票根');
    panel.classList.add('ticketPicker');
    const choices = el(panel, 'div', 'ticketChoices');
    const canvas = el(panel, 'canvas', 'ticketProof');
    const tools = el(panel, 'div', 'proofTools');
    const footer = el(panel, 'div', 'ticketFooter');
    const palettes = el(footer, 'div', 'filmPalettes');
    palettes.setAttribute('role', 'group');
    palettes.setAttribute('aria-label', '银幕胶片配色');
    let palette = 0;
    for (const [i, name] of ['祖母绿', '暖棕', '暮蓝'].entries()) {
      const swatch = cinemaView.btn(palettes, '', () => { palette = i; render(); }, 'filmPalette');
      swatch.title = name;
      swatch.setAttribute('aria-label', name);
    }
    let style = 0, date = initialDay, poster, frame, source = row.wide || '', pointer, raf;
    const crop = { x: 0, y: 0, zoom: 1 };
    cinemaView.btn(tools, '换一帧', () => cinemaView.framePicker(row, {
      source,
      use(url, image) {
        source = url;
        frame = image;
        resetCrop();
      },
    }), 'proofPick');
    const guide = el(tools, 'span', '', '拖动画面取景');
    const zoom = el(tools, 'input');
    zoom.type = 'range';
    zoom.min = 1;
    zoom.max = 3;
    zoom.step = .01;
    zoom.value = 1;
    zoom.setAttribute('aria-label', '取景缩放');
    zoom.oninput = () => {
      const ratio = Number(zoom.value) / crop.zoom;
      crop.x *= ratio;
      crop.y *= ratio;
      crop.zoom = Number(zoom.value);
      render();
    };
    function resetCrop() {
      crop.x = crop.y = 0;
      crop.zoom = 1;
      zoom.value = 1;
      render();
    }
    cinemaView.btn(tools, '复位', resetCrop);
    function point(e) {
      const box = canvas.getBoundingClientRect();
      return { x: (e.clientX - box.left) * 1500 / box.width, y: (e.clientY - box.top) * 750 / box.height };
    }
    function inside(p) {
      return style === 2 && (frame || poster) && p.x >= filmWindow.x &&
        p.x < filmWindow.x + filmWindow.w && p.y >= filmWindow.y && p.y < filmWindow.y + filmWindow.h;
    }
    canvas.onpointerdown = e => {
      const p = point(e);
      if (!e.isPrimary || e.button !== 0 || !inside(p)) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = { id: e.pointerId, x: p.x - crop.x, y: p.y - crop.y };
      canvas.style.cursor = 'grabbing';
    };
    canvas.onpointermove = e => {
      const p = point(e);
      if (!pointer) {
        canvas.style.cursor = inside(p) ? 'grab' : '';
        return;
      }
      if (pointer.id !== e.pointerId) return;
      crop.x = p.x - pointer.x;
      crop.y = p.y - pointer.y;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (panel.open) render();
      });
    };
    canvas.onlostpointercapture = () => {
      pointer = null;
      canvas.style.cursor = '';
    };
    const styles = ['暖金首映', '复古纸票', '银幕胶片'];
    function render() {
      for (const [i, button] of Array.from(choices.children).entries())
        button.setAttribute('aria-pressed', String(i === style));
      canvas.setAttribute('aria-label', row.title + ' · ' + styles[style]);
      tools.hidden = style !== 2;
      palettes.hidden = style !== 2;
      for (const [i, swatch] of Array.from(palettes.children).entries())
        swatch.setAttribute('aria-pressed', String(i === palette));
      zoom.disabled = !(frame || poster);
      guide.textContent = zoom.disabled ? '选择图片后可拖动取景' : '拖动画面取景';
      canvas.style.touchAction = style === 2 && !zoom.disabled ? 'none' : 'auto';
      paintProof(canvas, 1);
    }
    function paintProof(target, scale) {
      printTicket(target, row, index, date, style, style === 2 ? frame || poster : poster, style === 2 ? crop : null, scale, palette, cinemaView.uiLanguage);
    }
    styles.forEach((name, i) => cinemaView.btn(choices, name, () => {
      style = i;
      render();
    }));
    if (times.length > 1) {
      const select = el(footer, 'select');
      select.setAttribute('aria-label', '观影日期');
      for (const day of times) el(select, 'option', '', formatDate(day) + ' · ' + viewingLabel(row, day)).value = day;
      select.value = date;
      select.onchange = () => {
        date = select.value;
        onDay(date);
        render();
      };
    }
    const save = cinemaView.btn(footer, '下载 PNG', async () => {
      const name = [row.title, date, styles[style]].filter(Boolean).join('-')
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 155) + '.png';
      save.disabled = true;
      try {
        const output = document.createElement('canvas');
        paintProof(output, 2);
        const blob = await new Promise(resolve => output.toBlob(resolve, 'image/png'));
        if (!blob) throw Error('票根生成失败，请重试');
        const link = document.createElement('a');
        link.download = name;
        link.href = URL.createObjectURL(blob);
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      } finally {
        save.disabled = false;
      }
    }, 'gold');
    save.disabled = true;
    save.textContent = '正在制票…';
    render();
    const [cover, wide] = await Promise.all([ticketPoster(row.poster), ticketPoster(row.wide)]);
    if (!panel.open) return;
    poster = cover;
    if (!frame) frame = wide;
    render();
    save.textContent = '下载 PNG';
    save.disabled = false;
  }

  function stub(row) {
    const d = cinemaView.dialog('观影票根');
    d.classList.add('stub');
    const times = cinemaView.datesOf(row),
      index = String(cinemaView.rows.indexOf(row) + 1).padStart(3, '0');
    const face = el(d, 'div', 'face');
    const cover = el(face, 'div', 'passcover', '');
    cinemaView.photo(cover, row.poster, row.title);
    const info = el(face, 'div', 'passinfo');
    el(info, 'small', '', 'AFTERGLOW    /    ' + index);
    el(info, 'h2', '', row.title).classList.add('agUserText');
    el(info, 'div', 'passmeta', [times.length > 1 ? '看过 ' + times.length + ' 次' : row.status, row.count, row.tags].filter(Boolean).join('   ·   '));
    if (row.stars) el(info, 'div', 'rating', '⭐️'.repeat(row.stars));
    if (row.director) el(info, 'p', '', '导演 / 编剧   ' + labels(row.director));
    if (row.cast) el(info, 'p', '', '主演   ' + labels(row.cast));
    const torn = el(d, 'div', 'torn');
    let chosenDay = cinemaView.currentViewing(row);
    el(torn, 'b', '', times.length ? '观影日期' : '尚无观影日期');
    const jump = () => cinemaView.closePanel(d).then(() => cinemaView.viewDay(chosenDay));
    let pick;
    if (times.length) {
      pick = el(torn, 'select', 'watchSelect');
      pick.setAttribute('aria-label', '选择观影场次');
      for (const value of times)
        el(pick, 'option', '', formatDate(value) + ' · ' + viewingLabel(row, value)).value = value;
      pick.value = chosenDay;
      pick.onchange = () => {
        chosenDay = pick.value;
        cinemaView.selectViewing(row, chosenDay);
      };
      const calendarButton = cinemaView.btn(torn, '', jump, 'watchJump');
      calendarButton.title = '在日历中查看';
      calendarButton.setAttribute('aria-label', '在日历中查看');
      icon(calendarButton, 'calendar');
    }
    el(torn, 'span', 'barcode');
    const body = el(d, 'div', 'passbody');
    for (let [label, value] of [
      ['我的短评', row.review],
      ['豆瓣短评', row.doubanReview],
      ['剧情简介', row.summary],
    ]) {
      if (value) {
        el(body, 'small', '', label);
        el(body, 'p', '', value);
      }
    }
    const ops = el(body, 'div', 'ops');
    if (cinemaView.note) {
      const noteButton = cinemaView.btn(ops, '观影随笔', async () => {
        await cinemaView.closePanel(d);
        await cinemaView.note(row);
      }, 'noteButton');
      const mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      mark.setAttribute('viewBox', '0 0 24 24');
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<path d="M6 3.5h10l3 3V20.5H6zM15.5 3.5v3.5H19M9 11h7M9 14.5h7M9 18h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
      noteButton.prepend(mark);
    }
    if (row.douban && /^\d+$/.test(row.douban))
      cinemaView.btn(ops, '豆瓣 ↗', () =>
        cinemaView.openDouban('https://movie.douban.com/subject/' + row.douban + '/'),
      );
    const download = cinemaView.btn(ops, '下载票根', () => ticketPicker(row, index, times, chosenDay, value => {
      chosenDay = value;
      pick.value = value;
      cinemaView.selectViewing(row, value);
    }), 'ticketExport');
    const downloadIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    downloadIcon.setAttribute('viewBox', '0 0 24 24');
    downloadIcon.setAttribute('aria-hidden', 'true');
    downloadIcon.innerHTML = '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
    download.prepend(downloadIcon);
  }

  return { ticketPoster, stub };
}

module.exports = { createTickets };
