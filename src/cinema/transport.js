function createTransport(cinemaView) {
  function transport(scroller, horizontal, paint = () => {}, cards = false) {
    let pos = horizontal ? 'scrollLeft' : 'scrollTop',
      axis = horizontal ? 'clientX' : 'clientY';
    let lastWheel = -Infinity, downY = 0;
    let speed = 0,
      offset = scroller[pos],
      frame = 0,
      held = null,
      down = 0,
      base = 0,
      last = 0,
      time = 0,
      moving = false,
      suppress = false,
      noise = 0;
    const max = () =>
      horizontal
        ? scroller.scrollWidth - scroller.clientWidth
        : scroller.scrollHeight - scroller.clientHeight;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      speed = 0;
      offset = scroller[pos];
      scroller.classList.remove('winding');
    }
    function set(value) {
      let before = scroller[pos];
      offset = Math.min(max(), Math.max(0, value));
      scroller[pos] = offset;
      paint(offset, speed);
      let travel = Math.abs(scroller[pos] - before);
      if (!cards) noise += travel;
      if (!cards && noise > (horizontal ? 42 : 90)) {
        cinemaView.playFx(horizontal ? 'tick' : 'latch', Math.min(1, 0.42 + Math.abs(speed) / 2800));
        noise = 0;
      }
      if (value !== offset) speed = 0;
    }
    function run(now) {
      if (!scroller.isConnected) {
        stop();
        return;
      }
      let dt = Math.max(0.001, Math.min(0.042, (now - time) / 1000));
      time = now;
      const damping = horizontal ? 4.65 : 5.45,
        falloff = Math.exp(-damping * dt);
      set(offset + (speed * (1 - falloff)) / damping);
      speed *= falloff;
      if (Math.abs(speed) > 12) frame = requestAnimationFrame(run);
      else stop();
    }
    function coast() {
      if (!frame && !reduce) {
        scroller.classList.add('winding');
        time = performance.now();
        frame = requestAnimationFrame(run);
      }
    }
    scroller.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey || e.defaultPrevented || held !== null || max() <= 0) return;
        if (cards && !horizontal && Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
        if (cards && e.target.closest?.('dialog,textarea,select,input')) return;
        let d = horizontal && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const extent = horizontal ? scroller.clientWidth : scroller.clientHeight;
        d *= e.deltaMode === 1 ? 17 : e.deltaMode === 2 ? (cards ? extent : 300) : 1;
        if (!d) return;
        if (cards && ((scroller[pos]<=0 && d<0) || (scroller[pos]>=max()-1 && d>0))) {
          stop();
          return;
        }
        if ((((scroller[pos] <= 0 && d < 0) || (scroller[pos] >= max() - 1 && d > 0)) && !frame))
          return;
        e.preventDefault();
        if (cards) e.stopPropagation();
        if (!frame || Math.abs(offset-scroller[pos])>1) offset = scroller[pos];
        if (reduce) {
          set(offset + d);
          return;
        }
        if (cards) {
          const elapsed = Math.max(5,e.timeStamp-lastWheel);
          lastWheel = e.timeStamp;
          const impulse = Math.min(1, Math.abs(d) / elapsed / 4);
          // A quick burst carries farther. A reversal cancels residual travel immediately.
          if (speed*d < 0) speed = 0;
          speed = Math.max(-3600, Math.min(3600,speed + d*(4.2+impulse*2.2)));
        } else {
          if (speed * d < 0) speed *= 0.1;
          speed = Math.max(-4100, Math.min(4100, speed + d * 5.7));
        }
        coast();
      },
      { passive: false },
    );
    if (!cards || horizontal) scroller.ondragstart = e => e.preventDefault();
    scroller.addEventListener('dragstart', () => { held = null; stop(); });
    scroller.addEventListener('keydown', stop);
    scroller.onpointerdown = (e) => {
      if (e.button !== 0 || max() <= 0 || held !== null || e.defaultPrevented) return;
      stop();
      if (cards && !horizontal && e.target.closest?.('[draggable=true],.hallCards,.filmCalendar')) return;
      if (cards && (e.pointerType==='touch' || e.target.closest?.('input,textarea,select,a,dialog'))) return;
      suppress = moving = false;
      held = e.pointerId;
      downY = e.clientY;
      down = last = e[axis];
      time = performance.now();
      base = scroller[pos];
    };
    scroller.onpointermove = (e) => {
      if (e.pointerId !== held) return;
      const delta = e[axis] - down;
      if (!moving && Math.abs(delta) < 5) return;
      if (cards && !moving && horizontal && Math.abs(e.clientY-downY)>Math.abs(delta)) {
        held = null;
        return;
      }
      if (!moving) {
        moving = true;
        scroller.setPointerCapture(e.pointerId);
        scroller.classList.add('holding');
        if (!cards) cinemaView.playFx('drag', 0.85);
      }
      let now = performance.now(),
        dt = Math.max(4, now - time);
      let v = ((last - e[axis]) * 1000) / dt;
      speed = Math.min(4300, Math.max(-4300, speed * 0.32 + v * 0.68));
      last = e[axis];
      time = now;
      set(base - delta);
    };
    function release(e) {
      if (held !== e.pointerId) return;
      held = null;
      scroller.classList.remove('holding');
      if (!moving) return;
      moving = false;
      suppress = true;
      if (e.type === 'pointercancel' || reduce) {
        stop();
        return;
      }
      speed *= Math.exp(-Math.max(0, performance.now() - time - 16) / 60);
      coast();
    }
    for (let ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
      scroller.addEventListener(ev, release);
    scroller.addEventListener(
      'click',
      (e) => {
        if (suppress && e.detail) {
          e.preventDefault();
          e.stopImmediatePropagation();
          suppress = false;
        }
      },
      true,
    );
    scroller.addEventListener('pointerleave', (e) => {
      if (!moving) held = null;
    });
    scroller.addEventListener('scroll', () => {
      if (!frame && !moving) {
        offset = scroller[pos];
        paint(offset, 0);
      }
    });
    return () => {
      held = null;
      moving = false;
      scroller.classList.remove('holding');
      stop();
    };
  }

  return { transport };
}

module.exports = { createTransport };
