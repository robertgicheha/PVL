// Editing the words, pictures and links of a section in place, inside the page builder canvas. Nothing here changes a
// class or the structure of a section: text is typed straight into its own element, and anything added is a copy of
// something already there, so it takes the same style and falls into the same row or grid.
import { getPageBuilder } from '@myissue/vue-website-page-builder';

const INLINE = new Set(['SPAN', 'A', 'STRONG', 'EM', 'B', 'I', 'U', 'S', 'BR', 'SMALL', 'TIME', 'CODE', 'SUP', 'SUB', 'MARK']);
const canvas = () => document.querySelector('#pagebuilder');
const isSvg = (el) => el instanceof SVGElement;
const hasText = (el) => Boolean(el.textContent.trim());
const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
const isTextBlock = (el) => hasText(el) && [...el.querySelectorAll('*')].every((n) => isSvg(n) || INLINE.has(n.tagName));
const classKey = (el) => [...el.classList].sort().join(' ');
const alike = (a, b) => a !== b && a.tagName === b.tagName && classKey(a) === classKey(b);

function kindOf(el) {
  if (el.tagName === 'IMG') return 'picture';
  if (/^H[1-6]$/.test(el.tagName)) return 'heading';
  if (el.tagName === 'P') return 'paragraph';
  if (el.tagName === 'LI') return 'list point';
  if (el.tagName === 'A' || el.tagName === 'BUTTON') return 'button or link';
  return isTextBlock(el) ? 'text' : 'block';
}

// The card, column or row that holds this element and has others like it beside it.
function groupOf(el, section) {
  for (let node = el.parentElement; node && node !== section; node = node.parentElement) {
    if ([...node.parentElement.children].some((other) => alike(node, other))) return node;
  }
  return null;
}

// What a click means: a picture, a piece of text, or otherwise the box that was clicked.
function targetAt(event, section) {
  let el = event.target;
  while (isSvg(el)) el = el.parentElement;
  if (el.tagName === 'IMG') return el;
  if (isTextBlock(el)) {
    while (el.parentElement !== section && isTextBlock(el.parentElement) && ownText(el.parentElement)) el = el.parentElement;
    return el;
  }
  // Shading laid over a picture would otherwise make the picture impossible to select.
  const under = document.elementsFromPoint(event.clientX, event.clientY).find((n) => n.tagName === 'IMG' && section.contains(n));
  return under || el;
}

