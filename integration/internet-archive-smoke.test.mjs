import test from 'node:test';
import assert from 'node:assert/strict';

const ORIGIN = 'https://archive.org';
const APP_ORIGIN = 'https://otla3li-community.onrender.com';

async function fetchIA(url, accept) {
  return fetch(url, {
    headers: {
      Accept: accept,
      Origin: APP_ORIGIN
    },
    signal: AbortSignal.timeout(25000)
  });
}

test('Internet Archive search serves Arabic, French and English text records with browser CORS', async () => {
  const languageQueries = [
    ['Arabic', '(ara OR ar)'],
    ['French', '(fre OR fra OR fr)'],
    ['English', '(eng OR en)']
  ];

  for (const [language, codes] of languageQueries) {
    const url = new URL('/advancedsearch.php', ORIGIN);
    url.searchParams.set('q', 'mediatype:texts AND language:' + codes);
    for (const field of ['identifier', 'title', 'creator', 'language', 'mediatype']) {
      url.searchParams.append('fl[]', field);
    }
    url.searchParams.set('rows', '1');
    url.searchParams.set('page', '1');
    url.searchParams.set('output', 'json');
    url.searchParams.append('sort[]', 'downloads desc');

    const response = await fetchIA(url, 'application/json');
    assert.equal(response.status, 200, language + ' search HTTP status');
    const allowOrigin = response.headers.get('access-control-allow-origin');
    assert.ok(
      allowOrigin === '*' || allowOrigin === APP_ORIGIN,
      language + ' search must allow cross-origin browser reads; got ' + String(allowOrigin)
    );

    const payload = await response.json();
    const docs = payload?.response?.docs;
    assert.ok(Array.isArray(docs) && docs.length > 0, language + ' search should return at least one text item');
    const identifier = docs[0]?.identifier;
    assert.ok(typeof identifier === 'string' && /^[A-Za-z0-9._-]{1,120}$/.test(identifier), language + ' result identifier');

    const metadataResponse = await fetchIA(
      ORIGIN + '/metadata/' + encodeURIComponent(identifier),
      'application/json'
    );
    assert.equal(metadataResponse.status, 200, language + ' item metadata HTTP status');
    const item = await metadataResponse.json();
    assert.ok(item?.metadata?.identifier === identifier, language + ' item metadata must resolve to the requested identifier');
  }
});


test('the native in-app reader can list and fetch public scanned book pages', async () => {
  const identifier = 'platowithenglish04platuoft';
  const pagesUrl = 'https://api.archivelab.org/books/' + encodeURIComponent(identifier) + '/pages';
  const pagesResponse = await fetch(pagesUrl, {
    headers: { Accept: 'application/json', Origin: APP_ORIGIN },
    signal: AbortSignal.timeout(25000)
  });
  assert.equal(pagesResponse.status, 200, 'book page index HTTP status');
  const allowOrigin = pagesResponse.headers.get('access-control-allow-origin');
  assert.ok(allowOrigin === '*' || allowOrigin === APP_ORIGIN, 'book page index must allow app CORS');
  const payload = await pagesResponse.json();
  const pages = Array.isArray(payload) ? payload : payload && (payload.pages || payload.pageNumbers || payload.page_numbers);
  assert.ok(Array.isArray(pages) && pages.length > 0, 'book page index should contain readable pages');
  const first = pages[0];
  const pageNumber = first && typeof first === 'object'
    ? (first.page ?? first.pageNumber ?? first.page_number ?? first.leaf ?? first.index)
    : first;
  assert.ok(pageNumber !== undefined && pageNumber !== null, 'page index should identify its first page');
  const pageResponse = await fetch(
    'https://api.archivelab.org/books/' + encodeURIComponent(identifier) + '/pages/' + encodeURIComponent(String(pageNumber)),
    { headers: { Accept: 'image/jpeg', Origin: APP_ORIGIN }, signal: AbortSignal.timeout(25000) }
  );
  assert.equal(pageResponse.status, 200, 'book page image HTTP status');
  assert.match(pageResponse.headers.get('content-type') || '', /^image\//i, 'book page endpoint should return an image');
});

test('official BookReader embed endpoint responds for the documented sample item', async () => {
  const identifier = 'birdbookillustra00reedrich';
  const metadataResponse = await fetchIA(ORIGIN + '/metadata/' + identifier, 'application/json');
  assert.equal(metadataResponse.status, 200, 'sample item metadata HTTP status');
  const metadata = await metadataResponse.json();
  assert.equal(metadata?.metadata?.identifier, identifier, 'sample item must still exist');

  const embedResponse = await fetchIA(
    ORIGIN + '/embed/' + encodeURIComponent(identifier) + '?ui=embed',
    'text/html'
  );
  assert.equal(embedResponse.status, 200, 'BookReader embed HTTP status');
  const html = await embedResponse.text();
  assert.match(html, /BookReader|bookreader/i, 'embed response should contain the BookReader interface');
});
