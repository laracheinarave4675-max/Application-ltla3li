import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const MIGRATION = 'supabase/migrations/20261215120140_v118_reactions_quotes_story_views.sql';

test('v118 shell links, caches and versions the three new modules', () => {
  const html = read('index.html'), sw = read('sw.js');
  assert.ok(html.includes('src="/otlaaly-reactions-v118.js?v=139"'), 'reactions module uses the current shell asset version');
  assert.ok(html.includes('src="/otlaaly-story-views-v118.js?v=139"'), 'story views module uses the current shell asset version');
  for (const f of ['otlaaly-quotes-v118.js']) {
    assert.ok(html.includes(`src="/${f}?v=121"`), f);
    assert.ok(sw.includes(`'/${f}'`), f);
  }
  assert.ok(sw.includes("'/otlaaly-story-views-v118.js'"));
  assert.ok(sw.includes("'/otlaaly-reactions-v118.js'"));
  assertCurrentShellVersion(html, sw);
  assert.ok(html.indexOf('otlaaly-group-access-v117.js') < html.indexOf('otlaaly-quotes-v118.js'), 'rimModal exists before the quote sheet is used');
});

test('the migration is review-only SQL with RLS, column-limited updates and rollback notes', () => {
  const sql = read(MIGRATION);
  const body = sql.split('-- للتراجع')[0];
  assert.ok(sql.includes("check (reaction in ('like','love','haha','wow','sad','angry'))"));
  assert.ok(sql.includes('create policy post_likes_update_own_reaction_v118'));
  assert.ok(sql.includes('revoke update on public.post_likes from authenticated') && sql.includes('grant update (reaction) on public.post_likes to authenticated'));
  assert.ok(sql.includes('char_length(btrim(quote_body)) between 1 and 500'));
  assert.ok(sql.includes('grant update (quote_body) on public.post_reposts to authenticated'));
  assert.ok(sql.includes('alter table public.story_views enable row level security') && sql.includes('revoke all on public.story_views from anon, authenticated'));
  assert.ok(sql.includes('s.user_id <> (select auth.uid())') && sql.includes('private.is_not_blocked(s.user_id)'));
  assert.ok(sql.includes('s.user_id = (select auth.uid())'), 'only the story owner reads other viewers');
  assert.ok(!/\bdrop\s+table\s+(?!if exists)/i.test(body) && !/^\s*(delete|truncate)\b/im.test(body));
  assert.ok(sql.includes('drop table if exists public.story_views;'), 'rollback is documented');
});

test('reactions detect the column, replace only the like button and never wipe state on repeated auth events', () => {
  const js = read('otlaaly-reactions-v118.js');
  assert.ok(js.includes("sb.from('post_likes').select('reaction').limit(1)") && js.includes('supported=false'));
  assert.ok(js.includes("sb.from('post_likes').update({reaction:now})") && js.includes("sb.from('post_likes').insert({post_id:id,user_id:u,reaction:now})"));
  assert.ok(js.includes(".is('actor_page_id',null)"), 'page-actor likes are never touched by a personal reaction');
  assert.ok(js.includes('if(nu!==uid){state.clear();supported=null}'));
  assert.ok(js.includes('await loadOne(id,u)'));
  assert.ok(['like', 'love', 'haha', 'wow', 'sad', 'angry'].every((k) => js.includes(`k:'${k}'`)));
  assert.ok(!js.includes('innerHTML'));
});

test('quoted reposts intercept only the first repost and write quote_body through the existing insert policy', () => {
  const js = read('otlaaly-quotes-v118.js');
  assert.ok(js.includes("b.getAttribute('aria-pressed')==='true'"), 'undo stays the old instant toggle');
  assert.ok(js.includes("sb.from('post_reposts').select('quote_body').limit(1)"));
  assert.ok(js.includes('if(quote)row.quote_body=quote') && js.includes('ta.maxLength=500'));
  assert.ok(js.includes(".not('quote_body','is',null)"));
  assert.ok(js.includes("line.append(el('b','',") && js.includes("document.createTextNode('↗ '+q.quote_body)"), 'quotes are written as text nodes');
  assert.ok(!js.includes('innerHTML'));
});

test('story views are recorded for other people stories only and listed to the owner inside the dialog', () => {
  const js = read('otlaaly-story-views-v118.js');
  assert.ok(js.includes("sb.from('story_views').insert({story_id:d.id,viewer_id:u})") && js.includes("r.error.code!=='23505'"));
  assert.ok(js.includes('if(d.mine){showOwner(d.id);return}'));
  assert.ok(js.includes("$('rimStoryViewerDialog')"), 'the sheet is opened inside the top-layer dialog');
  assert.ok(read('scripts/product-dictionary-runtime-v90.js').includes("new CustomEvent('rim:story-render'"));
  assert.ok(read('otlaaly-group-access-v117.js').includes('window.rimModal=modal') && read('otlaaly-group-access-v117.js').includes('(parent||document.body).append(overlay)'));
  assert.ok(!js.includes('innerHTML'));
});

test('v118 styles rely on theme tokens', () => {
  const css = read('otlaaly-v110.css');
  const block = css.slice(css.indexOf('/* v118'));
  for (const s of ['.o-react-bar{', '.o-react-opt{', '.o-quotes{', '.o-story-views{']) assert.ok(block.includes(s), s);
  assert.ok(block.includes('var(--o-line)') && block.includes('var(--o-danger)'));
});
