// The page builder renames every class of a page it reads: "text-4xl" becomes "pbx-text-4xl", "lg:w-3/4" becomes
// "lg:pbx-w-3/4". Its stylesheet only knows some of them. This copies the website's own style rules under the
// new names, limited to the page canvas (#pagebuilder), so that a designed page looks like the original.
const CLASS = /\.((?:\\.|[A-Za-z0-9_-])+)/g;

function rename(name) {
  // The prefix goes after any variant ("lg\:" or "hover\:"), ignoring colons inside [brackets].
  let depth = 0;
  let at = 0;
  for (let i = 0; i < name.length; i += 1) {
    if (name[i] === '\\') {
      if (name[i + 1] === '[') depth += 1;
      else if (name[i + 1] === ']') depth -= 1;
      else if (name[i + 1] === ':' && !depth) at = i + 2;
      i += 1;
    }
  }
  return `${name.slice(0, at)}pbx-${name.slice(at)}`;
}

function copy(rules, out) {
  for (const rule of rules) {
    if (rule.selectorText !== undefined) {
      const selector = rule.selectorText;
      if (!selector.includes('.') || /pbx-|admin-|\.dark\b|\.site-shell|\.toaster/.test(selector)) continue;
      const body = rule.cssText.slice(rule.cssText.indexOf('{'));
      out.push(`${selector.replace(CLASS, (_, name) => `.${rename(name)}`)} ${body}`);
    } else if (rule.cssRules && rule.conditionText !== undefined) {
      const inner = [];
      copy(rule.cssRules, inner);
      if (inner.length) out.push(`${rule.cssText.slice(0, rule.cssText.indexOf('{'))}{${inner.join('\n')}}`);
    }
  }
}

export function mirrorSiteStyles() {
  if (document.getElementById('pbx-site-mirror')) return;
  const layers = { base: [], components: [], utilities: [] };
  const walk = (rules, layer) => {
    for (const rule of rules) {
      const named = rule.cssText.startsWith('@layer') && rule.cssRules;
      if (named) {
        if (rule.name !== 'builder') walk(rule.cssRules, layers[rule.name] ? rule.name : layer);
      } else copy([rule], layers[layer]);
    }
  };
  for (const sheet of document.styleSheets) {
    try { walk(sheet.cssRules, 'utilities'); } catch { /* a stylesheet from another site cannot be read */ }
  }
  const style = document.createElement('style');
  style.id = 'pbx-site-mirror';
  style.textContent = Object.entries(layers).filter(([, list]) => list.length)
    .map(([name, list]) => `@layer ${name} { @scope (#pagebuilder) { ${list.join('\n')} } }`).join('\n');
  document.head.appendChild(style);
}
