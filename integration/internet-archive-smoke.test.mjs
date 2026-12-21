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


test('the native in-app reader can load scandata and public page images from Archive', async () => {
  const identifier = 'taylorsplato00tayluoft';
  const metadataResponse = await fetchIA(ORIGIN + '/metadata/' + encodeURIComponent(identifier), 'application/json');
  assert.equal(metadataResponse.status, 200, 'book metadata HTTP status');
  const item = await metadataResponse.json();
  const files = Array.isArray(item.files) ? item.files : [];
  const scan = files.find(f => /(?:^|\\/)scandata\\.xml$/i.test(String(f.name || '')) || /_scandata\\.xml$/i.test(String(f.name || '')));
  assert.ok(scan && scan.name, 'Archive metadata should expose the page scan index');
  const scanResponse = await fetchIA(ORIGIN + '/download/' + encodeURIComponent(identifier) + '/' + encodeURIComponent(scan.name), 'application/xml,text/xml,*/*');
  assert.equal(scanResponse.status, 200, 'scandata XML HTTP status');
  const xml = await scanResponse.text();
  assert.match(xml, /<pageData[\\s\\S]*<page[^>]+leafNum=/i, 'scandata should list physical page leaves');
  const page = xml.match(/<page\\b[^>]*leafNum=[\\"'](\\d+)[\\"'][^>]*>[\\s\\S]*?<addToAccessFormats>\\s*true\\s*<\\/addToAccessFormats>[\\s\\S]*?<\\/page>/i);
  assert.ok(page && page[1], 'scandata should identify an accessible page leaf');
  const imageResponse = await fetchIA(ORIGIN + '/download/' + encodeURIComponent(identifier) + '/page/leaf' + encodeURIComponent(page[1]) + '.jpg', 'image/jpeg');
  assert.equal(imageResponse.status, 200, 'public page image HTTP status');
  assert.match(imageResponse.headers.get('content-type') || '', /^image\\//i, 'Archive page route should return an image');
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
