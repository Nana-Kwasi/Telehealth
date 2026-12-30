import { lazy } from 'react';

const KEY = 'nessa.reloadedForUpdate';

/**
 * A screen whose code is downloaded the first time it is opened, so someone
 * reading a public page does not download every dashboard.
 *
 * After we publish, a tab left open still asks for the old file, which is gone.
 * Reload once to get the new version; if it still fails, PageGuard says so.
 */
export default function lazyPage(load) {
  return lazy(() => load().then((page) => {
    try { sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ }
    return page;
  }).catch((error) => {
    let first = false;
    try {
      first = !sessionStorage.getItem(KEY);
      if (first) sessionStorage.setItem(KEY, '1');
    } catch { /* storage unavailable: do not risk reloading for ever */ }
    if (!first) throw error;
    window.location.reload();
    return new Promise(() => {}); // stay on the loading screen until it reloads
  }));
}
