// Keep collapsed course sections across pages and languages in this browser.
(() => {
  const storageKey = 'course-sidebar-closed';
  let closed;
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || '[]');
    closed = new Set(Array.isArray(value) ? value.filter((key) => typeof key === 'string') : []);
  } catch {
    closed = new Set();
  }

  document.querySelectorAll('.sidebar-content details').forEach((details) => {
    const link = details.querySelector('a[href]');
    const section = link?.getAttribute('href')?.match(/^\/(?:en|ru)\/course\/([^/]+)\//)?.[1];
    const summary = details.querySelector(':scope > summary');
    if (!section || !summary) return;

    // The current article must remain visible, without changing the saved preference.
    details.open = !closed.has(section) || !!details.querySelector('a[aria-current="page"]');
    summary.addEventListener('click', () => {
      if (details.open) closed.add(section);
      else closed.delete(section);
      try {
        if (closed.size) localStorage.setItem(storageKey, JSON.stringify([...closed]));
        else localStorage.removeItem(storageKey);
      } catch { /* Storage may be unavailable. */ }
    });
  });
})();
