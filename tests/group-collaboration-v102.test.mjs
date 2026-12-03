import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { readApplicationSource } from './helpers/read-application-source.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const html=readApplicationSource(root);
const suite=read('messenger-suite-v102.js');
const css=read('messenger-suite-v102.css');
const core=read('supabase/migrations/20261202231403_group_collaboration_tools_v102.sql');
const permissions=read('supabase/migrations/20261202231436_group_collaboration_policy_tightening_v102.sql');
const integrity=read('supabase/migrations/20261202231533_group_poll_option_integrity_v102.sql');

test('v102 app and service-worker versions are aligned',()=>{
  const sw=read('sw.js');
  assert.ok(html.includes('name="app-version" content="102"'));
  assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v102'"));
  assert.ok(html.includes('src="/messenger-suite-v102.js"'));
  assert.ok(html.includes('href="/messenger-suite-v102.css"'));
  assert.ok(sw.includes("'/messenger-suite-v102.css','/messenger-suite-v102.js'"));
});

test('group polls, events and administration are routed inside the in-chat side panel',()=>{
  assert.ok(suite.includes("case 'polls':await renderPolls();break;"));
  assert.ok(suite.includes("case 'events':await renderEvents();break;"));
  assert.ok(suite.includes("case 'members':await renderMembers();break;"));
  assert.ok(suite.includes("addAction(host,'استفتاءات المجموعة'"));
  assert.ok(suite.includes("addAction(host,'فعاليات المجموعة'"));
  assert.ok(suite.includes("addAction(body,'أدوات المجموعة الكاملة'"));
  assert.ok(!suite.includes('showModal('));
  assert.ok(!suite.includes('window.prompt'));
  assert.ok(!suite.includes('window.confirm'));
});

test('poll UI uses bounded options, deadlines and aggregate private voter results',()=>{
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_polls'));
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_poll_options'));
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_poll_votes'));
  assert.ok(core.includes('rim_create_group_poll_v102'));
  assert.ok(core.includes('rim_group_poll_results_v102'));
  assert.ok(core.includes('group_poll_votes_read_own_v102'));
  assert.ok(core.includes('closes_at'));
  assert.ok(integrity.includes('DEFERRABLE INITIALLY DEFERRED'));
  assert.ok(integrity.includes('BETWEEN 2 AND 6'));
  assert.ok(suite.includes('rim_create_group_poll_v102'));
  assert.ok(suite.includes('rim_group_poll_results_v102'));
  assert.ok(suite.includes("group_poll_options(id,label,sort_order)"));
});

test('group events expose RSVP totals, not other members’ RSVP identities',()=>{
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_events'));
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_event_responses'));
  assert.ok(core.includes('group_event_responses_read_own_v102'));
  assert.ok(core.includes('rim_group_event_response_counts_v102'));
  assert.ok(suite.includes("rim_group_event_response_counts_v102"));
  assert.ok(suite.includes("from('group_event_responses')"));
  assert.ok(suite.includes("response,updated_at:new Date().toISOString()"));
});

test('group management is protected by owner/moderator policies and invoker RPCs',()=>{
  assert.ok(core.includes('group_members_update_owner_roles_v102'));
  assert.ok(core.includes('group_members_delete_owner_moderator_or_self_v102'));
  assert.ok(core.includes('rim_remove_group_member_v102'));
  assert.ok(core.includes('rim_update_group_details_v102'));
  assert.ok(permissions.includes('SECURITY INVOKER'));
  assert.ok(permissions.includes('conversation_members_delete_self_or_group_admin_v102'));
  assert.ok(suite.includes('rim_remove_group_member_v102'));
});

test('group collaboration styles use the existing quiet green visual system',()=>{
  assert.ok(css.includes('.rim-group-v102-card'));
  assert.ok(css.includes('.rim-group-v102-poll-option'));
  assert.ok(css.includes('#messages .rim-chat-header'));
  assert.ok(css.includes('#messages .rim-composer'));
});

test('active v102 messenger suite parses without syntax errors',()=>{
  assert.doesNotThrow(()=>new Script(suite,{filename:'messenger-suite-v102.js'}));
});
