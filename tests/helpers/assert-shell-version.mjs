import assert from 'node:assert/strict';

/**
 * Check that the current PWA shell version is internally consistent.
 * Historical feature tests should not freeze the app at an old global version.
 */
export function assertCurrentShellVersion(html, serviceWorker, registrationSource) {
  const appVersion = String(html).match(/<meta\\s+name=["']app-version["']\\s+content=["'](\\d+)["']/i)?.[1];
  const cacheVersion = String(serviceWorker).match(/const\\s+CACHE_NAME\\s*=\\s*["']otlaaly-shell-v(\\d+)["']/)?.[1];

  assert.ok(appVersion, 'HTML must declare its current app version');
  assert.ok(cacheVersion, 'service worker must declare its shell cache version');
  assert.equal(cacheVersion, appVersion, 'HTML app version and service-worker cache version must match');

  if (registrationSource !== undefined) {
    const registrationVersion = String(registrationSource).match(/serviceWorker\\.register\\(["']\\/sw\\.js\\?v=(\\d+)["']/)?.[1];
    assert.ok(registrationVersion, 'service-worker registration must include a versioned /sw.js URL');
    assert.equal(registrationVersion, appVersion, 'service-worker registration version must match the app shell');
  }
}
