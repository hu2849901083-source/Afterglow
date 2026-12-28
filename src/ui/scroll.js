const barTimers = new WeakMap();
function revealBar(element) {
  element.classList.remove('agFading');
  element.classList.add('agScrolling');
  clearTimeout(barTimers.get(element));
  barTimers.set(element, setTimeout(() => {
    element.classList.remove('agScrolling');
    if (element.matches('.track')) { barTimers.delete(element); return; }
    element.classList.add('agFading');
    barTimers.set(element, setTimeout(() => {
      element.classList.remove('agFading');
      barTimers.delete(element);
    }, 450));
  }, 2000));
}
function watchCinemaScroll(container, signal) {
  container.addEventListener('scroll', event => {
    const scroller = event.target;
    if (!scroller.classList) return;
    revealBar(scroller);
    if (scroller.matches('.frames')) {
      const track = scroller.closest('.spool')?.querySelector('.track');
      if (track) revealBar(track);
    }
  }, {capture:true, passive:true, signal});
}


module.exports = { revealBar, watchCinemaScroll };
