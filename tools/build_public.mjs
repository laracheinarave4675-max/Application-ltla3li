#!/usr/bin/env node
// اطلعلي — يبني dist/ بالملفات العامة اللازمة للمتصفح فقط.
// في Render (Static Site): Build Command = node tools/build_public.mjs ، Publish Directory = dist
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');

// مجلدات التطوير والعمليات: لا تُنشر أبداً
const EXCLUDE_DIRS = new Set(['.git', '.github', 'docs', 'integration', 'patches', 'supabase', 'tests', 'tools', 'node_modules', 'dist', '__pycache__', 'live-render', 'live-supabase', 'source-app']);
// ملفات غير عامة حسب الامتداد أو الاسم
const EXCLUDE_EXT = /\.(md|sql|py|zip|log|map|yml|yaml|test\.mjs)$/i;
const EXCLUDE_NAMES = new Set(['.gitignore', '.env', 'package.json', 'package-lock.json', 'render.yaml']);
// شيفرة ميتة غير محمّلة في index.html (تُستبعد فقط إن لم يشر إليها index.html ولا sw.js)
const DEAD = ['messenger-suite-v100.js', 'messenger-suite-v100.css', 'messenger-suite-v102.js', 'messenger-suite-v102.css', 'messenger-v87.js', 'messenger-v87.css', 'social-core-v103.js', 'social-core-v103.css', 'social-core-v104.js', 'social-core-v104.css', 'scripts/group-calls-v130.js'];

const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const swJs = readFileSync(join(root, 'sw.js'), 'utf8');
const deadSkipped = DEAD.filter((f) => !indexHtml.includes('/' + f) && !swJs.includes('/' + f));

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    const rel = relative(root, abs).split(sep).join('/');
    const st = statSync(abs);
    if (st.isDirectory()) { if (!EXCLUDE_DIRS.has(name)) walk(abs); continue; }
    if (EXCLUDE_NAMES.has(name) || EXCLUDE_EXT.test(name) || deadSkipped.includes(rel)) continue;
    const target = join(out, rel);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(abs, target);
  }
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
walk(root);

// تحقق: كل ما يشير إليه index.html وsw.js موجود في dist
const allowMissing = new Set((process.env.BUILD_ALLOW_MISSING || '').split(',').filter(Boolean));
const refs = new Set();
for (const m of indexHtml.matchAll(/(?:src|href)="(\/[^"#?]+)(?:\?[^"]*)?"/g)) refs.add(m[1]);
const core = /const CORE_ASSETS=\[(.*?)\];/s.exec(swJs);
if (core) for (const m of core[1].matchAll(/'(\/[^']*)'/g)) refs.add(m[1]);
const missing = [...refs].filter((p) => p !== '/' && !existsSync(join(out, p)) && !allowMissing.has(p));
if (missing.length) {
  console.error('ملفات مطلوبة غير موجودة في dist:\n' + missing.map((p) => ' - ' + p).join('\n'));
  process.exit(1);
}
const leaked = ['supabase', 'tests', 'tools', 'docs', '.github'].filter((d) => existsSync(join(out, d)));
if (leaked.length || readdirSync(out).some((n) => EXCLUDE_EXT.test(n))) {
  console.error('تسرّب ملفات غير عامة إلى dist: ' + leaked.join(', '));
  process.exit(1);
}
let count = 0;
(function c(d) { for (const n of readdirSync(d)) { const a = join(d, n); statSync(a).isDirectory() ? c(a) : count++; } })(out);
console.log(`dist جاهز: ${count} ملفاً عاماً؛ استُبعدت ${deadSkipped.length} ملفات ميتة.`);
