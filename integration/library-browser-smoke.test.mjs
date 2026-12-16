import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

test('library catalogue search, saved shelf, and in-app reader work in Chromium', async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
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
    await page.route('https://archive.org/embed/**', route => route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><title>Mock BookReader</title><p>Reader frame test</p>'
    }));
    await page.route('https://archive.org/services/img/**', route => route.fulfill({
      status: 404,
      body: ''
    }));

    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.locator('#bottomNav button[data-tab="library"]').click();
    await page.locator('#rimLibrarySearchInput').waitFor({ state: 'visible' });
    await page.locator('#rimLibrarySearchInput').fill('اختبار');
    await page.locator('#rimLibrarySearchButton').click();

    const result = page.locator('#rimLibraryResults .rim-library-book');
    await result.waitFor({ state: 'visible' });
    assert.match(await result.innerText(), /Otlaaly Browser Smoke Test Book/);

    await result.locator('button.ghost').click();
    await page.locator('#rimLibrarySaved').getByText('Otlaaly Browser Smoke Test Book').waitFor();

    await result.getByRole('button', { name: 'فتح داخل اطلعلي' }).click();
    await page.locator('#rimLibraryReader').waitFor({ state: 'visible' });
    const frame = page.locator('#rimLibraryReaderFrame');
    await page.waitForFunction(() => {
      const f = document.getElementById('rimLibraryReaderFrame');
      return f && f.src.startsWith('https://archive.org/embed/otlaaly-browser-smoke-book?ui=embed');
    });
    assert.equal(new URL(await frame.getAttribute('src')).origin, 'https://archive.org');
    assert.equal(await page.locator('#rimLibraryCatalogView').isVisible(), false);

    await page.locator('#rimLibraryReaderBack').click();
    assert.equal(await page.locator('#rimLibraryCatalogView').isVisible(), true);
    assert.equal(await page.locator('#rimLibraryReader').isVisible(), false);

    // Check legacy locally stored PDFs are exposed through the in-app Blob reader.
    const localPdf = page.locator('#pdfList').getByRole('button', { name: 'قراءة داخل التطبيق' });
    await localPdf.click();
    await page.locator('#rimLibraryReader').waitFor({ state: 'visible' });
    const localFrame = page.locator('#rimLibraryLocalPdfFrame');
    await page.waitForFunction(() => {
      const f = document.getElementById('rimLibraryLocalPdfFrame');
      return f && f.src.startsWith('blob:');
    });
    assert.equal(await localFrame.isVisible(), true);
    assert.equal(await page.locator('#rimLibraryReaderFrame').isVisible(), false);
  } finally {
    await browser.close();
  }
});
