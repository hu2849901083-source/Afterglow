const { el, icon } = require('../ui/elements');
const { formatDate } = require('../domain/labels');
const { revealBar } = require('../ui/scroll');

function createProjector(cinemaView) {
  function projector(shell, x) {
    const spool = el(shell, 'section', 'spool'),
      bar = el(spool, 'div', 'spoolhead');
    let name = el(bar, 'b', '', '记忆胶卷');
    icon(name, 'film');
    const n = cinemaView.rows.indexOf(x),
      seq = el(bar, 'span', 'seq', cinemaView.counter(n + 1) + ' / ' + cinemaView.counter(cinemaView.rows.length));
    const reveal = el(bar, 'span', 'reveal');
    const pick = cinemaView.btn(bar, '换一帧', () => cinemaView.framePicker(x), 'pickFrame');
    pick.title = '从同名剧照中选择主画面';
    icon(pick, 'film');
    cinemaView.ib(bar, 'shuffle', '随机选一部', () =>
      cinemaView.feature(cinemaView.rows[(n + 1 + Math.floor(Math.random() * Math.max(1, cinemaView.rows.length - 1))) % cinemaView.rows.length]),
    );
    cinemaView.ib(bar, 'left', '上一部  ←', () => cinemaView.chooseFrame(-1));
    cinemaView.ib(bar, 'right', '下一部  →', () => cinemaView.chooseFrame(1));
    let reel = el(spool, 'div', 'roll'),
      can = el(reel, 'div', 'can');
    const disc = el(can, 'div', 'disc');
    for (let i = 0; i < 5; i++) {
      let hole = el(disc, 'i', 'hole');
      hole.style.setProperty('--spin', i * 72 + 'deg');
    }
    el(disc, 'i', 'axle');
    const focal = el(can, 'b', 'focalBadge');
    focal.setAttribute('aria-label', '模拟镜头焦段');
    const window = el(focal, 'span', 'focalWindow');
    window.setAttribute('aria-hidden', 'true');
    const drum = el(window, 'span', 'focalDrum');
    const focalLengths = [18, 24, 28, 35, 50, 85, 135];
    for (let i = 0; i < 3; i++) for (const value of focalLengths) el(drum, 'span', '', String(value));
    el(focal, 'small', '', 'mm');
    let focalOrigin = null, focalSettle = 0;
    let strip = el(reel, 'div', 'frames');
    let moved = false,
      highlight,
      dragging = false;
    function show(i) {
      let b = strip.children[i],
        y = cinemaView.rows[i];
      if (!b) return;
      highlight?.classList.remove('previewing');
      highlight = b;
      b.classList.add('previewing');
      seq.textContent = cinemaView.counter(i + 1) + ' / ' + cinemaView.counter(cinemaView.rows.length);
      reveal.textContent = y.title + (cinemaView.datesOf(y).length ? '   ·   ' + formatDate(y === cinemaView.selected && cinemaView.activeDay ? cinemaView.activeDay : cinemaView.datesOf(y)[0]) : '');
    }
    function clear() {
      highlight?.classList.remove('previewing');
      seq.textContent = cinemaView.counter(n + 1) + ' / ' + cinemaView.counter(cinemaView.rows.length);
      reveal.textContent = '';
    }
    for (let [i, y] of cinemaView.rows.entries()) {
      let b = cinemaView.btn(
        strip,
        '',
        () => {
          if (!moved) {
            cinemaView.playFx('tick');
            cinemaView.feature(y);
          }
        },
        y === x ? 'active' : '',
      );
      b.setAttribute('aria-label', y.title);
      b.setAttribute('aria-pressed', y === x ? 'true' : 'false');
      cinemaView.photo(b, y.poster, y.title);
      el(b, 'span', '', cinemaView.counter(i + 1));
      b.onpointerenter = b.onfocus = () => {
        if (!moved && !dragging) show(i);
      };
      b.onblur = () => {
        if (!dragging) clear();
      };
    }
    strip.onpointerleave = () => {
      if (!dragging) clear();
    };

    let track = el(spool, 'div', 'track');
    let slider = el(track, 'input', 'scrub');
    slider.type = 'range';
    slider.min = 0;
    slider.max = cinemaView.rows.length - 1;
    slider.value = n;
    slider.setAttribute('aria-label', '拖动胶卷选片');
    slider.setAttribute('aria-valuetext', x.title);
    let loupe = el(track, 'div', 'loupe');
    function center(b) {
      strip.scrollLeft = b.offsetLeft - (strip.clientWidth - b.clientWidth) / 2;
    }
    center(strip.children[n]);
    function paintReel(v, speed) {
      disc.style.transform = 'rotate(' + -v * 0.61 + 'deg)';
      if (focalOrigin === null) focalOrigin = v;
      // One lens stop per frame pitch, driven by the same inertial position as the reel.
      const pitch = strip.children[1]?.offsetLeft - strip.children[0].offsetLeft || 90;
      const phase = 3 + (v - focalOrigin) / pitch;
      const wrapped = ((phase % 7) + 7) % 7;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const position = reduced ? Math.round(wrapped) : wrapped;
      clearTimeout(focalSettle);
      drum.style.transition = 'none';
      drum.style.transform = 'translateY(' + -(7 + position) * 16 + 'px)';
      focalSettle = setTimeout(() => {
        if (!drum.isConnected) return;
        drum.style.transition = reduced ? 'none' : 'transform 130ms ease-out';
        drum.style.transform = 'translateY(' + -(7 + Math.round(wrapped)) * 16 + 'px)';
      }, 100);
      focal.setAttribute('aria-label', '模拟镜头焦段 ' + focalLengths[Math.round(wrapped) % 7] + ' 毫米');
      reel.style.setProperty('--perfs', (-v % 19) + 'px');
      can.style.setProperty('--rpm', Math.min(1, Math.abs(speed) / 1600));
    }
    paintReel(strip.scrollLeft, 0);
    let stop = cinemaView.transport(strip, true, paintReel);
    slider.oninput = () => {
      revealBar(track);
      stop();
      cinemaView.playFx('drag');
      dragging = true;
      let i = Number(slider.value),
        y = cinemaView.rows[i];
      center(strip.children[i]);
      show(i);
      slider.setAttribute('aria-valuetext', y.title);
      loupe.replaceChildren();
      cinemaView.photo(loupe, y.wide || y.poster);
      el(loupe, 'strong', '', y.title).classList.add('agUserText');
      loupe.style.left = 'clamp(82px,' + (i / Math.max(1, cinemaView.rows.length - 1)) * 100 + '%,calc(100% - 82px))';
      loupe.hidden = false;
    };
    loupe.hidden = true;
    slider.onchange = () => {
      dragging = false;
      cinemaView.feature(cinemaView.rows[Number(slider.value)]);
      cinemaView.root.querySelector('.scrub')?.focus({ preventScroll: true });
    };
    slider.onpointerup =
      slider.onpointercancel =
      slider.onblur =
        () => {
          dragging = false;
          loupe.hidden = true;
          clear();
        };
  }

  return { projector };
}

module.exports = { createProjector };
