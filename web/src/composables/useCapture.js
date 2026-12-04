// Reads a page of the website exactly as a visitor sees it, and turns it into sections for the page builder.
// The page is opened in a hidden frame. Parts that must keep working (forms, the estimator, the map, the client
// logos) become "live blocks": a placeholder in the editor, filled with the real thing on the website.

const LIVE = [['form', 'form', 'Form'], ['estimator', '[data-live="estimator"]', 'Cost estimator'], ['map', 'svg .pin', 'Map of projects'], ['partners', '.marquee', 'Client logos']];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function tidy(section, doc) {
  // Sliding rows become ordinary grids, so that every card can be edited.
  section.querySelectorAll('.swiper').forEach((swiper) => {
    const grid = doc.createElement('div');
    // The row's own spacing (the gap above it, for one) stays with the grid.
    const own = [...swiper.classList].filter((name) => !name.startsWith('swiper'));
    grid.className = [...own, 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4'].join(' ');
    swiper.querySelectorAll('.swiper-slide').forEach((slide) => { const cell = doc.createElement('div'); cell.innerHTML = slide.innerHTML; grid.appendChild(cell); });
    swiper.replaceWith(grid);
  });
  // The first slide of the hero stays; the others, the dots and anything hidden are dropped.
  section.querySelectorAll('img.opacity-0, dialog, [role="group"][aria-label^="Choose"], script, style, template').forEach((n) => n.remove());
  section.querySelectorAll('[style]').forEach((n) => { if (n.style.display === 'none') n.style.removeProperty('display'); });
  section.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((a) => { if (a.name.startsWith('data-v-')) n.removeAttribute(a.name); }));
}

export async function capturePage(path) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-20000px;top:0;width:1280px;height:900px;border:0';
  frame.src = `${path}${path.includes('?') ? '&' : '?'}pv_capture=1`;
  document.body.appendChild(frame);
  try {
    await new Promise((resolve, reject) => { frame.onload = resolve; setTimeout(() => reject(new Error('The page took too long to open')), 20000); });
    let root;
    for (let i = 0; i < 40 && !root?.querySelector('section'); i += 1) { await wait(250); root = frame.contentDocument.querySelector('#main'); }
    if (!root?.querySelector('section')) throw new Error('That page has nothing that can be edited');
    const doc = frame.contentDocument;
    // Scroll down the page so that pictures load and figures finish counting.
    for (let y = 0; y <= doc.documentElement.scrollHeight; y += 600) { frame.contentWindow.scrollTo({ top: y, behavior: 'instant' }); await wait(60); }
    await wait(1900);
    const holder = root.children.length === 1 && root.firstElementChild.tagName === 'DIV' ? root.firstElementChild : root;
    const used = {};
    const sections = [...holder.children].filter((el) => !['SCRIPT', 'STYLE', 'DIALOG'].includes(el.tagName) && el.offsetHeight > 0).map((element) => {
      const title = (element.querySelector('h1, h2')?.textContent || 'Section').trim().replace(/\s+/g, ' ').slice(0, 60);
      const live = LIVE.find(([, selector]) => element.querySelector(selector));
      if (live) {
        const [type, , label] = live;
        used[type] = (used[type] || 0) + 1;
        return `<section data-component-title="${label}: ${title.replace(/"/g, '')}"><div data-live="${type}-${used[type] - 1}" class="border-2 border-dashed border-primary bg-muted p-10 text-center text-foreground"><p>${label} — “${title.replace(/</g, '')}”</p><p class="text-xs">This part keeps working on the website. Its words are edited in the dashboard. Delete this block to remove it from the page.</p></div></section>`;
      }
      const copy = element.cloneNode(true);
      tidy(copy, doc);
      const section = copy.tagName === 'SECTION' ? copy : doc.createElement('section');
      if (section !== copy) section.appendChild(copy);
      // The page's own wrapper carries colours some sections rely on, so each section keeps its names.
      if (holder !== root) section.classList.add(...holder.classList);
      section.setAttribute('data-component-title', title);
      return section.outerHTML;
    });
    return { title: doc.title, html: `<div id="pagebuilder">${sections.join('\n')}</div>` };
  } finally {
    frame.remove();
  }
}

export { LIVE as LIVE_BLOCKS };
