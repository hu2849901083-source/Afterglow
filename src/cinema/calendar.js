const { el, icon } = require('../ui/elements');
const { today, withViewings, watchNumber } = require('../domain/viewings');
const { formatDate, viewingLabel } = require('../domain/labels');

function createCalendar(cinemaView) {
  function calendar(parent, history) {
    const box = el(parent, 'section', 'filmCalendar');
    const doc = box.ownerDocument;
    const known = [...new Set(history.map((e) => e.date.slice(0, 7)))];
    const missing = cinemaView.rows.filter((y) => y.status === '看过' && !cinemaView.datesOf(y).length);
    const todayKey = today();
    let picked, gesture;

    async function move(entry, target, action = 'move', original = null) {
      const { row, date } = entry;
      if ((target === date && !original) || cinemaView.busy || !cinemaView.rows.includes(row) || !cinemaView.root.querySelector('.filmCalendar')) return;
      if (target && (!cinemaView.validDate(target) || (!original && target > today()))) {
        cinemaView.toast('请选择已发生的观影日期');
        return;
      }
      if (!original && cinemaView.datesOf(row).includes(target)) {
        cinemaView.toast('《' + row.title + '》在这天已有记录，已保留原日期');
        return;
      }
      const remaining = cinemaView.datesOf(row).filter(value => action === 'add' || value !== date);
      if (target) remaining.push(target);
      const changed = original || withViewings(row, remaining);
      const focusDay = target || date;
      const next = cinemaView.rows.map((item) => (item === row ? changed : item));
      const scroll = cinemaView.root.scrollTop;
      try {
        await cinemaView.commit(next, cinemaView.selected?.id, () => {
          if (cinemaView.selected === row && (cinemaView.activeDay === date || action === 'add')) cinemaView.activeDay = target || cinemaView.datesOf(changed)[0] || '';
          if (cinemaView.root.querySelector('.filmCalendar')) {
            cinemaView.month = focusDay.slice(0, 7);
            cinemaView.day = focusDay;
          }
        });
      } catch (e) {
        const warning = cinemaView.root.querySelector('.fcPicker[open] .sessionWarning');
        const message = '日期保存失败，请重试。' + e.message;
        if (warning) warning.textContent = message;
        else cinemaView.toast(message);
        return;
      }
      const view = cinemaView.root.querySelector('.filmCalendar');
      if (!view) return;
      cinemaView.root.scrollTop = scroll;
      const destination = view.querySelector('.fcCell.picked');
      destination?.classList.add('landed');
      destination?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const message = action === 'delete' ? '已删除 ' + formatDate(date) + ' 的记录' :
        action === 'add' ? '已添加 ' + formatDate(target) : '已移至 ' + formatDate(target);
      const notice = cinemaView.toast(original ? '已恢复观影记录' : message, 6000);
      if (!original) {
        notice.classList.add('fcUndo');
        cinemaView.btn(notice, '撤销', () => move({ row: changed, date: focusDay }, date, 'undo', row), 'fcUndoBtn');
      }
    }

    function chooseDate(entry) {
      const { row, date } = entry;
      const days = cinemaView.datesOf(row);
      const d = cinemaView.dialog('观影记录', () => !cinemaView.busy);
      d.classList.add('fcPicker');
      d.focus({ preventScroll: true });
      const face = el(d, 'div', 'sessionFilm');
      cinemaView.photo(el(face, 'div', 'fcThumb'), row.poster, row.title);
      const info = el(face, 'div');
      el(info, 'strong', '', row.title).classList.add('agUserText');
      el(info, 'small', '', formatDate(date) + '  ·  ' + watchNumber(days.length - days.indexOf(date)));
      const modes = el(d, 'div', 'sessionModes');
      const field = el(d, 'label', 'sessionDate');
      const caption = el(field, 'span');
      const dateBox = el(field, 'span', 'sessionInput');
      const input = el(dateBox, 'input');
      input.type = 'date';
      icon(dateBox, 'calendar');
      input.max = todayKey;
      input.min = '1000-01-01';
      input.required = true;
      const warning = el(d, 'p', 'sessionWarning');
      warning.setAttribute('role', 'alert');
      const actions = el(d, 'div', 'sessionActions');
      const remove = cinemaView.btn(actions, '删除本次', () => setMode('delete'), 'sessionRemove');
      const cancel = cinemaView.btn(actions, '取消', () => {
        if (mode === 'delete') setMode('move');
        else cinemaView.closePanel(d);
      });
      const submit = cinemaView.btn(actions, '', async () => {
        if (cinemaView.busy) return;
        if (mode === 'delete') return move(entry, '', 'delete');
        if (!cinemaView.validDate(input.value) || input.value > today()) {
          warning.textContent = '请选择已发生的观影日期';
          return;
        }
        if (input.watchMarks.has(input.value)) {
          warning.textContent = '这天已有观影记录';
          return;
        }
        if (mode === 'move' && input.value === date) return cinemaView.closePanel(d);
        await move(entry, input.value, mode);
      }, 'sessionSave');
      icon(submit, 'confirmDay');
      const actionName = el(submit, 'span');
      let mode;
      const change = cinemaView.btn(modes, '调整日期', () => setMode('move'));
      const add = cinemaView.btn(modes, '新增观影', () => setMode('add'));
      function setMode(value) {
        mode = value;
        const deleting = mode === 'delete';
        d.classList.toggle('deleting', deleting);
        submit.querySelector('svg').style.display = deleting ? 'none' : '';
        change.setAttribute('aria-pressed', String(mode === 'move'));
        add.setAttribute('aria-pressed', String(mode === 'add'));
        field.hidden = deleting;
        modes.hidden = deleting;
        remove.hidden = deleting;
        cancel.textContent = deleting ? '返回' : '取消';
        const adding = mode === 'add';
        caption.textContent = adding ? '新增日期' : '观影日期';
        input.setAttribute('aria-label', caption.textContent);
        input.watchMarks = new Set(days.filter(v => adding || v !== date));
        input.value = adding ? (days.includes(todayKey) ? '' : todayKey) : date;
        actionName.textContent = deleting ? '确认删除' : adding ? '添加记录' : '保存日期';
        warning.textContent = deleting ? '删除 ' + formatDate(date) + ' 的观影记录？' +
          (days.length === 1 ? '影片将列入待补日期。' : '其余场次将按日期重新编号。') : '';
        if (deleting) cancel.focus();
      }
      input.oninput = () => { warning.textContent = ''; };
      setMode('move');
    }

    // Keep the original button in place during a drag. Obsidian also handles native file drops.
    function movable(button, entry) {
      button.ondragstart = (e) => e.preventDefault();
      button.onpointerdown = (e) => {
        if (cinemaView.busy || gesture || e.button !== 0 || !e.isPrimary) return;
        const id = e.pointerId;
        const abort = new doc.defaultView.AbortController();
        const options = { signal: abort.signal };
        let ghost, over, scrollFrame;
        let point = e;
        function stop() {
          abort.abort();
          cancelAnimationFrame(scrollFrame);
          ghost?.remove();
          over?.classList.remove('fcOver');
          button.classList.remove('fcMoving');
          box.classList.remove('fcDragging');
          gesture = null;
        }
        function hit() {
          const cell = doc.elementFromPoint(point.clientX, point.clientY)?.closest('.fcCell');
          const next = cell && box.contains(cell) && !cell.classList.contains('future') ? cell : null;
          if (over === next) return;
          over?.classList.remove('fcOver');
          over = next;
          over?.classList.add('fcOver');
        }
        function autoScroll() {
          scrollFrame = 0;
          const rect = cinemaView.root.getBoundingClientRect();
          const dy = point.clientY < rect.top + 42 ? -10 : point.clientY > rect.bottom - 42 ? 10 : 0;
          if (!dy) return;
          const before = cinemaView.root.scrollTop;
          cinemaView.root.scrollTop += dy;
          if (cinemaView.root.scrollTop !== before) {
            hit();
            scrollFrame = requestAnimationFrame(autoScroll);
          }
        }
        function track(ev) {
          if (ev.pointerId !== id) return;
          point = ev;
          if (!ghost) {
            if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return;
            if (!button.isConnected || !ev.buttons) return stop();
            button.setPointerCapture(id);
            ghost = el(doc.body, 'div', 'agFilmGhost', entry.row.title);
            button.classList.add('fcMoving');
            box.classList.add('fcDragging');
          }
          ghost.style.left = ev.clientX + 'px';
          ghost.style.top = ev.clientY + 'px';
          hit();
          if (!scrollFrame) scrollFrame = requestAnimationFrame(autoScroll);
        }
        gesture = stop;
        doc.addEventListener('pointermove', track, options);
        doc.addEventListener(
          'pointerup',
          (ev) => {
            if (ev.pointerId !== id) return;
            if (!ghost) return stop();
            point = ev;
            hit();
            const target = over?.dataset.date;
            stop();
            // A completed drag must not open the movie via the following click.
            const block = (click) => {
              click.stopImmediatePropagation();
              click.preventDefault();
            };
            box.addEventListener('click', block, { once: true, capture: true });
            setTimeout(() => box.removeEventListener('click', block, true), 0);
            if (target) move(entry, target);
            else if (doc.elementFromPoint(ev.clientX, ev.clientY)?.closest('.fcCell.future'))
              cinemaView.toast('请选择已发生的观影日期');
          },
          options,
        );
        doc.addEventListener('pointercancel', stop, options);
        doc.addEventListener(
          'keydown',
          (ev) => {
            if (ev.key === 'Escape') stop();
          },
          options,
        );
        doc.defaultView.addEventListener('blur', stop, options);
      };
    }
    cinemaView.releaseCalendar = () => gesture?.();

    function refresh() {
      gesture?.();
      box.replaceChildren();
      const dates = history.filter((e) => e.date.startsWith(cinemaView.month));
      const days = new Map();
      for (const event of dates) {
        if (!days.has(event.date)) days.set(event.date, []);
        days.get(event.date).push(event);
      }
      if (!cinemaView.validDate(cinemaView.day) || !cinemaView.day.startsWith(cinemaView.month))
        cinemaView.day =
          (days.has(cinemaView.activeDay) ? cinemaView.activeDay : dates[0]?.date) ||
          (cinemaView.month === todayKey.slice(0, 7) ? todayKey : cinemaView.month + '-01');
      const head = el(box, 'header', 'fcHead');
      const controls = el(head, 'div', 'fcControls');
      function showMonth(key) {
        if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(key)) return;
        cinemaView.month = key;
        cinemaView.day = '';
        refresh();
      }
      function shift(n) {
        cinemaView.updateMonth(n);
        cinemaView.day = '';
        refresh();
      }
      cinemaView.ib(controls, 'left', '上月', () => shift(-1)).disabled = cinemaView.month === '1000-01';
      const picker = el(controls, 'input', 'fcMonth');
      picker.type = 'month';
      picker.value = cinemaView.month;
      picker.setAttribute('aria-label', '选择年月');
      picker.onchange = () => showMonth(picker.value);
      cinemaView.ib(controls, 'right', '下月', () => shift(1)).disabled = cinemaView.month === '9999-12';
      const jump = el(head, 'select', 'fcJump');
      jump.setAttribute('aria-label', '有记录的月份');
      el(jump, 'option', '', '有记录的月份').value = '';
      for (const key of known) el(jump, 'option', '', key.replace('-', ' 年 ') + ' 月').value = key;
      jump.onchange = () => showMonth(jump.value);
      if (cinemaView.month !== todayKey.slice(0, 7)) cinemaView.btn(head, '本月', () => showMonth(todayKey.slice(0, 7)), 'fcNow');
      const stats = el(head, 'div', 'fcStats');
      icon(stats, 'reel');
      el(stats, 'b', '', days.size);
      el(stats, 'span', '', '天');
      el(stats, 'b', '', dates.length);
      el(stats, 'span', '', '次观影');

      const layout = el(box, 'div', 'fcLayout');
      const grid = el(layout, 'div', 'fcGrid');
      const side = el(layout, 'section', 'fcLog');
      side.setAttribute('aria-live', 'polite');
      const [year, m] = cinemaView.month.split('-').map(Number);
      for (const name of '日一二三四五六') el(grid, 'span', 'fcWeek', name);
      const offset = new Date(year, m - 1, 1).getDay();
      for (let i = 0; i < offset; i++) el(grid, 'div', 'fcBlank');
      const length = new Date(year, m, 0).getDate();
      for (let i = 1; i <= length; i++) {
        const key = cinemaView.month + '-' + cinemaView.counter(i);
        const films = days.get(key) || [];
        const cell = el(grid, 'div', 'fcCell');
        cell.dataset.date = key;
        cell.classList.toggle('future', key > todayKey);
        if (key === todayKey) cell.classList.add('fcToday');
        const select = () => {
          if (cinemaView.day === key) {
            if (films.length && side.getBoundingClientRect().top >= grid.getBoundingClientRect().bottom)
              side.scrollIntoView({ block: 'nearest' });
            return;
          }
          cinemaView.day = key;
          picked.classList.remove('picked');
          picked.querySelector('.fcDate').setAttribute('aria-pressed', 'false');
          picked = cell;
          cell.classList.add('picked');
          label.setAttribute('aria-pressed', 'true');
          log();
          if (films.length && side.getBoundingClientRect().top >= grid.getBoundingClientRect().bottom)
            side.scrollIntoView({ block: 'nearest' });
        };
        const label = cinemaView.btn(cell, '', select, 'fcDate');
        label.setAttribute('aria-label', key + ' ' + films.length + ' 次观影');
        label.setAttribute('aria-pressed', String(cinemaView.day === key));
        el(label, 'span', 'fcNum', i);
        if (cinemaView.day === key) {
          picked = cell;
          cell.classList.add('picked');
        }
        if (!films.length) continue;
        if (films.length > 1) el(label, 'b', 'fcCount', films.length + ' 部').dataset.total = films.length;
        cell.title = key + '  ' + films.map((e) => e.row.title).join('、');
        const prints = el(cell, 'div', 'fcPrints');
        for (const entry of films.slice(0, 2)) {
          const poster = cinemaView.btn(prints, '', select, 'fcPrint');
          poster.title = entry.row.title + ' · 可拖动改期';
          poster.setAttribute('aria-label', poster.title);
          cinemaView.photo(poster, entry.row.poster, entry.row.title);
          movable(poster, entry);
        }
      }
      const padding = (7 - ((offset + length) % 7)) % 7;
      for (let i = 0; i < padding; i++) el(grid, 'div', 'fcBlank');
      function log() {
        side.replaceChildren();
        const films = days.get(cinemaView.day) || [];
        const tab = el(side, 'div', 'fcTab');
        icon(tab, 'clap');
        el(tab, 'b', '', '当日放映单');
        el(tab, 'span', '', films.length + ' 部');
        el(side, 'h3', '', formatDate(cinemaView.day));
        if (films.length) {
          const list = el(side, 'div', 'fcShows');
          for (const entry of films) {
            const row = entry.row;
            const item = el(list, 'div', 'fcEntry');
            const open = cinemaView.btn(item, '', () => cinemaView.feature(row, entry.date), 'fcFilm');
            open.title = row.title;
            cinemaView.photo(el(open, 'div', 'fcThumb'), row.poster, row.title);
            const line = el(open, 'div', 'fcLine');
            el(line, 'strong', '', row.title).classList.add('agUserText');
            el(
              line,
              'small',
              '',
              [viewingLabel(row, cinemaView.day), '⭐️'.repeat(row.stars || 0)]
                .filter(Boolean)
                .join('  ·  '),
            );
            movable(open, entry);
            const manage = cinemaView.btn(item, '', () => chooseDate(entry), 'fcEdit');
            manage.setAttribute('aria-label', '管理《' + row.title + '》的观影记录');
            icon(manage, 'session');
            el(manage, 'span', '', '记录');
          }
        } else {
          el(side, 'p', 'fcTip', dates.length ? '当天还没有观影记录。' : '这个月还没有观影记录。');
          if (!dates.length && known.length)
            cinemaView.btn(side, '回到最近一次观影', () => showMonth(known[0]), 'fcRecent');
        }
        if (missing.length)
          cinemaView.btn(
            side,
            missing.length + ' 部看过的作品待补日期',
            () => {
              const pending = cinemaView.dialog('补录观影日期');
              pending.classList.add('missingFilms');
              for (const film of missing) {
                const item = cinemaView.btn(pending, '', async () => {
                  await cinemaView.closePanel(pending);
                  cinemaView.edit(film);
                }, 'missingFilm');
                cinemaView.photo(el(item, 'span', 'fcThumb'), film.poster, film.title);
                el(item, 'strong', '', film.title).classList.add('agUserText');
                icon(item, 'calendar');
              }
            },
            'fcMissing',
          );
      }
      log();
    }
    refresh();
  }

  return { calendar };
}

module.exports = { createCalendar };
