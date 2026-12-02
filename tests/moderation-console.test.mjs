import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('report console is only enabled by trusted app_metadata moderator roles', () => {
  const source = read('scripts/moderation-console-v93.js');
  assert.ok(source.includes("result.data.user.app_metadata"));
  assert.ok(source.includes("role==='moderator'||role==='admin'"));
  assert.doesNotMatch(source, /user_metadata/);
  assert.ok(source.includes("event==='SIGNED_OUT'"));
});

test('moderation queries are bounded and only update report status', () => {
  const source = read('scripts/moderation-console-v93.js');
  assert.ok(source.includes(".select('id,reporter_id,target_type,target_id,reason,status,created_at,reviewed_at')"));
  assert.ok(source.includes(".order('created_at',{ascending:false})"));
  assert.ok(source.includes('.limit(100)'));
  assert.ok(source.includes(".update({status:nextStatus}).eq('id',report.id)"));
  assert.doesNotMatch(source, /\.delete\(|deleteUser|update\(\{[^}]*reporter_id/);
});

test('untrusted report text is rendered with textContent, never HTML interpolation', () => {
  const source = read('scripts/moderation-console-v93.js');
  assert.ok(source.includes('el.textContent=String(text)'));
  assert.ok(source.includes("make('p','',report.reason"));
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML/);
});

test('database policy and trigger remain the server-side authority for moderation', () => {
  const snapshot = read('supabase/schema/production_snapshot.sql');
  assert.ok(snapshot.includes('CREATE POLICY reports_update_moderators'));
  assert.ok(snapshot.includes('is_report_moderator()'));
  assert.ok(snapshot.includes('CREATE OR REPLACE FUNCTION public.set_report_review_audit()'));
  assert.ok(snapshot.includes('NEW.reviewed_by := auth.uid()'));
  assert.ok(snapshot.includes('NEW.reviewed_at := now()'));
  const migration = read('supabase/migrations/20261202210040_restrict_report_moderator_predicate.sql');
  assert.ok(migration.includes('FROM PUBLIC, anon'));
  assert.ok(migration.includes('TO authenticated, service_role'));
});
