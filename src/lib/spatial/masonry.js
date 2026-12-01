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
//
// Fitted to the build (spec 2.6, fix 21; spec 3.10): every position is read with offsetTop and offsetHeight,
// which a transform (the cards' entrance, the section's scroll reveal) does not change; the note takes a full
// row of its own when the room under it is less than its least height; after refresh(), and after any measure
// that moves a card or the note, it fires sp:layout for the background field; destroy() also drops a frame
// still waiting. Native CSS masonry is not used (KB decision D25).

// Optional `fill`: a last grid item (the "More projects are yet to come" note) that stretches down to the
// lowest card, so the grid ends on one line instead of leaving a hole under the shortest column.

/**
 * Where the note goes (fix 21), given the room under it down to the lowest card's bottom and the grid's gap:
 * the 4px rows it spans, and whether it takes a full row of its own. Its least height is fillMin plus the gap,
 * as shipped; with at least that much room it ends exactly at the lowest card's bottom.
 */
export function notePlace(room, gap, { row = 4, fillMin = 112 } = {}) {
  const least = Math.ceil((fillMin + gap) / row);
  return room < fillMin + gap ? { span: least, full: true } : { span: Math.ceil(room / row), full: false };
}

export function masonry(grid, { row = 4, item = '.pj-card', fill = '[data-pj-note]', fillMin = 112 } = {}) {
  // returns { refresh, destroy }
  if (!grid || typeof ResizeObserver === 'undefined') return { refresh() {}, destroy() {} };
  let raf = 0;
  let announce = false;
  const seen = new WeakSet();
  const measure = () => {
    raf = 0;
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 24;
    const cards = Array.from(grid.querySelectorAll(item)).filter((el) => el.offsetParent !== null);
    cards.forEach((el) => { if (!seen.has(el)) { seen.add(el); ro.observe(el); } });
    if (!cards.length) return;
    let moved = announce;
    announce = false;
    cards.forEach((el) => {
      const span = 'span ' + Math.ceil((el.offsetHeight + gap) / row);
      if (el.style.gridRowEnd !== span) { el.style.gridRowEnd = span; moved = true; }
    });
    grid.classList.add('pj-masonry');
    const note = fill && grid.querySelector(fill);
    if (note) {
      const was = note.style.gridColumn + '|' + note.style.gridRowEnd;
      // back in a column of its own at its least height, so its top is where dense placement puts it
      note.style.gridColumn = '';
      note.style.gridRowEnd = 'span ' + notePlace(-1, gap, { row, fillMin }).span;
      const bottom = Math.max(...cards.map((el) => el.offsetTop + el.offsetHeight));
      const { span, full } = notePlace(bottom - note.offsetTop, gap, { row, fillMin });
      note.style.gridColumn = full ? '1 / -1' : '';
      note.style.gridRowEnd = 'span ' + span;
      if (note.style.gridColumn + '|' + note.style.gridRowEnd !== was) moved = true;
    }
    if (moved) document.dispatchEvent(new Event('sp:layout'));
  };
  const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(measure); });
  ro.observe(grid);
  measure();
  // call refresh() after filtering (cards shown or hidden), destroy() before a page swap
  return {
    refresh: () => { announce = true; if (!raf) raf = requestAnimationFrame(measure); },
    destroy: () => { ro.disconnect(); cancelAnimationFrame(raf); raf = 0; }
  };
}
