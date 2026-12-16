import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

test('library catalogue search, saved shelf, and in-app reader work in Chromium', async () => {
  const browser = await chromium.launch({ headless: true });
  // This smoke test targets library UI behavior. The app reloads once when a
  // new service worker takes control; lifecycle/cache behavior is asserted by
  // the PWA contract tests, so block service workers to avoid that reload race.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block'
  });
  const page = await context.newPage();
  let releaseReaderResponse;
  const readerResponseGate = new Promise(resolve => { releaseReaderResponse = resolve; });
  try {
    await page.addInitScript(() => {
      localStorage.setItem('rim_pdfs', JSON.stringify([{
        name: 'Local PDF QA Sample.pdf',
        data: 'data:application/pdf;base64,JVBERi0xLjQKJUVPRg=='
      }]));
    });
    await page.route('https://archive.org/advancedsearch.php**', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        response: {
          numFound: 1,
          docs: [{
            identifier: 'otlaaly-browser-smoke-book',
            title: 'Otlaaly Browser Smoke Test Book',
            creator: 'QA Author',
            language: ['ara'],
            year: 2024,
            mediatype: 'texts'
          }]
        }
      })
    }));
    await page.route('https://openlibrary.org/search.json**', route => route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({docs:[]})}));
    await page.route('https://archive.org/embed/**', async route => {
      await readerResponseGate;
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><title>Mock BookReader</title><p>Reader frame test</p>'
      });
    });
    await page.route('https://archive.org/services/img/**', route => route.fulfill({
      status: 404,
      body: ''
    }));

    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    // The app intentionally scrolls to the top when switching screens; disable
    // motion in headless QA so viewport animation cannot race a tap.
    await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; } *, *::before, *::after { animation: none !important; transition: none !important; }' });
    await page.locator('#bottomNav button[data-tab="library"]').click();
    await page.locator('#rimLibrarySearchInput').waitFor({ state: 'visible' });
    for (const id of ['rimLibraryRecent','rimLibraryBookmarks','rimLibraryOffline','rimLibraryAddBookmark','rimLibraryOfflineSave']) assert.ok(await page.locator('#'+id).count(), 'Missing v126 library feature: '+id);
    await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await page.locator('#rimLibrarySearchInput').fill('اختبار');

    const darkInput = await page.locator('#rimLibrarySearchInput').evaluate(input => ({
      background: getComputedStyle(input).backgroundColor,
      color: getComputedStyle(input).color,
      colorScheme: getComputedStyle(input).colorScheme
    }));
    assert.notEqual(darkInput.background, 'rgb(255, 255, 255)', 'Library search must not stay white in dark mode');
    assert.equal(darkInput.colorScheme, 'dark');

    const result = page.locator('#rimLibraryResults .rim-library-book');
    await result.waitFor({ state: 'visible', timeout: 10000 });
    assert.match(await page.locator('#rimLibraryResultMeta').innerText(), /نتيجة|سجل/);
    assert.match(await result.innerText(), /Otlaaly Browser Smoke Test Book/);

    await result.locator('button.ghost').evaluate(button => button.click());
    await page.waitForFunction(() => {
      const title = document.querySelector('#rimLibrarySaved h4');
      return title?.textContent.includes('Otlaaly Browser Smoke Test Book');
    });
    const savedState = await page.evaluate(() => {
      const root = document.getElementById('rimLibrarySaved');
      const title = root?.querySelector('h4');
      const chain = [];
      for (let el = title; el && chain.length < 6; el = el.parentElement) {
        const style = getComputedStyle(el);
        chain.push({
          tag: el.tagName, id: el.id, className: el.className,
          hidden: el.hidden, display: style.display, visibility: style.visibility
        });
      }
      return {
        libraryActive: document.getElementById('library')?.classList.contains('active'),
        catalogHidden: document.getElementById('rimLibraryCatalogView')?.hidden,
        savedText: root?.textContent,
        chain
      };
    });
    assert.ok(
      savedState.libraryActive === true &&
        savedState.catalogHidden === false &&
        savedState.chain.every(x => x.display !== 'none' && x.visibility !== 'hidden' && !x.hidden),
      'Saved item should be visible in the active Library screen: ' + JSON.stringify(savedState)
    );

    await page.locator('#languageToggle').click();
    await result.locator('button.primary').evaluate(button => button.click());
    await page.locator('#rimLibraryReader').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#rimLibraryAddBookmark').isVisible(), true);
    assert.equal(await page.locator('#rimLibraryOfflineSave').isVisible(), true);
    const loading = page.locator('#rimLibraryReaderLoading');
    await loading.waitFor({ state: 'visible' });
    assert.match(await page.locator('#rimLibraryReaderLoadingTitle').innerText(), /Chargement du livre/);
    assert.equal(await loading.getAttribute('aria-live'), 'polite');
    releaseReaderResponse();
    await loading.waitFor({ state: 'hidden', timeout: 10000 });
    const frame = page.locator('#rimLibraryReaderFrame');
    await page.waitForFunction(() => {
      const f = document.getElementById('rimLibraryReaderFrame');
      return f && f.src.startsWith('https://archive.org/embed/otlaaly-browser-smoke-book?ui=embed');
    });
    assert.equal(new URL(await frame.getAttribute('src')).origin, 'https://archive.org');
    assert.equal(await page.locator('#rimLibraryCatalogView').isVisible(), false);
    const readerLayout = await page.locator('#rimLibraryReader').evaluate(reader => ({
      position: getComputedStyle(reader).position,
      width: reader.getBoundingClientRect().width,
      height: reader.getBoundingClientRect().height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight
    }));
    assert.equal(readerLayout.position, 'fixed', 'Reader should cover the viewport');
    assert.equal(readerLayout.width, readerLayout.viewportWidth);
    assert.equal(readerLayout.height, readerLayout.viewportHeight);
    await page.waitForFunction(() => {
      const head = document.querySelector('#rimLibraryReader .rim-library-reader-head');
      return head && Number.parseFloat(getComputedStyle(head).opacity) < 0.1;
    }, null, { timeout: 7000 });
    await page.locator('#rimLibraryReaderReveal').evaluate(button => button.click());
    await page.waitForFunction(() => {
      const head = document.querySelector('#rimLibraryReader .rim-library-reader-head');
      return head && Number.parseFloat(getComputedStyle(head).opacity) > 0.9;
    });

    await page.locator('#rimLibraryReaderBack').evaluate(button => button.click());
    assert.equal(await page.locator('#rimLibraryCatalogView').isVisible(), true);
    assert.equal(await page.locator('#rimLibraryReader').isVisible(), false);

    // Check legacy locally stored PDFs are exposed through the in-app Blob reader.
    const localPdf = page.locator('#pdfList').getByRole('button', { name: 'قراءة' });
    await localPdf.evaluate(button => button.click());
    await page.locator('#rimLibraryReader').waitFor({ state: 'visible' });
    const localFrame = page.locator('#rimLibraryLocalPdfFrame');
    await page.waitForFunction(() => {
      const f = document.getElementById('rimLibraryLocalPdfFrame');
      return f && f.src.startsWith('blob:');
    });
    assert.equal(await localFrame.isVisible(), true);
    assert.equal(await page.locator('#rimLibraryReaderFrame').isVisible(), false);
  } finally {
    await context.close();
    await browser.close();
  }
});
