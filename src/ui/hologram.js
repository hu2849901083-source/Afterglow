function attachHolo(card) {
  const face = document.createElement('div');
  face.className = 'posterTiltFace';
  face.append(...card.childNodes);
  card.append(face);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  function reset() {
    card.style.setProperty('--holo-x', '0deg');
    card.style.setProperty('--holo-y', '0deg');
    card.style.setProperty('--holo-scale', '1');
  }
  function track(event) {
    if (event.pointerType === 'touch' || reduce.matches) return;
    const rect = card.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      card.style.setProperty('--holo-x', -y * 30 + 'deg');
      card.style.setProperty('--holo-y', x * 30 + 'deg');
      card.style.setProperty('--holo-scale', '1.065');
    });
  }
  function leave() {
    cancelAnimationFrame(frame);
    if (reduce.matches) { reset(); return; }
    const x = parseFloat(card.style.getPropertyValue('--holo-x')) || 0;
    const y = parseFloat(card.style.getPropertyValue('--holo-y')) || 0;
    const scale = parseFloat(card.style.getPropertyValue('--holo-scale')) || 1;
    const start = performance.now();
    function settle(now) {
      const progress = Math.min(1, (now - start) / 420);
      const remaining = Math.pow(1 - progress, 3);
      card.style.setProperty('--holo-x', x * remaining + 'deg');
      card.style.setProperty('--holo-y', y * remaining + 'deg');
      card.style.setProperty('--holo-scale', 1 + (scale - 1) * remaining);
      if (progress < 1) frame = requestAnimationFrame(settle);
      else reset();
    }
    frame = requestAnimationFrame(settle);
  }
  card.addEventListener('pointermove', track);
  card.addEventListener('pointerenter', track);
  card.addEventListener('pointerleave', leave);
  card.addEventListener('pointercancel', leave);
  reduce.addEventListener('change', leave);
  return () => {
    cancelAnimationFrame(frame);
    reset();
    card.removeEventListener('pointermove', track);
    card.removeEventListener('pointerenter', track);
    card.removeEventListener('pointerleave', leave);
    card.removeEventListener('pointercancel', leave);
    reduce.removeEventListener('change', leave);
  };
}

module.exports = { attachHolo };
