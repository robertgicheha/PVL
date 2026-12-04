// Keeps the last few hundred warnings and errors in memory so the dashboard can show them without
// shell access to the server. Nothing is written to disk, and long messages are cut short.
const MAX = 300;
const entries = [];
let installed = false;

export function installLogBuffer() {
  if (installed) return;
  installed = true;
  for (const level of ['error', 'warn']) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      const text = args.map((a) => (a instanceof Error ? `${a.message}\n${(a.stack || '').split('\n').slice(1, 4).join('\n')}` : typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
      entries.push({ at: new Date().toISOString(), level, text: text.slice(0, 800) });
      if (entries.length > MAX) entries.shift();
      original(...args);
    };
  }
}

export const recentLogs = (limit = 100) => entries.slice(-limit).reverse();
export const clearLogs = () => { entries.length = 0; };
