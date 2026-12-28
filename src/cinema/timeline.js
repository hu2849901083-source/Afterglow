const { el, icon } = require('../ui/elements');
const { viewingLabel } = require('../domain/labels');

function createTimeline(cinemaView) {
  function chronology(stage, history, x) {
    let side = el(stage, 'div', 'rail glass');
    let head = el(side, 'div', 'railhead');
    icon(head, 'clock');
    const heading = el(head, 'b', '', '观影时间轴');
    const yearLabel = history.length ? el(heading, 'span', 'railYear') : null;
    const starts = [];
    cinemaView.ib(head, 'calendar', '查看观影日历', () => cinemaView.goPage('观影日历'));
    cinemaView.ib(head, 'right', '收起时间轴', () => {
      cinemaView.folded = true;
      stage.classList.add('folded');
      reopen.focus({ preventScroll: true });
    });
    let reopen;
    {
      reopen = cinemaView.btn(
        stage,
        '观影足迹',
        () => {
          cinemaView.folded = false;
          stage.classList.remove('folded');
          updateYear();
          head.querySelector('button:last-child')?.focus({ preventScroll: true });
        },
        'reopen',
      );
      icon(reopen, 'clock');
      reopen.setAttribute('aria-label', '展开观影时间轴');
      reopen.title = '展开观影时间轴';
      el(reopen, 'span', 'trailCount', history.length + ' 次');
      el(reopen, 'span', 'trailArrow', '‹');
    }
    let sc = el(side, 'div', 'history dates');
    if (!history.length) el(sc, 'p', '', '填写完成日期后，记录会出现在这里。');
    let stamp = '',
      block,
      year = '';
    for (let { row: y, date } of history) {
      if (date !== stamp) {
        stamp = date;
        const nextYear = date.slice(0, 4);
        if (year && year !== nextYear) el(sc, 'div', 'yearBreak', nextYear);
        let group = el(sc, 'div', 'groupday' + (date === cinemaView.activeDay ? ' chosen' : ''));
        group.dataset.viewing = date;
        if (year !== nextYear) {
          year = nextYear;
          starts.push({ year, group });
        }
        let label = cinemaView.btn(group, '', () => cinemaView.viewDay(date), 'dateDial');
        el(label, 'b', '', date.slice(8));
        el(label, 'span', '', Number(date.slice(5, 7)) + ' 月');
        label.title = '查看 ' + date;
        block = el(group, 'div', 'records');
      }
      let b = cinemaView.btn(
        block,
        '',
        () => cinemaView.feature(y, date),
        x === y && cinemaView.activeDay === date ? 'screen currentFilm' : 'screen',
      );
      b.dataset.viewing = date;
      b.dataset.filmId = y.id;
      b.title = date + ' · ' + y.title;
      let cover = el(b, 'div', 'thumb');
      cinemaView.photo(cover, y.poster, y.title);
      let body = el(b, 'div', 'line');
      el(body, 'strong', '', y.title).classList.add('agUserText');
      el(
        body,
        'span',
        'rating',
        viewingLabel(y, date) + '  ' + '⭐️'.repeat(y.stars || 0),
      );
    }
    function updateYear() {
      const fade = Math.min(1, Math.max(0, sc.scrollTop) / 28);
      side.style.setProperty('--rail-scroll-fade', String(fade));
      sc.style.setProperty('--rail-fade-size', (fade * 28) + 'px');
      if (!yearLabel || cinemaView.folded) return;
      const atEnd = sc.scrollTop > 0 && sc.scrollHeight - sc.clientHeight - sc.scrollTop < 1;
      const edge = sc.getBoundingClientRect().top + 30;
      let current = starts[0].year;
      for (const start of starts) {
        if (start.group.getBoundingClientRect().top > edge) break;
        current = start.year;
      }
      if (atEnd) current = starts[starts.length - 1].year;
      if (yearLabel.textContent !== current) yearLabel.textContent = current;
    }
    const active = sc.querySelector('.currentFilm');
    if (active) sc.scrollTop = active.getBoundingClientRect().top - sc.getBoundingClientRect().top - 30;
    sc.addEventListener('scroll', updateYear, { passive:true });
    updateYear();
    cinemaView.transport(sc, false);
  }

  return { chronology };
}

module.exports = { createTimeline };
