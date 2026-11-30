// masonry.js — the Projects grid. Cards keep their design; each card spans as many 4px rows as it
// is tall (plus the gap), and dense placement drops it into the shortest column.
// Until every visible card has been measured, the plain grid stays in place (no overlap, no jump).
//
//   CSS (in styles/pages/projects.css):
//   .pj-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(19rem,1fr));gap:1.5rem;align-items:start}
//   .pj-grid.pj-masonry{grid-auto-rows:4px;row-gap:0;grid-auto-flow:row dense}
//
// Native CSS masonry (display: grid-lanes, or grid-template-rows: masonry) can replace this where
// supported: wrap the JS in `if (!CSS.supports('display', 'grid-lanes'))`.

// Optional `fill`: a last grid item (the "More projects are yet to come" note) that stretches down to the
// lowest card, so the grid ends on one line instead of leaving a hole under the shortest column.
export function masonry(grid, { row = 4, item = '.pj-card', fill = '[data-pj-note]', fillMin = 112 } = {}) {
  // returns { refresh, destroy }
  if (!grid || typeof ResizeObserver === 'undefined') return { refresh() {}, destroy() {} };
  let raf = 0;
  const seen = new WeakSet();
  const measure = () => {
    raf = 0;
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 24;
    const cards = Array.from(grid.querySelectorAll(item)).filter((el) => el.offsetParent !== null);
    cards.forEach((el) => { if (!seen.has(el)) { seen.add(el); ro.observe(el); } });
    if (!cards.length) return;
    cards.forEach((el) => { el.style.gridRowEnd = 'span ' + Math.ceil((el.offsetHeight + gap) / row); });
    grid.classList.add('pj-masonry');
    const note = fill && grid.querySelector(fill);
    if (note) {
      const g = grid.getBoundingClientRect();
      const bottom = Math.max(...cards.map((el) => el.getBoundingClientRect().bottom - g.top));
      const top = note.getBoundingClientRect().top - g.top;
      const span = Math.max(Math.ceil((fillMin + gap) / row), Math.ceil((bottom - top) / row));
      if (note.style.gridRowEnd !== 'span ' + span) note.style.gridRowEnd = 'span ' + span;
    }
  };
  const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(measure); });
  ro.observe(grid);
  measure();
  // call refresh() after filtering (cards shown or hidden), destroy() before a page swap
  return { refresh: () => { if (!raf) raf = requestAnimationFrame(measure); }, destroy: () => ro.disconnect() };
}