export function useContentEdit() {
  const selected = shallowRef(null);
  const info = ref(null);
  const hint = ref('');
  let editing = null;
  let before = '';
  let path = null;
  let queue = Promise.resolve();

  const sections = () => [...(canvas()?.querySelectorAll('section') || [])];
  function pathOf(el) {
    const section = el.closest('section');
    const steps = [];
    for (let node = el; node !== section; node = node.parentElement) steps.unshift([...node.parentElement.children].indexOf(node));
    return [sections().indexOf(section), ...steps];
  }
  const elementAt = (steps) => steps && steps.slice(1).reduce((node, i) => node?.children[i], sections()[steps[0]]) || null;

  function describe(el) {
    selected.value = el;
    if (!el) { info.value = null; return; }
    const section = el.closest('section');
    const group = groupOf(el, section);
    const link = el.closest('a');
    info.value = {
      kind: kindOf(el),
      group: group ? (group.tagName === 'LI' && !group.querySelector('h1, h2, h3, h4, h5, p, img') ? 'list point' : 'card') : '',
      text: el.tagName === 'IMG' ? '' : el.textContent.trim(),
      plain: el.tagName !== 'IMG' && !el.children.length && hasText(el),
      isBox: el === section,
      image: el.tagName === 'IMG' ? { src: el.getAttribute('src') || '', alt: el.getAttribute('alt') || '' } : null,
      link: link ? link.getAttribute('href') || '' : null,
    };
  }

  // Writes the canvas into the builder: one step of its undo history, and what "Save" and "Publish" send.
  function persist() {
    queue = queue.then(async () => {
      const service = getPageBuilder();
      service.saveDomComponentsToLocalStorage();
      await service.syncDomToStoreOnly();
      await service.addListenersToEditableElements();
      await nextTick();
      describe(elementAt(path));
    }).catch(() => toast.error('That change could not be kept. Please try it again.'));
    return queue;
  }

  function stopTyping() {
    if (!editing) return false;
    const el = editing;
    editing = null;
    el.removeAttribute('contenteditable');
    el.removeAttribute('spellcheck');
    return el.innerHTML !== before;
  }
  async function finish() {
    if (stopTyping()) await persist();
    await queue;
  }

  function startTyping(el, point) {
    editing = el;
    before = el.innerHTML;
    el.setAttribute('contenteditable', el.children.length ? 'true' : 'plaintext-only');
    el.setAttribute('spellcheck', 'true');
    el.focus({ preventScroll: true });
    const range = point && document.caretRangeFromPoint?.(point.x, point.y);
    if (range && el.contains(range.startContainer)) {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  async function select(el, point) {
    path = pathOf(el);
    await finish();
    const now = elementAt(path);
    if (!now) return;
    canvas().querySelectorAll('[selected], [hovered]').forEach((n) => { n.removeAttribute('selected'); n.removeAttribute('hovered'); });
    describe(now);
    if (now.tagName !== 'IMG' && isTextBlock(now)) startTyping(now, point);
  }
  async function clear() {
    path = null;
    await finish();
    describe(null);
  }

  // Runs a change on the selected element, then selects what the change returns.
  async function change(job) {
    await finish();
    const el = elementAt(path);
    if (!el) return;
    const next = job(el, el.closest('section'));
    path = next ? pathOf(next) : null;
    await persist();
  }
  function copyOf(el) {
    const copy = el.cloneNode(true);
    [copy, ...copy.querySelectorAll('*')].forEach((n) => ['id', 'selected', 'hovered', 'contenteditable', 'spellcheck', 'data-componentid'].forEach((a) => n.removeAttribute(a)));
    return copy;
  }
  const addAfter = (el) => { const copy = copyOf(el); el.after(copy); return copy; };

  const actions = {
    duplicate: () => change((el) => addAfter(el)),
    duplicateGroup: () => change((el, section) => { const group = groupOf(el, section); return group ? addAfter(group) : el; }),
    addText: () => change((el, section) => {
      const model = [...el.parentElement.children].find((n) => n.tagName === 'P') || section.querySelector('p');
      const paragraph = document.createElement('p');
      if (model) paragraph.className = model.className;
      paragraph.textContent = 'New paragraph. Click to write.';
      // Inside a link or a line of text a paragraph does not belong: it goes after that whole line.
      (el.closest('a, button, p, h1, h2, h3, h4, h5, h6') || el).after(paragraph);
      return paragraph;
    }),
    move: (by) => change((el, section) => {
      const unit = [...el.parentElement.children].some((n) => alike(el, n)) ? el : groupOf(el, section) || el;
      const other = by < 0 ? unit.previousElementSibling : unit.nextElementSibling;
      if (other) other[by < 0 ? 'before' : 'after'](unit);
      return el;
    }),
    remove: () => change((el) => { el.remove(); return null; }),
    removeGroup: () => change((el, section) => { (groupOf(el, section) || el).remove(); return null; }),
    setText: (text) => change((el) => { el.textContent = text; return el; }),
    setLink: (href) => change((el) => {
      const value = href.trim();
      if (/^\s*(javascript|data|vbscript):/i.test(value)) { toast.error('That kind of address is not allowed'); return el; }
      el.closest('a')?.setAttribute('href', value || '#');
      return el;
    }),
    setImage: (src) => change((el) => { el.setAttribute('src', src); el.removeAttribute('srcset'); el.removeAttribute('sizes'); return el; }),
    setAlt: (alt) => change((el) => { el.setAttribute('alt', alt.trim()); return el; }),
  };

  // These listen on the document, ahead of the builder's own listeners, so that its editor never rewrites a section.
  const inCanvas = (event) => {
    const node = event.target instanceof Element ? event.target : null;
    if (!node || !canvas()?.contains(node) || node.closest('[data-pbx-insert-btn]')) return null;
    return node.closest('section');
  };
  const handlers = {
    mousedown(event) {
      if (!inCanvas(event)) return;
      event.stopPropagation();
      // Keeps the cursor where it is until the click has been understood.
      if (!editing?.contains(event.target)) event.preventDefault();
    },
    click(event) {
      const section = inCanvas(event);
      if (!section) return;
      event.preventDefault();
      event.stopPropagation();
      if (editing?.contains(event.target)) return;
      const live = event.target.closest('[data-live]');
      hint.value = live ? 'This part keeps working on the website. Its words are edited in the dashboard.' : '';
      if (live) clear();
      else select(targetAt(event, section), { x: event.clientX, y: event.clientY });
    },
    dblclick(event) { if (inCanvas(event)) event.stopPropagation(); },
    mouseover(event) { if (inCanvas(event)) event.stopPropagation(); },
    keydown(event) {
      if (!editing || !editing.contains(event.target)) return;
      event.stopPropagation();
      if (event.key === 'Escape') { editing.innerHTML = before; clear(); }
      else if (event.key === 'Enter') {
        event.preventDefault();
        if (event.shiftKey) document.execCommand('insertLineBreak');
        else finish();
      } else if (event.key === ' ' && editing.tagName === 'BUTTON') { event.preventDefault(); document.execCommand('insertText', false, ' '); }
    },
    paste(event) {
      if (!editing || !editing.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
    },
    focusout(event) { if (editing && event.target === editing && !editing.contains(event.relatedTarget)) finish(); },
  };

  let on = false;
  function listen(wanted) {
    if (wanted === on) return;
    on = wanted;
    for (const [name, handler] of Object.entries(handlers)) document[wanted ? 'addEventListener' : 'removeEventListener'](name, handler, true);
    if (!wanted) { stopTyping() && persist(); path = null; hint.value = ''; describe(null); }
  }
  onBeforeUnmount(() => {
    stopTyping();
    on = false;
    for (const [name, handler] of Object.entries(handlers)) document.removeEventListener(name, handler, true);
  });

  return { selected, info, hint, listen, clear, actions };
}
