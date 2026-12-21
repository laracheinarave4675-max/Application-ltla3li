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


test('the native in-app reader can read the official Archive book manifest and page image', async () => {
  const identifier = 'taylorsplato00tayluoft';
  const metadataResponse = await fetchIA(ORIGIN + '/metadata/' + encodeURIComponent(identifier), 'application/json');
  assert.equal(metadataResponse.status, 200, 'book metadata HTTP status');
  const item = await metadataResponse.json();
  const metadata = item.metadata || {};
  const server = String(metadata.d1 || metadata.d2 || metadata.server || '');
  const itemPath = String(metadata.dir || '');
  assert.match(server, /^[a-z0-9.-]+\\.archive\\.org$/i, 'metadata should identify an Archive data node');
  assert.ok(itemPath.includes('/items/' + identifier), 'metadata should identify the item path');
  const manifestUrl = new URL('https://' + server + '/BookReader/BookReaderJSON.php');
  manifestUrl.searchParams.set('itemPath', itemPath);
  manifestUrl.searchParams.set('itemId', identifier);
  manifestUrl.searchParams.set('server', server);
  const manifestResponse = await fetch(manifestUrl, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
  assert.equal(manifestResponse.status, 200, 'BookReader manifest HTTP status');
  const manifest = await manifestResponse.json();
  const leaves = manifest.leafNums || manifest.leaf_nums || [];
  assert.ok(Array.isArray(leaves) && leaves.length > 0, 'BookReader manifest should list page leaves');
  assert.ok(manifest.zip && manifest.subPrefix && manifest.imageFormat, 'BookReader manifest should include page image archive details');
  const leaf = String(leaves[0]).padStart(4, '0');
  const folder = manifest.subPrefix + '_' + manifest.imageFormat;
  const file = folder + '/' + manifest.subPrefix + '_' + leaf + '.' + manifest.imageFormat;
  const imageUrl = new URL('https://' + server + '/BookReader/BookReaderImages.php');
  imageUrl.searchParams.set('zip', manifest.zip);
  imageUrl.searchParams.set('file', file);
  imageUrl.searchParams.set('scale', '2');
  imageUrl.searchParams.set('rotate', '0');
  const imageResponse = await fetch(imageUrl, { signal: AbortSignal.timeout(25000) });
  assert.equal(imageResponse.status, 200, 'BookReader page image HTTP status');
  assert.match(imageResponse.headers.get('content-type') || '', /^image\\//i, 'BookReader page route should return an image');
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
