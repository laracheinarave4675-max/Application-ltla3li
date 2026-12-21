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



test('discovery search returns titled book records with actual item thumbnails', async () => {
  const url = new URL('/advancedsearch.php', ORIGIN);
  url.searchParams.set('q', 'mediatype:texts AND title:[* TO *] AND imagecount:[1 TO *]');
  for (const field of ['identifier', 'title', 'creator', 'language', 'imagecount']) {
    url.searchParams.append('fl[]', field);
  }
  url.searchParams.set('rows', '20');
  url.searchParams.set('page', '1');
  url.searchParams.set('output', 'json');
  url.searchParams.append('sort[]', 'downloads desc');
  const response = await fetchIA(url, 'application/json');
  assert.equal(response.status, 200, 'curated discovery search HTTP status');
  const payload = await response.json();
  const docs = payload?.response?.docs;
  assert.ok(Array.isArray(docs) && docs.length > 0, 'curated discovery should return records with titles and scanned pages');
  const titled = docs.filter(doc => {
    const id = String(doc?.identifier || '');
    const title = Array.isArray(doc?.title) ? String(doc.title[0] || '') : String(doc?.title || '');
    return /^[A-Za-z0-9._-]{1,120}$/.test(id) && title.trim().length >= 3 && title.trim().toLowerCase() !== id.toLowerCase() && !/^[a-z0-9._-]{9,}$/i.test(title.trim());
  });
  assert.ok(titled.length > 0, 'at least one result must have a meaningful title');
  let verifiedCovers = 0;
  for (const doc of titled.slice(0, 8)) {
    const metadataResponse = await fetchIA(ORIGIN + '/metadata/' + encodeURIComponent(doc.identifier), 'application/json');
    assert.equal(metadataResponse.status, 200, 'candidate book metadata HTTP status');
    const item = await metadataResponse.json();
    const files = Array.isArray(item?.files) ? item.files : [];
    if (files.some(file => file && /^__ia_thumb\.(?:jpe?g|png|webp)$/i.test(String(file.name || '')))) verifiedCovers++;
  }
  assert.ok(verifiedCovers > 0, 'at least one discovery item should provide a real __ia_thumb image file');
});

test('the native in-app reader can load a public sequential Archive page image', async () => {
  const identifier = 'theworksofplato01platiala';
  const metadataResponse = await fetchIA(ORIGIN + '/metadata/' + encodeURIComponent(identifier), 'application/json');
  assert.equal(metadataResponse.status, 200, 'book metadata HTTP status');
  const item = await metadataResponse.json();
  assert.equal(item?.metadata?.identifier, identifier, 'scanned sample book must still exist');
  const imageResponse = await fetchIA(ORIGIN + '/download/' + encodeURIComponent(identifier) + '/page/n0.jpg', 'image/jpeg');
  assert.equal(imageResponse.status, 200, 'first public sequential page HTTP status');
  assert.ok((imageResponse.headers.get('content-type') || '').startsWith('image/'), 'Archive page route should return an image');
});
