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
  const identifier = 'theworksofplato01platiala';
  const metadataResponse = await fetchIA(ORIGIN + '/metadata/' + encodeURIComponent(identifier), 'application/json');
  assert.equal(metadataResponse.status, 200, 'book metadata HTTP status');
  const item = await metadataResponse.json();
  const files = Array.isArray(item.files) ? item.files : [];
  const scan = files.find(f => {
    const name = String(f.name || '').toLowerCase();
    return name.endsWith('scandata.xml') && !name.includes('..');
  });
    const name = String(f.name || '').toLowerCase();
    return name === 'scandata.xml' || name.endsWith('_scandata.xml');
  });
  assert.ok(scan && scan.name, 'Archive metadata should expose the page scan index');
  const scanResponse = await fetchIA(ORIGIN + '/download/' + encodeURIComponent(identifier) + '/' + encodeURIComponent(scan.name), 'application/xml,text/xml,*/*');
  assert.equal(scanResponse.status, 200, 'scandata XML HTTP status');
  const xml = await scanResponse.text();
  assert.ok(xml.includes('<pageData') && xml.includes('leafNum='), 'scandata should list physical page leaves');
  const pages = xml.split('<page ').slice(1);
  const accessible = pages.find(fragment => fragment.slice(0, fragment.indexOf('</page>') >= 0 ? fragment.indexOf('</page>') : fragment.length).includes('<addToAccessFormats>true</addToAccessFormats>'));
  assert.ok(accessible, 'scandata should identify a public page');
  const leafMatch = accessible.match(/leafNum=[\"']([0-9]+)[\"']/i);
  assert.ok(leafMatch && leafMatch[1], 'accessible page leaf must be numeric');
  const imageResponse = await fetchIA(ORIGIN + '/download/' + encodeURIComponent(identifier) + '/page/leaf' + encodeURIComponent(leafMatch[1]) + '.jpg', 'image/jpeg');
  assert.equal(imageResponse.status, 200, 'public page image HTTP status');
  assert.match(imageResponse.headers.get('content-type') || '', /^image\\//i, 'Archive page route should return an image');
  });
  assert.ok(accessible, 'scandata should identify an accessible page leaf');
  const leaf = accessible.match(/leafNum=["'](\d+)["']/i)?.[1];
  assert.ok(leaf, 'accessible page leaf must have a numeric leaf id');
  const imageResponse = await fetchIA(ORIGIN + '/download/' + encodeURIComponent(identifier) + '/page/leaf' + encodeURIComponent(leaf) + '.jpg', 'image/jpeg');
  assert.equal(imageResponse.status, 200, 'public page image HTTP status');
  assert.match(imageResponse.headers.get('content-type') || '', /^image\//i, 'Archive page route should return an image');
});

